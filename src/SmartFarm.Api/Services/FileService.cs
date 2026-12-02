using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

/// <summary>Tải lên / quản lý file dùng chung cho ảnh và tài liệu</summary>
public interface IFileService
{
    Task<FileDto> UploadAsync(FileOwnerType ownerType, int ownerId, Stream content, string? fileName, string? caption,
        CancellationToken ct = default);

    Task<List<FileDto>> ListAsync(FileOwnerType ownerType, int ownerId, FileKind? kind = null, CancellationToken ct = default);
    Task<FileDto> GetAsync(int id, CancellationToken ct = default);

    /// <summary>Mở nội dung file để tải về (kèm tên file gốc)</summary>
    Task<(Stream Content, FileDto File)> OpenAsync(int id, CancellationToken ct = default);

    Task<FileDto> UpdateCaptionAsync(int id, string? caption, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);

    /// <summary>Xóa toàn bộ file của các đối tượng đã bị xóa (không kiểm tra quyền, gọi từ service khác)</summary>
    Task PurgeOwnersAsync(FileOwnerType ownerType, IReadOnlyCollection<int> ownerIds, CancellationToken ct = default);
}

public class FileService(
    IUnitOfWork uow,
    IAccessService access,
    ICurrentUser currentUser,
    IFileStorage storage,
    IOptions<UploadOptions> options) : IFileService
{
    private readonly UploadOptions _options = options.Value;

    public async Task<FileDto> UploadAsync(FileOwnerType ownerType, int ownerId, Stream content, string? fileName,
        string? caption, CancellationToken ct = default)
    {
        await EnsureAccessAsync(ownerType, ownerId, write: true, ct);

        var count = await uow.FileAttachments.CountAsync(f => f.OwnerType == ownerType && f.OwnerId == ownerId, ct);
        if (count >= _options.MaxFilesPerOwner)
            throw new BadRequestException($"Mỗi đối tượng chỉ được tối đa {_options.MaxFilesPerOwner} file");

        // Đọc vào bộ nhớ có giới hạn rồi mới kiểm tra loại file theo nội dung
        var hardLimit = Math.Max(_options.MaxImageSizeBytes, _options.MaxDocumentSizeBytes);
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await content.ReadAsync(chunk, ct)) > 0)
        {
            if (buffer.Length + read > hardLimit)
                throw new BadRequestException($"File vượt quá dung lượng cho phép ({hardLimit / 1024 / 1024} MB)");
            buffer.Write(chunk, 0, read);
        }
        if (buffer.Length == 0) throw new BadRequestException("File rỗng");

        var type = FileTypeDetector.Detect(buffer.GetBuffer().AsSpan(0, (int)buffer.Length), fileName)
                   ?? throw new BadRequestException($"Định dạng không được hỗ trợ. Chỉ nhận {FileTypeDetector.SupportedDescription}");

        var (limit, limitMb) = type.Kind == FileKind.Image
            ? (_options.MaxImageSizeBytes, _options.MaxImageSizeMB)
            : (_options.MaxDocumentSizeBytes, _options.MaxDocumentSizeMB);
        if (buffer.Length > limit)
            throw new BadRequestException(
                $"{(type.Kind == FileKind.Image ? "Ảnh" : "Tài liệu")} vượt quá dung lượng cho phép ({limitMb} MB)");

        buffer.Position = 0;
        var key = await storage.SaveAsync(buffer, type.Extension, ct);

        var file = new FileAttachment
        {
            OwnerType = ownerType,
            OwnerId = ownerId,
            Kind = type.Kind,
            StorageKey = key,
            OriginalFileName = SanitizeFileName(fileName, type.Extension),
            ContentType = type.ContentType,
            SizeBytes = buffer.Length,
            Caption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim(),
            UploadedByUserId = currentUser.UserId
        };
        uow.FileAttachments.Add(file);
        try
        {
            await uow.SaveChangesAsync(ct);
        }
        catch
        {
            await storage.DeleteAsync(key, CancellationToken.None);
            throw;
        }
        return ToDto(file);
    }

    public async Task<List<FileDto>> ListAsync(FileOwnerType ownerType, int ownerId, FileKind? kind = null,
        CancellationToken ct = default)
    {
        await EnsureAccessAsync(ownerType, ownerId, write: false, ct);
        var query = uow.FileAttachments.QueryNoTracking().Where(f => f.OwnerType == ownerType && f.OwnerId == ownerId);
        if (kind.HasValue) query = query.Where(f => f.Kind == kind);
        var files = await query.OrderByDescending(f => f.CreatedAt).ThenByDescending(f => f.Id).ToListAsync(ct);
        return files.Select(ToDto).ToList();
    }

    public async Task<FileDto> GetAsync(int id, CancellationToken ct = default) =>
        ToDto(await FindAsync(id, write: false, ct));

    public async Task<(Stream Content, FileDto File)> OpenAsync(int id, CancellationToken ct = default)
    {
        var file = await FindAsync(id, write: false, ct);
        var stream = storage.OpenRead(file.StorageKey)
                     ?? throw new NotFoundException($"Nội dung file #{id} không còn trên máy chủ");
        return (stream, ToDto(file));
    }

    public async Task<FileDto> UpdateCaptionAsync(int id, string? caption, CancellationToken ct = default)
    {
        var file = await FindAsync(id, write: true, ct);
        file.Caption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim();
        await uow.SaveChangesAsync(ct);
        return ToDto(file);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var file = await FindAsync(id, write: true, ct);
        uow.FileAttachments.Remove(file);
        await uow.SaveChangesAsync(ct);
        await storage.DeleteAsync(file.StorageKey, ct);
    }

    public async Task PurgeOwnersAsync(FileOwnerType ownerType, IReadOnlyCollection<int> ownerIds, CancellationToken ct = default)
    {
        if (ownerIds.Count == 0) return;
        var files = await uow.FileAttachments.Query()
            .Where(f => f.OwnerType == ownerType && ownerIds.Contains(f.OwnerId))
            .ToListAsync(ct);
        if (files.Count == 0) return;

        uow.FileAttachments.RemoveRange(files);
        await uow.SaveChangesAsync(ct);
        foreach (var file in files)
            await storage.DeleteAsync(file.StorageKey, ct);
    }

    // ---------------------------------------------------------------------

    private async Task<FileAttachment> FindAsync(int id, bool write, CancellationToken ct)
    {
        var file = await uow.FileAttachments.Query().FirstOrDefaultAsync(f => f.Id == id, ct)
                   ?? throw new NotFoundException($"Không tìm thấy file #{id}");
        try
        {
            await EnsureAccessAsync(file.OwnerType, file.OwnerId, write, ct);
        }
        catch (NotFoundException)
        {
            // Không lộ sự tồn tại của file thuộc dữ liệu người khác
            throw new NotFoundException($"Không tìm thấy file #{id}");
        }
        return file;
    }

    /// <summary>Quyền với file = quyền với đối tượng chứa file</summary>
    private async Task EnsureAccessAsync(FileOwnerType ownerType, int ownerId, bool write, CancellationToken ct)
    {
        switch (ownerType)
        {
            case FileOwnerType.Farm:
                await access.GetFarmAsync(ownerId, ct);
                if (write) await access.EnsureCanOperateFarmAsync(ownerId, ct);
                break;
            case FileOwnerType.Zone:
            {
                var zone = await access.GetZoneAsync(ownerId, ct);
                if (write) await access.EnsureCanOperateFarmAsync(zone.FarmId, ct);
                break;
            }
            case FileOwnerType.PlantingSeason:
            {
                var season = await access.GetSeasonAsync(ownerId, ct);
                if (write)
                {
                    var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
                    await access.EnsureCanOperateFarmAsync(farmId, ct);
                }
                break;
            }
            case FileOwnerType.FarmActivity:
            {
                var seasonIds = access.Seasons().Select(s => s.Id);
                var info = await uow.FarmActivities.QueryNoTracking()
                    .Where(a => a.Id == ownerId && seasonIds.Contains(a.PlantingSeasonId))
                    .Select(a => new { a.PlantingSeason!.Zone!.FarmId })
                    .FirstOrDefaultAsync(ct)
                    ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{ownerId}");
                if (write) await access.EnsureCanOperateFarmAsync(info.FarmId, ct);
                break;
            }
            case FileOwnerType.HarvestRecord:
            {
                var seasonIds = access.Seasons().Select(s => s.Id);
                var info = await uow.HarvestRecords.QueryNoTracking()
                    .Where(h => h.Id == ownerId && seasonIds.Contains(h.PlantingSeasonId))
                    .Select(h => new { h.PlantingSeason!.Zone!.FarmId })
                    .FirstOrDefaultAsync(ct)
                    ?? throw new NotFoundException($"Không tìm thấy bản ghi thu hoạch #{ownerId}");
                if (write) await access.EnsureCanOperateFarmAsync(info.FarmId, ct);
                break;
            }
            case FileOwnerType.Crop:
                // Danh mục cây trồng: ai cũng xem được, chỉ Admin/Manager được sửa
                if (!await uow.Crops.AnyAsync(c => c.Id == ownerId, ct))
                    throw new NotFoundException($"Không tìm thấy cây trồng #{ownerId}");
                if (write && !currentUser.CanAccessAllFarms) throw new ForbiddenException();
                break;
            case FileOwnerType.User:
                // File cá nhân: chính chủ hoặc Admin được sửa; Admin/Manager được xem của mọi người
                var allowed = currentUser.UserId == ownerId || (write ? currentUser.IsAdmin : currentUser.CanAccessAllFarms);
                if (!allowed || !await uow.Users.AnyAsync(u => u.Id == ownerId, ct))
                    throw new NotFoundException($"Không tìm thấy người dùng #{ownerId}");
                break;
            default:
                throw new BadRequestException("Loại đối tượng không hợp lệ");
        }
    }

    /// <summary>Bỏ đường dẫn / ký tự điều khiển; đảm bảo đuôi file khớp với loại thật</summary>
    private static string SanitizeFileName(string? fileName, string extension)
    {
        var name = string.IsNullOrWhiteSpace(fileName) ? "file" : Path.GetFileName(fileName.Replace('\\', '/')).Trim();
        name = new string(name.Where(c => !char.IsControl(c)).ToArray());
        var stem = Path.GetFileNameWithoutExtension(name);
        if (string.IsNullOrWhiteSpace(stem)) stem = "file";
        if (stem.Length > 200) stem = stem[..200];
        return stem + extension;
    }

    private FileDto ToDto(FileAttachment f) => new()
    {
        Id = f.Id,
        OwnerType = f.OwnerType,
        OwnerId = f.OwnerId,
        Kind = f.Kind,
        Url = storage.GetPublicUrl(f.StorageKey),
        DownloadUrl = $"/api/files/{f.Id}/download",
        OriginalFileName = f.OriginalFileName,
        ContentType = f.ContentType,
        SizeBytes = f.SizeBytes,
        Caption = f.Caption,
        UploadedByUserId = f.UploadedByUserId,
        CreatedAt = f.CreatedAt
    };
}
