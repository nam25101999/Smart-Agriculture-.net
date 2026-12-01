using System.ComponentModel.DataAnnotations;

namespace SmartFarm.Api.Entities;

/// <summary>
/// File tải lên (ảnh hoặc tài liệu) gắn với một đối tượng: nông trại, khu vực, vụ mùa...
/// Nội dung lưu trên ổ đĩa / volume với tên ngẫu nhiên, CSDL chỉ giữ thông tin mô tả.
/// </summary>
public class FileAttachment
{
    [Key]
    public int Id { get; set; }

    public FileOwnerType OwnerType { get; set; }

    public int OwnerId { get; set; }

    public FileKind Kind { get; set; }

    /// <summary>Tên file lưu trữ (ngẫu nhiên, không đoán được), ví dụ: 2026/12/3f2a...e1.pdf</summary>
    [Required]
    [MaxLength(200)]
    public string StorageKey { get; set; } = string.Empty;

    /// <summary>Tên file gốc phía người dùng (dùng khi tải về)</summary>
    [MaxLength(255)]
    public string? OriginalFileName { get; set; }

    [Required]
    [MaxLength(100)]
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    [MaxLength(300)]
    public string? Caption { get; set; }

    public int? UploadedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
