using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DemoDotNet.Services;

public interface IImageService
{
    Task<ImageDto> UploadAsync(ImageOwnerType ownerType, int ownerId, Stream content, string? fileName, string? caption,
        CancellationToken ct = default);

    Task<List<ImageDto>> ListAsync(ImageOwnerType ownerType, int ownerId, CancellationToken ct = default);
    Task<ImageDto> GetAsync(int id, CancellationToken ct = default);
    Task<ImageDto> UpdateCaptionAsync(int id, string? caption, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);

    /// <summary>Xóa toàn bộ ảnh của các đối tượng đã bị xóa (không kiểm tra quyền, gọi từ service khác)</summary>
    Task PurgeOwnersAsync(ImageOwnerType ownerType, IReadOnlyCollection<int> ownerIds, CancellationToken ct = default);
}

public class ImageService(
    AppDbContext db,
    IAccessService access,
    ICurrentUser currentUser,
    IFileStorage storage,
    IOptions<UploadOptions> options) : IImageService
{
    private readonly UploadOptions _options = options.Value;

    public async Task<ImageDto> UploadAsync(ImageOwnerType ownerType, int ownerId, Stream content, string? fileName,
        string? caption, CancellationToken ct = default)
    {
        await EnsureAccessAsync(ownerType, ownerId, write: true, ct);

        var count = await db.ImageFiles.CountAsync(i => i.OwnerType == ownerType && i.OwnerId == ownerId, ct);
        if (count >= _options.MaxImagesPerOwner)
            throw new BadRequestException($"Mỗi đối tượng chỉ được tối đa {_options.MaxImagesPerOwner} ảnh");

        // Đọc vào bộ nhớ có giới hạn để kiểm tra chữ ký file (không tin Content-Type / đuôi file từ client)
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await content.ReadAsync(chunk, ct)) > 0)
        {
            if (buffer.Length + read > _options.MaxFileSizeBytes)
                throw new BadRequestException($"Ảnh vượt quá dung lượng cho phép ({_options.MaxFileSizeMB} MB)");
            buffer.Write(chunk, 0, read);
        }
        if (buffer.Length == 0) throw new BadRequestException("File ảnh rỗng");

        var format = ImageFormatDetector.Detect(buffer.GetBuffer().AsSpan(0, (int)buffer.Length))
                     ?? throw new BadRequestException("Chỉ hỗ trợ ảnh JPEG, PNG, GIF hoặc WEBP");

        buffer.Position = 0;
        var key = await storage.SaveAsync(buffer, format.Extension, ct);

        var image = new ImageFile
        {
            OwnerType = ownerType,
            OwnerId = ownerId,
            StorageKey = key,
            OriginalFileName = SanitizeFileName(fileName),
            ContentType = format.ContentType,
            SizeBytes = buffer.Length,
            Caption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim(),
            UploadedByUserId = currentUser.UserId
        };
        db.ImageFiles.Add(image);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            await storage.DeleteAsync(key, CancellationToken.None);
            throw;
        }
        return ToDto(image);
    }

    public async Task<List<ImageDto>> ListAsync(ImageOwnerType ownerType, int ownerId, CancellationToken ct = default)
    {
        await EnsureAccessAsync(ownerType, ownerId, write: false, ct);
        var images = await db.ImageFiles.AsNoTracking()
            .Where(i => i.OwnerType == ownerType && i.OwnerId == ownerId)
            .OrderByDescending(i => i.CreatedAt).ThenByDescending(i => i.Id)
            .ToListAsync(ct);
        return images.Select(ToDto).ToList();
    }

    public async Task<ImageDto> GetAsync(int id, CancellationToken ct = default) =>
        ToDto(await FindAsync(id, write: false, ct));

    public async Task<ImageDto> UpdateCaptionAsync(int id, string? caption, CancellationToken ct = default)
    {
        var image = await FindAsync(id, write: true, ct);
        image.Caption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim();
        await db.SaveChangesAsync(ct);
        return ToDto(image);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var image = await FindAsync(id, write: true, ct);
        db.ImageFiles.Remove(image);
        await db.SaveChangesAsync(ct);
        await storage.DeleteAsync(image.StorageKey, ct);
    }

    public async Task PurgeOwnersAsync(ImageOwnerType ownerType, IReadOnlyCollection<int> ownerIds, CancellationToken ct = default)
    {
        if (ownerIds.Count == 0) return;
        var images = await db.ImageFiles
            .Where(i => i.OwnerType == ownerType && ownerIds.Contains(i.OwnerId))
            .ToListAsync(ct);
        if (images.Count == 0) return;

        db.ImageFiles.RemoveRange(images);
        await db.SaveChangesAsync(ct);
        foreach (var image in images)
            await storage.DeleteAsync(image.StorageKey, ct);
    }

    // ---------------------------------------------------------------------

    private async Task<ImageFile> FindAsync(int id, bool write, CancellationToken ct)
    {
        var image = await db.ImageFiles.FirstOrDefaultAsync(i => i.Id == id, ct)
                    ?? throw new NotFoundException($"Không tìm thấy ảnh #{id}");
        try
        {
            await EnsureAccessAsync(image.OwnerType, image.OwnerId, write, ct);
        }
        catch (NotFoundException)
        {
            // Không lộ sự tồn tại của ảnh thuộc dữ liệu người khác
            throw new NotFoundException($"Không tìm thấy ảnh #{id}");
        }
        return image;
    }

    /// <summary>Quyền với ảnh = quyền với đối tượng chứa ảnh</summary>
    private async Task EnsureAccessAsync(ImageOwnerType ownerType, int ownerId, bool write, CancellationToken ct)
    {
        switch (ownerType)
        {
            case ImageOwnerType.Farm:
                await access.GetFarmAsync(ownerId, ct);
                break;
            case ImageOwnerType.Zone:
                await access.GetZoneAsync(ownerId, ct);
                break;
            case ImageOwnerType.PlantingSeason:
                await access.GetSeasonAsync(ownerId, ct);
                break;
            case ImageOwnerType.FarmActivity:
            {
                var seasonIds = access.Seasons().Select(s => s.Id);
                if (!await db.FarmActivities.AnyAsync(a => a.Id == ownerId && seasonIds.Contains(a.PlantingSeasonId), ct))
                    throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{ownerId}");
                break;
            }
            case ImageOwnerType.HarvestRecord:
            {
                var seasonIds = access.Seasons().Select(s => s.Id);
                if (!await db.HarvestRecords.AnyAsync(h => h.Id == ownerId && seasonIds.Contains(h.PlantingSeasonId), ct))
                    throw new NotFoundException($"Không tìm thấy bản ghi thu hoạch #{ownerId}");
                break;
            }
            case ImageOwnerType.Crop:
                // Danh mục cây trồng: ai cũng xem được, chỉ Admin/Manager được sửa
                if (!await db.Crops.AnyAsync(c => c.Id == ownerId, ct))
                    throw new NotFoundException($"Không tìm thấy cây trồng #{ownerId}");
                if (write && !currentUser.CanAccessAllFarms) throw new ForbiddenException();
                break;
            case ImageOwnerType.User:
                // Ảnh đại diện: chính chủ hoặc Admin được sửa; Admin/Manager được xem của mọi người
                var allowed = currentUser.UserId == ownerId || (write ? currentUser.IsAdmin : currentUser.CanAccessAllFarms);
                if (!allowed || !await db.Users.AnyAsync(u => u.Id == ownerId, ct))
                    throw new NotFoundException($"Không tìm thấy người dùng #{ownerId}");
                break;
            default:
                throw new BadRequestException("Loại đối tượng không hợp lệ");
        }
    }

    private static string? SanitizeFileName(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)) return null;
        var name = Path.GetFileName(fileName.Replace('\\', '/')).Trim();
        name = new string(name.Where(c => !char.IsControl(c)).ToArray());
        return name.Length > 255 ? name[^255..] : name;
    }

    private ImageDto ToDto(ImageFile i) => new()
    {
        Id = i.Id,
        OwnerType = i.OwnerType,
        OwnerId = i.OwnerId,
        Url = storage.GetPublicUrl(i.StorageKey),
        OriginalFileName = i.OriginalFileName,
        ContentType = i.ContentType,
        SizeBytes = i.SizeBytes,
        Caption = i.Caption,
        UploadedByUserId = i.UploadedByUserId,
        CreatedAt = i.CreatedAt
    };
}

/// <summary>Nhận dạng định dạng ảnh qua "magic bytes" ở đầu file</summary>
public static class ImageFormatDetector
{
    public record Format(string ContentType, string Extension);

    public static Format? Detect(ReadOnlySpan<byte> data)
    {
        if (data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF)
            return new("image/jpeg", ".jpg");
        if (data.Length >= 8 && data[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
            return new("image/png", ".png");
        if (data.Length >= 6 && (data[..6].SequenceEqual("GIF87a"u8) || data[..6].SequenceEqual("GIF89a"u8)))
            return new("image/gif", ".gif");
        if (data.Length >= 12 && data[..4].SequenceEqual("RIFF"u8) && data.Slice(8, 4).SequenceEqual("WEBP"u8))
            return new("image/webp", ".webp");
        return null;
    }
}
