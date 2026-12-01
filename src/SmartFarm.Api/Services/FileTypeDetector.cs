using System.IO.Compression;
using System.Text;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Services;

/// <summary>
/// Xác định loại file theo NỘI DUNG (magic bytes / cấu trúc), không tin Content-Type hay đuôi file từ client.
/// Chỉ cho phép danh sách trắng; HTML, SVG, file thực thi... luôn bị từ chối.
/// </summary>
public static class FileTypeDetector
{
    public record FileType(FileKind Kind, string ContentType, string Extension);

    public static readonly FileType Jpeg = new(FileKind.Image, "image/jpeg", ".jpg");
    public static readonly FileType Png = new(FileKind.Image, "image/png", ".png");
    public static readonly FileType Gif = new(FileKind.Image, "image/gif", ".gif");
    public static readonly FileType Webp = new(FileKind.Image, "image/webp", ".webp");
    public static readonly FileType Pdf = new(FileKind.Document, "application/pdf", ".pdf");
    public static readonly FileType Docx = new(FileKind.Document,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx");
    public static readonly FileType Xlsx = new(FileKind.Document,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx");
    public static readonly FileType Zip = new(FileKind.Document, "application/zip", ".zip");
    public static readonly FileType Csv = new(FileKind.Document, "text/csv", ".csv");
    public static readonly FileType Txt = new(FileKind.Document, "text/plain", ".txt");

    public const string SupportedDescription = "ảnh JPEG, PNG, GIF, WEBP hoặc tài liệu PDF, DOCX, XLSX, CSV, TXT, ZIP";

    /// <param name="data">Toàn bộ nội dung file</param>
    /// <param name="fileName">Tên file gốc: chỉ dùng để phân biệt CSV/TXT và DOCX/XLSX/ZIP sau khi nội dung đã hợp lệ</param>
    public static FileType? Detect(ReadOnlySpan<byte> data, string? fileName)
    {
        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();

        if (data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF) return Jpeg;
        if (data.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return Png;
        if (data.StartsWith("GIF87a"u8) || data.StartsWith("GIF89a"u8)) return Gif;
        if (data.Length >= 12 && data.StartsWith("RIFF"u8) && data.Slice(8, 4).SequenceEqual("WEBP"u8)) return Webp;
        if (data.StartsWith("%PDF-"u8)) return Pdf;
        if (data.StartsWith("PK\u0003\u0004"u8) || data.StartsWith("PK\u0005\u0006"u8)) return DetectZipContainer(data, ext);
        if (ext is ".csv" or ".txt" && IsPlainText(data)) return ext == ".csv" ? Csv : Txt;
        return null;
    }

    /// <summary>DOCX/XLSX là file ZIP có cấu trúc riêng => kiểm tra phần tử bắt buộc bên trong</summary>
    private static FileType? DetectZipContainer(ReadOnlySpan<byte> data, string ext)
    {
        try
        {
            using var archive = new ZipArchive(new MemoryStream(data.ToArray(), writable: false), ZipArchiveMode.Read);
            var names = archive.Entries.Select(e => e.FullName).ToHashSet(StringComparer.OrdinalIgnoreCase);
            var isOffice = names.Contains("[Content_Types].xml");
            return ext switch
            {
                ".docx" when isOffice && names.Contains("word/document.xml") => Docx,
                ".xlsx" when isOffice && names.Contains("xl/workbook.xml") => Xlsx,
                ".docx" or ".xlsx" => null, // đuôi Office nhưng nội dung không đúng
                _ => Zip
            };
        }
        catch (InvalidDataException)
        {
            return null; // ZIP hỏng
        }
    }

    /// <summary>Văn bản UTF-8 hợp lệ (cho phép BOM), không chứa ký tự NUL</summary>
    private static bool IsPlainText(ReadOnlySpan<byte> data)
    {
        if (data.Length == 0 || data.Contains((byte)0)) return false;
        if (data.StartsWith(new byte[] { 0xEF, 0xBB, 0xBF })) data = data[3..];
        try
        {
            new UTF8Encoding(false, throwOnInvalidBytes: true).GetCharCount(data);
            return true;
        }
        catch (DecoderFallbackException)
        {
            return false;
        }
    }
}
