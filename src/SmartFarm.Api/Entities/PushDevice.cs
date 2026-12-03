using System.ComponentModel.DataAnnotations;

namespace SmartFarm.Api.Entities;

/// <summary>Điện thoại đã đăng ký nhận thông báo đẩy (mã Expo push token của app di động)</summary>
public class PushDevice
{
    [Key]
    public int Id { get; set; }

    public int UserId { get; set; }

    /// <summary>Dạng ExponentPushToken[...]</summary>
    [Required]
    [MaxLength(200)]
    public string Token { get; set; } = string.Empty;

    /// <summary>android / ios</summary>
    [MaxLength(20)]
    public string? Platform { get; set; }

    [MaxLength(100)]
    public string? DeviceName { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;

    public User? User { get; set; }
}
