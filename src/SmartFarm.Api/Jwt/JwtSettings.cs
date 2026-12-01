namespace SmartFarm.Api.Jwt;

/// <summary>
/// Cấu hình các thông số JSON Web Token (JWT) đọc từ appsettings.json
/// </summary>
public class JwtSettings
{
    public const string SectionName = "JwtSettings";

    /// <summary>
    /// Khóa bí mật dùng để ký token (tối thiểu 32 ký tự)
    /// </summary>
    public string Secret { get; set; } = "SmartAgri_SuperSecure_SecretKey_For_JWT_Authentication_2026_Minimum32Chars!";

    /// <summary>
    /// Đơn vị phát hành token
    /// </summary>
    public string Issuer { get; set; } = "SmartAgriApi";

    /// <summary>
    /// Đối tượng nhận token
    /// </summary>
    public string Audience { get; set; } = "SmartAgriClient";

    /// <summary>
    /// Thời gian hết hạn của token (tính theo giờ)
    /// </summary>
    public int ExpirationInHours { get; set; } = 24;
}
