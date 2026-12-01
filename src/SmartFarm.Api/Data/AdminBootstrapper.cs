using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Data;

/// <summary>
/// Đảm bảo hệ thống luôn có ít nhất 1 Admin: khi CSDL chưa có Admin nào, tạo từ cấu hình
/// Bootstrap:AdminEmail / Bootstrap:AdminPassword (đặt qua biến môi trường khi triển khai).
/// </summary>
public static class AdminBootstrapper
{
    public static async Task EnsureAdminAsync(AppDbContext db, BootstrapOptions options, ILogger logger)
    {
        if (await db.Users.AnyAsync(u => u.Role == Roles.Admin && u.IsActive)) return;

        if (string.IsNullOrWhiteSpace(options.AdminEmail) || string.IsNullOrWhiteSpace(options.AdminPassword))
        {
            logger.LogWarning("Chưa có tài khoản Admin. Hãy đặt Bootstrap__AdminEmail và Bootstrap__AdminPassword rồi khởi động lại.");
            return;
        }
        if (options.AdminPassword.Length < 10)
            throw new InvalidOperationException("Bootstrap:AdminPassword phải dài tối thiểu 10 ký tự");

        var email = options.AdminEmail.Trim().ToLowerInvariant();
        var existing = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (existing != null)
        {
            existing.Role = Roles.Admin;
            existing.IsActive = true;
            logger.LogWarning("Đã nâng quyền tài khoản {Email} thành Admin (bootstrap)", email);
        }
        else
        {
            db.Users.Add(new User
            {
                FullName = options.AdminName,
                Email = email,
                Password = BCrypt.Net.BCrypt.HashPassword(options.AdminPassword),
                Role = Roles.Admin,
                IsActive = true
            });
            logger.LogWarning("Đã tạo tài khoản Admin đầu tiên {Email}. Hãy đổi mật khẩu sau khi đăng nhập.", email);
        }
        await db.SaveChangesAsync();
    }
}
