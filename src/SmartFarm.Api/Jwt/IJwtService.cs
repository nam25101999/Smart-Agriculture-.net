using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Jwt;

/// <summary>
/// Giao diện dịch vụ phát sinh và quản lý JWT Token
/// </summary>
public interface IJwtService
{
    /// <summary>
    /// Phát sinh mã Token JWT kèm thời gian hết hạn cho người dùng
    /// </summary>
    (string Token, DateTime ExpiresAt, int ExpiresIn) GenerateToken(User user);
}
