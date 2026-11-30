namespace DemoDotNet.DTOs;

/// <summary>
/// DTO trả về sau khi đăng nhập thành công kèm JWT Token
/// </summary>
public class LoginResponseDto
{
    /// <summary>
    /// Chuỗi JSON Web Token dùng để xác thực các request tiếp theo
    /// </summary>
    public string Token { get; set; } = string.Empty;

    /// <summary>
    /// Loại Token (mặc định là Bearer)
    /// </summary>
    public string TokenType { get; set; } = "Bearer";

    /// <summary>
    /// Thời gian hết hạn của Token (tính bằng giây)
    /// </summary>
    public int ExpiresIn { get; set; }

    /// <summary>
    /// Thời điểm chính xác Token hết hạn (UTC)
    /// </summary>
    public DateTime ExpiresAt { get; set; }

    /// <summary>
    /// Thông tin hồ sơ người dùng đã đăng nhập
    /// </summary>
    public UserResponseDto User { get; set; } = null!;
}
