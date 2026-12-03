using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class User
{
    [Key]
    public int Id { get; set; }

    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(100, ErrorMessage = "Họ tên không được vượt quá 100 ký tự")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    [MaxLength(150, ErrorMessage = "Email không được vượt quá 150 ký tự")]
    public string Email { get; set; } = string.Empty;

    /// <summary>Google OIDC subject; stable identifier for Google sign-in.</summary>
    [JsonIgnore]
    [MaxLength(255)]
    public string? GoogleSubject { get; set; }

    /// <summary>Hash BCrypt của mật khẩu</summary>
    [JsonIgnore]
    [Required]
    [MaxLength(255)]
    public string Password { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    [MaxLength(20)]
    public string? PhoneNumber { get; set; }

    [Required]
    [MaxLength(50)]
    public string Role { get; set; } = Roles.Farmer;

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public DateTime? LastLoginAt { get; set; }

    // ----- Bảo mật đăng nhập -----
    [JsonIgnore]
    public int FailedLoginCount { get; set; }

    [JsonIgnore]
    public DateTime? LockoutEndAt { get; set; }

    // ----- Tùy chọn nhận thông báo cảnh báo -----
    public bool NotifyByEmail { get; set; } = true;

    /// <summary>Chat ID Telegram để nhận cảnh báo (để trống = không nhận)</summary>
    [MaxLength(50)]
    public string? TelegramChatId { get; set; }

    /// <summary>Chỉ gửi cảnh báo có mức độ từ mức này trở lên</summary>
    public AlertSeverity NotifyMinSeverity { get; set; } = AlertSeverity.Warning;

    [JsonIgnore]
    public ICollection<Farm> Farms { get; set; } = new List<Farm>();

    [JsonIgnore]
    public ICollection<FarmMember> FarmMemberships { get; set; } = new List<FarmMember>();

    [JsonIgnore]
    public ICollection<PushDevice> PushDevices { get; set; } = new List<PushDevice>();

    [JsonIgnore]
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}
