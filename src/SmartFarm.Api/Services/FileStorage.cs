using SmartFarm.Api.Common;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

/// <summary>Nơi lưu file nhị phân. Mặc định là ổ đĩa cục bộ; có thể thay bằng S3/Azure Blob sau này.</summary>
public interface IFileStorage
{
    /// <summary>Lưu nội dung và trả về khóa lưu trữ (đường dẫn tương đối, dùng "/")</summary>
    Task<string> SaveAsync(Stream content, string extension, CancellationToken ct = default);

    Task DeleteAsync(string storageKey, CancellationToken ct = default);

    /// <summary>Mở file để đọc; null nếu không còn tồn tại</summary>
    Stream? OpenRead(string storageKey);

    /// <summary>URL công khai để client hiển thị / tải file</summary>
    string GetPublicUrl(string storageKey);
}

public class LocalFileStorage(IOptions<UploadOptions> options, ILogger<LocalFileStorage> logger) : IFileStorage
{
    private readonly UploadOptions _options = options.Value;

    public string RootPath => Path.GetFullPath(_options.RootPath);

    public async Task<string> SaveAsync(Stream content, string extension, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var key = $"{now:yyyy}/{now:MM}/{Guid.NewGuid():N}{extension}";
        var fullPath = ResolvePath(key);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);

        await using var file = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await content.CopyToAsync(file, ct);
        return key;
    }

    public Task DeleteAsync(string storageKey, CancellationToken ct = default)
    {
        try
        {
            var fullPath = ResolvePath(storageKey);
            if (File.Exists(fullPath)) File.Delete(fullPath);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or BadRequestException)
        {
            // Không làm hỏng nghiệp vụ chỉ vì không xóa được file
            logger.LogWarning(ex, "Không xóa được file {Key}", storageKey);
        }
        return Task.CompletedTask;
    }

    public Stream? OpenRead(string storageKey)
    {
        var fullPath = ResolvePath(storageKey);
        return File.Exists(fullPath)
            ? new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true)
            : null;
    }

    public string GetPublicUrl(string storageKey) => $"{_options.RequestPath.TrimEnd('/')}/{storageKey}";

    /// <summary>Chặn path traversal: khóa phải nằm trong thư mục gốc</summary>
    private string ResolvePath(string storageKey)
    {
        var root = RootPath;
        var full = Path.GetFullPath(Path.Combine(root, storageKey));
        if (!full.StartsWith(root.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new BadRequestException("Đường dẫn file không hợp lệ");
        return full;
    }
}
