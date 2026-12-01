using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.Entities;

/// <summary>
/// Ảnh được tải lên và gắn với một đối tượng (nông trại, khu vực, vụ mùa...).
/// File lưu trên ổ đĩa / volume với tên ngẫu nhiên, CSDL chỉ giữ thông tin mô tả.
/// </summary>
public class ImageFile
{
    [Key]
    public int Id { get; set; }

    public ImageOwnerType OwnerType { get; set; }

    public int OwnerId { get; set; }

    /// <summary>Tên file lưu trữ (ngẫu nhiên, không đoán được), ví dụ: 2026/12/3f2a...e1.jpg</summary>
    [Required]
    [MaxLength(200)]
    public string StorageKey { get; set; } = string.Empty;

    /// <summary>Tên file gốc phía người dùng (chỉ để hiển thị)</summary>
    [MaxLength(255)]
    public string? OriginalFileName { get; set; }

    [Required]
    [MaxLength(50)]
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    [MaxLength(300)]
    public string? Caption { get; set; }

    public int? UploadedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
