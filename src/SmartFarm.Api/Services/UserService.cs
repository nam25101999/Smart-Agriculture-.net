using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IUserService
{
    Task<PagedResult<UserResponseDto>> GetPagedAsync(UserQuery query, CancellationToken ct = default);
    Task<UserResponseDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<UserResponseDto> CreateAsync(CreateUserDto dto, CancellationToken ct = default);
    Task<UserResponseDto> UpdateAsync(int id, UpdateUserDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class UserService(IUnitOfWork uow, ICurrentUser currentUser, IFileService files) : IUserService
{
    public async Task<PagedResult<UserResponseDto>> GetPagedAsync(UserQuery q, CancellationToken ct = default)
    {
        var query = uow.Users.QueryNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(u => u.FullName.Contains(s) || u.Email.Contains(s) || (u.PhoneNumber != null && u.PhoneNumber.Contains(s)));
        }
        if (!string.IsNullOrWhiteSpace(q.Role)) query = query.Where(u => u.Role == q.Role);
        if (q.IsActive.HasValue) query = query.Where(u => u.IsActive == q.IsActive);

        return await query.OrderBy(u => u.Id)
            .Select(u => new UserResponseDto
            {
                Id = u.Id, FullName = u.FullName, Email = u.Email, PhoneNumber = u.PhoneNumber,
                Role = u.Role, IsActive = u.IsActive, CreatedAt = u.CreatedAt, LastLoginAt = u.LastLoginAt,
                NotifyByEmail = u.NotifyByEmail, TelegramChatId = u.TelegramChatId, NotifyMinSeverity = u.NotifyMinSeverity
            })
            .ToPagedAsync(q, ct);
    }

    public async Task<UserResponseDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        EnsureSelfOrAdmin(id);
        var user = await uow.Users.QueryNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct)
                   ?? throw new NotFoundException("Không tìm thấy người dùng!");
        return UserMapper.ToDto(user);
    }

    public async Task<UserResponseDto> CreateAsync(CreateUserDto dto, CancellationToken ct = default)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        if (await uow.Users.EmailExistsAsync(email, ct))
            throw new ConflictException("Email này đã được sử dụng!");

        var user = new User
        {
            FullName = dto.FullName.Trim(),
            Email = email,
            Password = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            PhoneNumber = dto.PhoneNumber,
            Role = dto.Role,
            IsActive = true
        };
        uow.Users.Add(user);
        await uow.SaveChangesAsync(ct);
        return UserMapper.ToDto(user);
    }

    public async Task<UserResponseDto> UpdateAsync(int id, UpdateUserDto dto, CancellationToken ct = default)
    {
        EnsureSelfOrAdmin(id);
        var user = await uow.Users.Query().FirstOrDefaultAsync(u => u.Id == id, ct)
                   ?? throw new NotFoundException("Không tìm thấy người dùng!");

        user.FullName = dto.FullName.Trim();
        user.PhoneNumber = dto.PhoneNumber;
        user.UpdatedAt = DateTime.UtcNow;

        if (dto.Role != null && dto.Role != user.Role)
        {
            if (!currentUser.IsAdmin) throw new ForbiddenException("Chỉ Admin được thay đổi vai trò");
            user.Role = dto.Role;
        }
        if (dto.IsActive.HasValue && dto.IsActive != user.IsActive)
        {
            if (!currentUser.IsAdmin) throw new ForbiddenException("Chỉ Admin được khóa / mở khóa tài khoản");
            if (id == currentUser.UserId) throw new BadRequestException("Không thể tự khóa tài khoản của mình");
            user.IsActive = dto.IsActive.Value;
        }
        // Admin gửi IsActive = true cũng là "mở khóa" tạm khóa do đăng nhập sai
        if (currentUser.IsAdmin && dto.IsActive == true)
        {
            user.FailedLoginCount = 0;
            user.LockoutEndAt = null;
        }
        if (!string.IsNullOrWhiteSpace(dto.NewPassword))
        {
            if (!currentUser.IsAdmin)
                throw new ForbiddenException("Dùng /api/auth/change-password để đổi mật khẩu của bạn");
            user.Password = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        }

        // Tài khoản bị khóa hoặc đổi mật khẩu => thu hồi mọi refresh token
        if (!user.IsActive || !string.IsNullOrWhiteSpace(dto.NewPassword))
        {
            var tokens = await uow.RefreshTokens.Query().Where(t => t.UserId == id && t.RevokedAt == null).ToListAsync(ct);
            foreach (var t in tokens) t.RevokedAt = DateTime.UtcNow;
        }

        await uow.SaveChangesAsync(ct);
        return UserMapper.ToDto(user);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        if (id == currentUser.UserId) throw new BadRequestException("Không thể tự xóa tài khoản của mình");
        var user = await uow.Users.Query().FirstOrDefaultAsync(u => u.Id == id, ct)
                   ?? throw new NotFoundException("Không tìm thấy người dùng!");
        uow.Users.Remove(user); // Nông trại của user sẽ được gỡ chủ sở hữu (SetNull)
        await uow.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.User, [id], ct);
    }

    private void EnsureSelfOrAdmin(int id)
    {
        if (!currentUser.IsAdmin && currentUser.UserId != id)
            throw new ForbiddenException();
    }
}
