using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Common;

namespace SmartFarm.Api.DTOs;

public class RegisterRequestDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    [MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    [StrongPassword]
    [MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    [MaxLength(20)]
    public string? PhoneNumber { get; set; }
}

public class LoginRequestDto
{
    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    public string Password { get; set; } = string.Empty;
}

public class GoogleLoginRequestDto
{
    [Required]
    [MaxLength(10000)]
    public string IdToken { get; set; } = string.Empty;
}

public class RefreshTokenRequestDto
{
    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}

public class ChangePasswordDto
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required]
    [StrongPassword]
    [MaxLength(100)]
    public string NewPassword { get; set; } = string.Empty;
}

/// <summary>Kết quả đăng nhập: access token (JWT) + refresh token</summary>
public class LoginResponseDto
{
    public string Token { get; set; } = string.Empty;
    public string TokenType { get; set; } = "Bearer";
    public int ExpiresIn { get; set; }
    public DateTime ExpiresAt { get; set; }
    public string RefreshToken { get; set; } = string.Empty;
    public DateTime RefreshTokenExpiresAt { get; set; }
    public UserResponseDto User { get; set; } = null!;
}

public class UserResponseDto
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string Role { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public bool NotifyByEmail { get; set; }
    public string? TelegramChatId { get; set; }
    public Entities.AlertSeverity NotifyMinSeverity { get; set; }
}

/// <summary>Admin tạo tài khoản (được chọn vai trò)</summary>
public class CreateUserDto : RegisterRequestDto
{
    [Required]
    [RegularExpression("^(Admin|Manager|Farmer)$", ErrorMessage = "Vai trò phải là Admin, Manager hoặc Farmer")]
    public string Role { get; set; } = Entities.Roles.Farmer;
}

public class UpdateUserDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    [MaxLength(20)]
    public string? PhoneNumber { get; set; }

    /// <summary>Chỉ Admin được đổi vai trò</summary>
    [RegularExpression("^(Admin|Manager|Farmer)$", ErrorMessage = "Vai trò phải là Admin, Manager hoặc Farmer")]
    public string? Role { get; set; }

    /// <summary>Chỉ Admin được khóa / mở khóa</summary>
    public bool? IsActive { get; set; }

    [StrongPassword]
    public string? NewPassword { get; set; }
}

public class UserQuery : PagedQuery
{
    public string? Search { get; set; }
    public string? Role { get; set; }
    public bool? IsActive { get; set; }
}

/// <summary>Mật khẩu tối thiểu 8 ký tự, có cả chữ và số</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class StrongPasswordAttribute() : RegularExpressionAttribute(@"^(?=.*[A-Za-z])(?=.*\d).{8,100}$")
{
    public override string FormatErrorMessage(string name) => "Mật khẩu phải dài 8-100 ký tự và gồm cả chữ lẫn số";
}

public class ForgotPasswordDto
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordDto
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    [RegularExpression(@"^(\d{6}|[A-Za-z0-9_-]{20,128})$", ErrorMessage = "Mã OTP không đúng định dạng")]
    public string Token { get; set; } = string.Empty;

    [Required]
    [StrongPassword]
    public string NewPassword { get; set; } = string.Empty;
}

public class NotificationSettingsDto
{
    public bool NotifyByEmail { get; set; } = true;

    [MaxLength(50)]
    [RegularExpression(@"^-?\d{1,20}$", ErrorMessage = "Chat ID Telegram là một số")]
    public string? TelegramChatId { get; set; }

    public Entities.AlertSeverity NotifyMinSeverity { get; set; } = Entities.AlertSeverity.Warning;
}

/// <summary>Mã nhận thông báo đẩy của điện thoại (Expo push token)</summary>
public class PushTokenDto
{
    [Required(ErrorMessage = "Thiếu mã thông báo đẩy")]
    [MaxLength(200)]
    public string Token { get; set; } = string.Empty;

    [MaxLength(20)]
    [RegularExpression("^(android|ios|web)$", ErrorMessage = "Nền tảng phải là android, ios hoặc web")]
    public string? Platform { get; set; }

    [MaxLength(100)]
    public string? DeviceName { get; set; }
}
