using System.ComponentModel.DataAnnotations;

namespace SmartFarm.Api.Entities;

/// <summary>Mã đặt lại mật khẩu (chỉ lưu hash, dùng 1 lần, hết hạn nhanh)</summary>
public class PasswordResetToken
{
    [Key]
    public int Id { get; set; }

    public int UserId { get; set; }

    [Required]
    [MaxLength(128)]
    public string TokenHash { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public DateTime? UsedAt { get; set; }

    public int FailedAttempts { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? User { get; set; }
}

public enum NotificationChannel
{
    Email = 1,
    Telegram = 2,
    /// <summary>Thông báo đẩy lên điện thoại (Expo Push)</summary>
    Push = 3
}

/// <summary>Nhật ký gửi thông báo (phục vụ kiểm tra khi người dùng báo không nhận được)</summary>
public class NotificationLog
{
    [Key]
    public int Id { get; set; }

    public int? AlertId { get; set; }

    public int UserId { get; set; }

    public NotificationChannel Channel { get; set; }

    public bool Success { get; set; }

    [MaxLength(500)]
    public string? Error { get; set; }

    public DateTime SentAt { get; set; } = DateTime.UtcNow;
}
