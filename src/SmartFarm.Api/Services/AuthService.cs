using System.Net;
using System.Security.Cryptography;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Jwt;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Google.Apis.Auth;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IAuthService
{
    Task<UserResponseDto> RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default);
    Task<LoginResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default);
    Task<LoginResponseDto> LoginWithGoogleAsync(string idToken, CancellationToken ct = default);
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
    IOptions<GoogleAuthOptions> googleOptions,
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

    public async Task<LoginResponseDto> LoginWithGoogleAsync(string idToken, CancellationToken ct = default)
    {
        var clientIds = googleOptions.Value.ClientIds.Where(id => !string.IsNullOrWhiteSpace(id)).Distinct().ToArray();
        if (clientIds.Length == 0)
            throw new ExternalServiceException("Đăng nhập Google chưa được cấu hình trên máy chủ");

        GoogleJsonWebSignature.Payload profile;
        try
        {
            profile = await GoogleJsonWebSignature.ValidateAsync(idToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = clientIds });
        }
        catch (InvalidJwtException)
        {
            throw new UnauthorizedException("Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn");
        }

        if (string.IsNullOrWhiteSpace(profile.Subject) || string.IsNullOrWhiteSpace(profile.Email) || !profile.EmailVerified)
            throw new UnauthorizedException("Google chưa xác minh địa chỉ email của tài khoản này");

        var email = Normalize(profile.Email);
        var user = await uow.Users.Query().FirstOrDefaultAsync(u => u.GoogleSubject == profile.Subject, ct);
        if (user == null)
        {
            user = await uow.Users.Query().FirstOrDefaultAsync(u => u.Email == email, ct);
            if (user != null)
            {
                var googleOwnsEmail = email.EndsWith("@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                                      !string.IsNullOrWhiteSpace(profile.HostedDomain);
                if (!googleOwnsEmail || (user.GoogleSubject != null && user.GoogleSubject != profile.Subject))
                    throw new ConflictException("Email đã có tài khoản. Hãy dùng phương thức đăng nhập hiện tại của tài khoản đó.");

                user.GoogleSubject = profile.Subject;
            }
            else
            {
                user = new User
                {
                    FullName = string.IsNullOrWhiteSpace(profile.Name) ? email.Split('@')[0] : profile.Name.Trim(),
                    Email = email,
                    Password = BCrypt.Net.BCrypt.HashPassword(SecurityHelper.GenerateToken(48)),
                    GoogleSubject = profile.Subject,
                    Role = Roles.Farmer,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };
                uow.Users.Add(user);
            }
        }

        if (!user.IsActive)
            throw new UnauthorizedException("Tài khoản đã bị khóa");

        user.LastLoginAt = DateTime.UtcNow;
        user.FailedLoginCount = 0;
        user.LockoutEndAt = null;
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

        var now = DateTime.UtcNow;
        var previousCodes = await uow.PasswordResetTokens.Query()
            .Where(t => t.UserId == user.Id && t.UsedAt == null && t.ExpiresAt > now)
            .ToListAsync(ct);
        foreach (var previous in previousCodes) previous.UsedAt = now;

        var raw = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        uow.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = BCrypt.Net.BCrypt.HashPassword(raw),
            ExpiresAt = now.AddMinutes(security.Value.PasswordResetTokenMinutes)
        });
        await uow.SaveChangesAsync(ct);

        var html = $"<p>Xin chào {WebUtility.HtmlEncode(user.FullName)},</p>" +
                   $"<p>Mã OTP đặt lại mật khẩu Smart Farm của bạn là: <strong style=\"font-size:24px;letter-spacing:4px\">{raw}</strong></p>" +
                   $"<p>Mã có hiệu lực trong {security.Value.PasswordResetTokenMinutes} phút và chỉ dùng được một lần.</p>" +
                   "<p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>";
        try
        {
            await emailSender.SendAsync(user.Email, user.FullName, "Smart Farm - Mã OTP đặt lại mật khẩu", html, ct);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send password reset email to user {UserId}", user.Id);
        }
    }

    public async Task ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var email = Normalize(dto.Email);
        var codes = await uow.PasswordResetTokens.Query().Include(t => t.User)
            .Where(t => t.User!.Email == email && t.User.IsActive && t.UsedAt == null &&
                        t.ExpiresAt > now && t.FailedAttempts < security.Value.PasswordResetMaxAttempts)
            .OrderByDescending(t => t.CreatedAt)
            .Take(3)
            .ToListAsync(ct);
        var token = codes.FirstOrDefault(t => t.TokenHash.StartsWith("$2", StringComparison.Ordinal)
            ? BCrypt.Net.BCrypt.Verify(dto.Token, t.TokenHash)
            : SecurityHelper.HashEquals(t.TokenHash, dto.Token));

        if (token == null)
        {
            foreach (var code in codes)
            {
                code.FailedAttempts++;
                if (code.FailedAttempts >= security.Value.PasswordResetMaxAttempts) code.UsedAt = now;
            }
            await uow.SaveChangesAsync(ct);
            throw new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn");
        }

        token.UsedAt = now;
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
