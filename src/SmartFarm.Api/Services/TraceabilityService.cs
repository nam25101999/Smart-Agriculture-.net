using System.Security.Cryptography;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using QRCoder;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface ITraceabilityService
{
    /// <summary>Lấy (hoặc tạo nếu chưa có) mã truy xuất cho lô thu hoạch trong phạm vi người dùng</summary>
    Task<string> EnsureCodeAsync(int harvestRecordId, CancellationToken ct = default);

    /// <summary>Thông tin công khai theo mã (không cần đăng nhập)</summary>
    Task<TraceDto> GetPublicAsync(string code, CancellationToken ct = default);
}

public class TraceabilityService(IUnitOfWork uow, IHarvestRecordService harvests, IFileStorage storage) : ITraceabilityService
{
    // Bỏ các ký tự dễ nhầm (0/o, 1/l/i) để đọc / gõ tay dễ hơn
    private const string Alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    private const int CodeLength = 10;
    private const int MaxImages = 30;

    public static string NewCode() => RandomNumberGenerator.GetString(Alphabet, CodeLength);

    public static bool IsValidCode(string? code) =>
        code is { Length: CodeLength } && code.All(c => Alphabet.Contains(c));

    /// <summary>Ảnh PNG mã QR chứa đường dẫn</summary>
    public static byte[] QrPng(string text, int pixelsPerModule)
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(text, QRCodeGenerator.ECCLevel.Q);
        return new PngByteQRCode(data).GetGraphic(Math.Clamp(pixelsPerModule, 2, 40));
    }

    public async Task<string> EnsureCodeAsync(int harvestRecordId, CancellationToken ct = default)
    {
        var record = await harvests.GetByIdAsync(harvestRecordId, ct); // kiểm tra quyền
        if (record.TraceCode is null)
        {
            var tracked = await uow.HarvestRecords.Query().FirstAsync(h => h.Id == harvestRecordId, ct);
            tracked.TraceCode = NewCode();
            await uow.SaveChangesAsync(ct);
            return tracked.TraceCode;
        }
        return record.TraceCode;
    }

    public async Task<TraceDto> GetPublicAsync(string code, CancellationToken ct = default)
    {
        code = code.Trim().ToLowerInvariant();
        if (!IsValidCode(code)) throw new NotFoundException("Không tìm thấy mã truy xuất");

        var h = await uow.HarvestRecords.QueryNoTracking()
                    .Where(x => x.TraceCode == code)
                    .Select(x => new
                    {
                        x.Id, x.HarvestDate, x.QuantityKg, x.QualityGrade, x.PlantingSeasonId,
                        SeasonCode = x.PlantingSeason!.SeasonCode, SeasonStart = x.PlantingSeason.StartDate,
                        CropName = x.PlantingSeason.Crop!.Name, CropCategory = x.PlantingSeason.Crop.Category,
                        ZoneName = x.PlantingSeason.Zone!.Name, x.PlantingSeason.Zone.ZoneType,
                        FarmName = x.PlantingSeason.Zone.Farm!.Name, FarmLocation = x.PlantingSeason.Zone.Farm.Location
                    })
                    .FirstOrDefaultAsync(ct)
                ?? throw new NotFoundException("Không tìm thấy mã truy xuất");

        // Chỉ các công việc trước khi thu hoạch lô này; không công khai chi phí, người thực hiện, ghi chú nội bộ
        var activities = await uow.FarmActivities.QueryNoTracking()
            .Where(a => a.PlantingSeasonId == h.PlantingSeasonId && a.PerformedAt <= h.HarvestDate)
            .OrderBy(a => a.PerformedAt)
            .Select(a => new { a.Id, a.PerformedAt, a.ActivityType, a.Material, a.Quantity, a.Unit })
            .ToListAsync(ct);

        var activityIds = activities.Select(a => a.Id).ToList();
        var images = await uow.FileAttachments.QueryNoTracking()
            .Where(f => f.Kind == FileKind.Image &&
                        ((f.OwnerType == FileOwnerType.HarvestRecord && f.OwnerId == h.Id) ||
                         (f.OwnerType == FileOwnerType.PlantingSeason && f.OwnerId == h.PlantingSeasonId) ||
                         (f.OwnerType == FileOwnerType.FarmActivity && activityIds.Contains(f.OwnerId))))
            .OrderBy(f => f.CreatedAt)
            .Take(MaxImages)
            .Select(f => new { f.StorageKey, f.Caption })
            .ToListAsync(ct);

        return new TraceDto
        {
            Code = code,
            ProductName = h.CropName,
            ProductCategory = h.CropCategory,
            FarmName = h.FarmName,
            FarmLocation = h.FarmLocation,
            ZoneName = h.ZoneName,
            ZoneType = h.ZoneType,
            SeasonCode = h.SeasonCode,
            SeasonStartDate = h.SeasonStart,
            HarvestDate = h.HarvestDate,
            QuantityKg = h.QuantityKg,
            QualityGrade = h.QualityGrade,
            Activities = activities.Select(a => new TraceActivityDto
            {
                PerformedAt = a.PerformedAt, ActivityType = a.ActivityType, Label = ActivityLabels.Of(a.ActivityType),
                Material = a.Material, Quantity = a.Quantity, Unit = a.Unit
            }).ToList(),
            Images = images.Select(i => new TraceImageDto { Url = storage.GetPublicUrl(i.StorageKey), Caption = i.Caption }).ToList()
        };
    }
}
