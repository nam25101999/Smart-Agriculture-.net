using System.Net;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Jwt;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IAuthService
{
    Task<UserResponseDto> RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default);
    Task<LoginResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default);
    Task<LoginResponseDto> RefreshAsync(string refreshToken, CancellationToken ct = default);
    Task LogoutAsync(string refreshToken, CancellationToken ct = default);
    Task<UserResponseDto> GetProfileAsync(CancellationToken ct = default);
    Task ChangePasswordAsync(ChangePasswordDto dto, CancellationToken ct = default);
    Task ForgotPasswordAsync(string email, CancellationToken ct = default);
    Task ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct = default);
    Task<UserResponseDto> UpdateNotificationSettingsAsync(NotificationSettingsDto dto, CancellationToken ct = default);
}

public class AuthService(
    IUnitOfWork uow,
    IJwtService jwt,
    ICurrentUser currentUser,
    IEmailSender emailSender,
    IOptions<SmartFarmOptions> options,
    IOptions<SecurityOptions> security,
    ILogger<AuthService> logger) : IAuthService
{
    private const string InvalidLogin = "Email hoặc mật khẩu không chính xác, hoặc tài khoản đã bị khóa!";

    public async Task<UserResponseDto> RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default)
    {
        var email = Normalize(dto.Email);
        if (await uow.Users.EmailExistsAsync(email, ct))
            throw new ConflictException("Email này đã được sử dụng!");

        // Đăng ký công khai luôn là Farmer; chỉ Admin mới cấp vai trò khác
        var user = new User
        {
            FullName = dto.FullName.Trim(),
            Email = email,
            Password = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            PhoneNumber = dto.PhoneNumber,
            Role = Roles.Farmer,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        uow.Users.Add(user);
        await uow.SaveChangesAsync(ct);
        return UserMapper.ToDto(user);
    }

    public async Task<LoginResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default)
    {
        var email = Normalize(dto.Email);
        var user = await uow.Users.GetByEmailAsync(email, ct);
        var now = DateTime.UtcNow;

        if (user == null || !user.IsActive)
        {
            BCrypt.Net.BCrypt.Verify(dto.Password, DummyHash); // cân bằng thời gian phản hồi
            throw new UnauthorizedException(InvalidLogin);
        }

        if (user.LockoutEndAt > now)
            throw new UnauthorizedException(
                $"Tài khoản tạm khóa do đăng nhập sai nhiều lần. Thử lại sau {Math.Ceiling((user.LockoutEndAt.Value - now).TotalMinutes)} phút.");

        if (!BCrypt.Net.BCrypt.Verify(dto.Password, user.Password))
        {
            user.FailedLoginCount++;
            if (user.FailedLoginCount >= security.Value.MaxFailedLogins)
            {
                user.LockoutEndAt = now.AddMinutes(security.Value.LockoutMinutes);
                user.FailedLoginCount = 0;
                logger.LogWarning("User {UserId} locked out after repeated failed logins", user.Id);
            }
            await uow.SaveChangesAsync(ct);
            throw new UnauthorizedException(InvalidLogin);
        }

        user.FailedLoginCount = 0;
        user.LockoutEndAt = null;
        user.LastLoginAt = now;
        return await IssueTokensAsync(user, ct);
    }

    public async Task<LoginResponseDto> RefreshAsync(string refreshToken, CancellationToken ct = default)
    {
        var hash = SecurityHelper.Sha256(refreshToken);
        var stored = await uow.RefreshTokens.Query().Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (stored == null || stored.ExpiresAt <= DateTime.UtcNow || stored.User == null || !stored.User.IsActive)
            throw new UnauthorizedException("Refresh token không hợp lệ hoặc đã hết hạn");

        if (stored.RevokedAt != null)
        {
            // Token đã thu hồi bị dùng lại => có thể bị đánh cắp: thu hồi toàn bộ phiên của người dùng
            await RevokeAllAsync(stored.UserId, ct);
            await uow.SaveChangesAsync(ct);
            logger.LogWarning("Reuse of revoked refresh token detected for user {UserId}", stored.UserId);
            throw new UnauthorizedException("Refresh token không hợp lệ hoặc đã hết hạn");
        }

        stored.RevokedAt = DateTime.UtcNow;
        return await IssueTokensAsync(stored.User, ct);
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken ct = default)
    {
        var uid = currentUser.RequireUserId();
        var hash = SecurityHelper.Sha256(refreshToken);
        var stored = await uow.RefreshTokens.Query().FirstOrDefaultAsync(t => t.TokenHash == hash && t.UserId == uid, ct);
        if (stored is { RevokedAt: null })
        {
            stored.RevokedAt = DateTime.UtcNow;
            await uow.SaveChangesAsync(ct);
        }
    }

    public async Task<UserResponseDto> GetProfileAsync(CancellationToken ct = default)
    {
        var uid = currentUser.RequireUserId();
        var user = await uow.Users.QueryNoTracking().FirstOrDefaultAsync(u => u.Id == uid, ct)
                   ?? throw new NotFoundException("Không tìm thấy người dùng");
        return UserMapper.ToDto(user);
    }

    public async Task ChangePasswordAsync(ChangePasswordDto dto, CancellationToken ct = default)
    {
        var uid = currentUser.RequireUserId();
        var user = await uow.Users.Query().FirstOrDefaultAsync(u => u.Id == uid, ct)
                   ?? throw new NotFoundException("Không tìm thấy người dùng");

        if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.Password))
            throw new BadRequestException("Mật khẩu hiện tại không đúng");

        user.Password = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await RevokeAllAsync(uid, ct);
        await uow.SaveChangesAsync(ct);
    }

    public async Task ForgotPasswordAsync(string email, CancellationToken ct = default)
    {
        // Luôn trả về thành công để không lộ email nào tồn tại
        var user = await uow.Users.Query().FirstOrDefaultAsync(u => u.Email == Normalize(email) && u.IsActive, ct);
        if (user == null) return;
        if (!emailSender.IsEnabled)
        {
            logger.LogWarning("Password reset requested for user {UserId} but SMTP is not configured", user.Id);
            return;
        }

        var raw = SecurityHelper.GenerateToken(32);
        uow.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = SecurityHelper.Sha256(raw),
            ExpiresAt = DateTime.UtcNow.AddMinutes(security.Value.PasswordResetTokenMinutes)
        });
        await uow.SaveChangesAsync(ct);

        var link = $"{security.Value.FrontendUrl.TrimEnd('/')}/reset-password?email={Uri.EscapeDataString(user.Email)}&token={Uri.EscapeDataString(raw)}";
        var html = $"<p>Xin chào {WebUtility.HtmlEncode(user.FullName)},</p>" +
                   $"<p>Bấm vào liên kết sau để đặt lại mật khẩu (hiệu lực {security.Value.PasswordResetTokenMinutes} phút):</p>" +
                   $"<p><a href=\"{WebUtility.HtmlEncode(link)}\">Đặt lại mật khẩu</a></p>" +
                   $"<p>Hoặc dùng mã: <code>{raw}</code></p><p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>";
        try
        {
            await emailSender.SendAsync(user.Email, user.FullName, "Smart Farm - Đặt lại mật khẩu", html, ct);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send password reset email to user {UserId}", user.Id);
        }
    }

    public async Task ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct = default)
    {
        var hash = SecurityHelper.Sha256(dto.Token);
        var token = await uow.PasswordResetTokens.Query().Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (token?.User == null || token.UsedAt != null || token.ExpiresAt <= DateTime.UtcNow ||
            token.User.Email != Normalize(dto.Email) || !token.User.IsActive)
            throw new BadRequestException("Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn");

        token.UsedAt = DateTime.UtcNow;
        token.User.Password = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        token.User.FailedLoginCount = 0;
        token.User.LockoutEndAt = null;
        token.User.UpdatedAt = DateTime.UtcNow;
        await RevokeAllAsync(token.UserId, ct);
        await uow.SaveChangesAsync(ct);
    }

    public async Task<UserResponseDto> UpdateNotificationSettingsAsync(NotificationSettingsDto dto, CancellationToken ct = default)
    {
        var uid = currentUser.RequireUserId();
        var user = await uow.Users.Query().FirstAsync(u => u.Id == uid, ct);
        user.NotifyByEmail = dto.NotifyByEmail;
        user.TelegramChatId = string.IsNullOrWhiteSpace(dto.TelegramChatId) ? null : dto.TelegramChatId.Trim();
        user.NotifyMinSeverity = dto.NotifyMinSeverity;
        user.UpdatedAt = DateTime.UtcNow;
        await uow.SaveChangesAsync(ct);
        return UserMapper.ToDto(user);
    }

    private async Task RevokeAllAsync(int userId, CancellationToken ct)
    {
        var tokens = await uow.RefreshTokens.Query().Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
        foreach (var t in tokens) t.RevokedAt = DateTime.UtcNow;
    }

    private async Task<LoginResponseDto> IssueTokensAsync(User user, CancellationToken ct)
    {
        var (token, expiresAt, expiresIn) = jwt.GenerateToken(user);
        var rawRefresh = SecurityHelper.GenerateToken(48);
        var refreshExpires = DateTime.UtcNow.AddDays(options.Value.RefreshTokenDays);

        uow.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = SecurityHelper.Sha256(rawRefresh),
            ExpiresAt = refreshExpires
        });
        await uow.SaveChangesAsync(ct);

        return new LoginResponseDto
        {
            Token = token,
            ExpiresAt = expiresAt,
            ExpiresIn = expiresIn,
            RefreshToken = rawRefresh,
            RefreshTokenExpiresAt = refreshExpires,
            User = UserMapper.ToDto(user)
        };
    }

    private static string Normalize(string email) => email.Trim().ToLowerInvariant();

    private static readonly string DummyHash = BCrypt.Net.BCrypt.HashPassword("dummy-password-for-timing");
}

public static class UserMapper
{
    public static UserResponseDto ToDto(User u) => new()
    {
        Id = u.Id,
        FullName = u.FullName,
        Email = u.Email,
        PhoneNumber = u.PhoneNumber,
        Role = u.Role,
        IsActive = u.IsActive,
        CreatedAt = u.CreatedAt,
        LastLoginAt = u.LastLoginAt,
        NotifyByEmail = u.NotifyByEmail,
        TelegramChatId = u.TelegramChatId,
        NotifyMinSeverity = u.NotifyMinSeverity
    };
}
