using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class ImageDto
{
    public int Id { get; set; }
    public ImageOwnerType OwnerType { get; set; }
    public int OwnerId { get; set; }

    /// <summary>Đường dẫn để hiển thị ảnh, ví dụ: /uploads/2026/12/abc.jpg</summary>
    public string Url { get; set; } = string.Empty;

    public string? OriginalFileName { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string? Caption { get; set; }
    public int? UploadedByUserId { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Form multipart/form-data để tải ảnh lên</summary>
public class UploadImageForm
{
    [Required]
    public ImageOwnerType OwnerType { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int OwnerId { get; set; }

    /// <summary>File ảnh JPEG / PNG / GIF / WEBP</summary>
    [Required(ErrorMessage = "Vui lòng chọn file ảnh")]
    public IFormFile File { get; set; } = null!;

    [MaxLength(300)]
    public string? Caption { get; set; }
}

public class UpdateImageCaptionDto
{
    [MaxLength(300)]
    public string? Caption { get; set; }
}
