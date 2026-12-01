using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;

namespace DemoDotNet.Services;

public interface IHarvestRecordService
{
    Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery query, CancellationToken ct = default, int maxPageSize = 500);
    Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default);
    Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default);
    Task<HarvestRecord> UpdateAsync(int id, UpdateHarvestRecordDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class HarvestRecordService(AppDbContext db, IAccessService access, IFileService files) : IHarvestRecordService
{
    private IQueryable<HarvestRecord> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return db.HarvestRecords.Where(h => seasonIds.Contains(h.PlantingSeasonId));
    }

    public async Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery q, CancellationToken ct = default, int maxPageSize = 500)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(h => h.PlantingSeasonId == q.PlantingSeasonId);
        if (q.FarmId.HasValue) query = query.Where(h => h.PlantingSeason!.Zone!.FarmId == q.FarmId);
        if (q.From.HasValue) query = query.Where(h => h.HarvestDate >= q.From);
        if (q.To.HasValue) query = query.Where(h => h.HarvestDate <= q.To);
        return await query.OrderByDescending(h => h.HarvestDate).ToPagedAsync(q, ct, maxPageSize);
    }

    public async Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(h => h.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy nhật ký thu hoạch #{id}");

    public async Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        if (season.Status is SeasonStatus.Planned or SeasonStatus.Failed)
            throw new BadRequestException($"Không thể ghi nhận thu hoạch cho vụ mùa ở trạng thái {season.Status}");
        if (dto.HarvestDate < season.StartDate)
            throw new BadRequestException("Ngày thu hoạch không thể trước ngày bắt đầu vụ mùa");

        // Lần thu hoạch đầu tiên tự chuyển vụ sang "Đang thu hoạch"
        if (season.Status == SeasonStatus.Growing) season.Status = SeasonStatus.Harvesting;

        var record = new HarvestRecord
        {
            PlantingSeasonId = season.Id,
            HarvestDate = dto.HarvestDate,
            QuantityKg = dto.QuantityKg,
            QualityGrade = dto.QualityGrade,
            UnitPrice = dto.UnitPrice,
            HarvestedBy = dto.HarvestedBy,
            Notes = dto.Notes,
            TraceCode = TraceabilityService.NewCode(),
            CreatedAt = DateTime.UtcNow
        };
        db.HarvestRecords.Add(record);
        season.ActualYieldKg += record.QuantityKg;
        await db.SaveChangesAsync(ct);
        return record;
    }

    public async Task<HarvestRecord> UpdateAsync(int id, UpdateHarvestRecordDto dto, CancellationToken ct = default)
    {
        var record = await GetByIdAsync(id, ct);
        var season = await db.PlantingSeasons.FirstAsync(s => s.Id == record.PlantingSeasonId, ct);

        season.ActualYieldKg += dto.QuantityKg - record.QuantityKg;
        record.HarvestDate = dto.HarvestDate;
        record.QuantityKg = dto.QuantityKg;
        record.QualityGrade = dto.QualityGrade;
        record.UnitPrice = dto.UnitPrice;
        record.HarvestedBy = dto.HarvestedBy;
        record.Notes = dto.Notes;
        await db.SaveChangesAsync(ct);
        return record;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var record = await GetByIdAsync(id, ct);
        var season = await db.PlantingSeasons.FirstAsync(s => s.Id == record.PlantingSeasonId, ct);
        season.ActualYieldKg = Math.Max(0, season.ActualYieldKg - record.QuantityKg);
        db.HarvestRecords.Remove(record);
        await db.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.HarvestRecord, [id], ct);
    }
}

public interface IFarmActivityService
{
    Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery query, CancellationToken ct = default);
    Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default);
    Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default);
    Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class FarmActivityService(AppDbContext db, IAccessService access, IFileService files) : IFarmActivityService
{
    private IQueryable<FarmActivity> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return db.FarmActivities.Where(a => seasonIds.Contains(a.PlantingSeasonId));
    }

    public async Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery q, CancellationToken ct = default)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(a => a.PlantingSeasonId == q.PlantingSeasonId);
        if (q.ActivityType.HasValue) query = query.Where(a => a.ActivityType == q.ActivityType);
        if (q.From.HasValue) query = query.Where(a => a.PerformedAt >= q.From);
        if (q.To.HasValue) query = query.Where(a => a.PerformedAt <= q.To);
        return await query.OrderByDescending(a => a.PerformedAt).ToPagedAsync(q, ct);
    }

    public async Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(a => a.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{id}");

    public async Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        var activity = new FarmActivity { PlantingSeasonId = season.Id, CreatedAt = DateTime.UtcNow };
        Map(dto, activity);
        db.FarmActivities.Add(activity);
        await db.SaveChangesAsync(ct);
        return activity;
    }

    public async Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var activity = await GetByIdAsync(id, ct);
        if (dto.PlantingSeasonId != activity.PlantingSeasonId)
            activity.PlantingSeasonId = (await access.GetSeasonAsync(dto.PlantingSeasonId, ct)).Id;
        Map(dto, activity);
        await db.SaveChangesAsync(ct);
        return activity;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        db.FarmActivities.Remove(await GetByIdAsync(id, ct));
        await db.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.FarmActivity, [id], ct);
    }

    private static void Map(CreateFarmActivityDto dto, FarmActivity a)
    {
        a.ActivityType = dto.ActivityType;
        a.PerformedAt = dto.PerformedAt;
        a.Material = dto.Material;
        a.Quantity = dto.Quantity;
        a.Unit = dto.Unit;
        a.Cost = dto.Cost;
        a.PerformedBy = dto.PerformedBy;
        a.Notes = dto.Notes;
    }
}
