using System.ComponentModel.DataAnnotations;

namespace SmartFarm.Api.Entities;

/// <summary>
/// Nhật ký thao tác: ai đã tạo / sửa / xóa dữ liệu gì, lúc nào, từ đâu.
/// Được ghi tự động khi lưu thay đổi vào CSDL (xem AuditTrail).
/// </summary>
public class AuditLog
{
    [Key]
    public long Id { get; set; }

    /// <summary>Null = hệ thống (bộ lập lịch, luật tự động, thiết bị...)</summary>
    public int? UserId { get; set; }

    [MaxLength(150)]
    public string? UserName { get; set; }

    /// <summary>Create / Update / Delete</summary>
    [Required]
    [MaxLength(20)]
    public string Action { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string EntityType { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? EntityId { get; set; }

    /// <summary>JSON: Create/Delete = giá trị các trường; Update = { "Trường": { "old": ..., "new": ... } }</summary>
    public string? Changes { get; set; }

    [MaxLength(45)]
    public string? IpAddress { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
