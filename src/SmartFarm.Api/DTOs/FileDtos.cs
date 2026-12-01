using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class FileDto
{
    public int Id { get; set; }
    public FileOwnerType OwnerType { get; set; }
    public int OwnerId { get; set; }
    public FileKind Kind { get; set; }

    /// <summary>Đường dẫn công khai, ví dụ: /uploads/2026/12/abc.jpg (ảnh hiển thị trực tiếp, tài liệu sẽ được tải về)</summary>
    public string Url { get; set; } = string.Empty;

    /// <summary>Đường dẫn tải về kèm tên file gốc (cần đăng nhập)</summary>
    public string DownloadUrl { get; set; } = string.Empty;

    public string? OriginalFileName { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string? Caption { get; set; }
    public int? UploadedByUserId { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Form multipart/form-data để tải file lên</summary>
public class UploadFileForm
{
    [Required]
    public FileOwnerType OwnerType { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int OwnerId { get; set; }

    /// <summary>Ảnh (JPEG, PNG, GIF, WEBP) hoặc tài liệu (PDF, DOCX, XLSX, CSV, TXT, ZIP)</summary>
    [Required(ErrorMessage = "Vui lòng chọn file")]
    public IFormFile File { get; set; } = null!;

    [MaxLength(300)]
    public string? Caption { get; set; }
}

public class UpdateFileCaptionDto
{
    [MaxLength(300)]
    public string? Caption { get; set; }
}
