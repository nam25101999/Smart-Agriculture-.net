using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IPlantingSeasonService
{
    Task<PagedResult<PlantingSeason>> GetPagedAsync(SeasonQuery query, CancellationToken ct = default);
    Task<PlantingSeason> GetByIdAsync(int id, CancellationToken ct = default);
    Task<PlantingSeason> CreateAsync(CreatePlantingSeasonDto dto, CancellationToken ct = default);
    Task<PlantingSeason> UpdateAsync(int id, UpdatePlantingSeasonDto dto, CancellationToken ct = default);
    Task<PlantingSeason> ChangeStatusAsync(int id, UpdateSeasonStatusDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<SeasonSummaryDto> GetSummaryAsync(int id, CancellationToken ct = default);
}

public class PlantingSeasonService(IUnitOfWork uow, IAccessService access, ICurrentUser currentUser, IFileService files) : IPlantingSeasonService
{
    /// <summary>Máy trạng thái vụ mùa</summary>
    private static readonly Dictionary<SeasonStatus, SeasonStatus[]> Transitions = new()
    {
        [SeasonStatus.Planned] = [SeasonStatus.Growing, SeasonStatus.Failed],
        [SeasonStatus.Growing] = [SeasonStatus.Harvesting, SeasonStatus.Completed, SeasonStatus.Failed],
        [SeasonStatus.Harvesting] = [SeasonStatus.Completed, SeasonStatus.Failed],
        [SeasonStatus.Completed] = [],
        [SeasonStatus.Failed] = []
    };

    public static bool CanTransition(SeasonStatus from, SeasonStatus to) => Transitions[from].Contains(to);

    public async Task<PagedResult<PlantingSeason>> GetPagedAsync(SeasonQuery q, CancellationToken ct = default)
    {
        var query = access.Seasons().AsNoTracking();
        if (q.FarmId.HasValue) query = query.Where(s => s.Zone!.FarmId == q.FarmId);
        if (q.ZoneId.HasValue) query = query.Where(s => s.ZoneId == q.ZoneId);
        if (q.CropId.HasValue) query = query.Where(s => s.CropId == q.CropId);
        if (q.Status.HasValue) query = query.Where(s => s.Status == q.Status);
        return await query.OrderByDescending(s => s.StartDate).ThenByDescending(s => s.Id).ToPagedAsync(q, ct);
    }

    public Task<PlantingSeason> GetByIdAsync(int id, CancellationToken ct = default) => access.GetSeasonAsync(id, ct);

    public async Task<PlantingSeason> CreateAsync(CreatePlantingSeasonDto dto, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(dto.ZoneId, ct);
        await access.EnsureCanManageFarmAsync(zone.FarmId, ct);
        var crop = await uow.Crops.Query().FirstOrDefaultAsync(c => c.Id == dto.CropId, ct)
                   ?? throw new BadRequestException($"Cây trồng #{dto.CropId} không tồn tại");

        if (dto.Status == SeasonStatus.Growing || dto.Status == SeasonStatus.Harvesting)
            await EnsureNoOtherActiveSeasonAsync(zone.Id, null, ct);

        var code = string.IsNullOrWhiteSpace(dto.SeasonCode)
            ? await GenerateCodeAsync(zone.Id, dto.StartDate, ct)
            : dto.SeasonCode.Trim().ToUpperInvariant();
        if (await uow.PlantingSeasons.AnyAsync(s => s.SeasonCode == code, ct))
            throw new ConflictException($"Mã vụ mùa {code} đã tồn tại");

        var season = new PlantingSeason
        {
            ZoneId = zone.Id,
            CropId = crop.Id,
            SeasonCode = code,
            StartDate = dto.StartDate,
            ExpectedHarvestDate = dto.ExpectedHarvestDate
                ?? (crop.GrowthDurationDays.HasValue ? dto.StartDate.AddDays(crop.GrowthDurationDays.Value) : null),
            Status = dto.Status,
            EstimatedYieldKg = dto.EstimatedYieldKg,
            Notes = dto.Notes,
            CreatedAt = DateTime.UtcNow
        };
        uow.PlantingSeasons.Add(season);
        await uow.SaveChangesAsync(ct);
        return season;
    }

    public async Task<PlantingSeason> UpdateAsync(int id, UpdatePlantingSeasonDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        if (dto.ExpectedHarvestDate.HasValue && dto.ExpectedHarvestDate < dto.StartDate)
            throw new BadRequestException("Ngày thu hoạch dự kiến phải sau ngày bắt đầu");

        season.StartDate = dto.StartDate;
        season.ExpectedHarvestDate = dto.ExpectedHarvestDate;
        season.EstimatedYieldKg = dto.EstimatedYieldKg;
        season.Notes = dto.Notes;
        await uow.SaveChangesAsync(ct);
        return season;
    }

    public async Task<PlantingSeason> ChangeStatusAsync(int id, UpdateSeasonStatusDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        if (season.Status == dto.Status) return season;

        if (!CanTransition(season.Status, dto.Status))
            throw new BadRequestException($"Không thể chuyển vụ mùa từ {season.Status} sang {dto.Status}");

        if (dto.Status is SeasonStatus.Growing or SeasonStatus.Harvesting)
            await EnsureNoOtherActiveSeasonAsync(season.ZoneId, season.Id, ct);

        season.Status = dto.Status;
        if (dto.Status == SeasonStatus.Completed)
        {
            season.ActualHarvestDate = dto.ActualHarvestDate
                ?? await uow.HarvestRecords.Query().Where(h => h.PlantingSeasonId == id).MaxAsync(h => (DateTime?)h.HarvestDate, ct)
                ?? DateTime.UtcNow;
        }
        await uow.SaveChangesAsync(ct);
        return season;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        var activityIds = await uow.FarmActivities.Query().Where(a => a.PlantingSeasonId == id).Select(a => a.Id).ToListAsync(ct);
        var harvestIds = await uow.HarvestRecords.Query().Where(h => h.PlantingSeasonId == id).Select(h => h.Id).ToListAsync(ct);
        uow.PlantingSeasons.Remove(season); // thu hoạch + nhật ký canh tác cascade theo
        await uow.SaveChangesAsync(ct);

        await files.PurgeOwnersAsync(FileOwnerType.PlantingSeason, [id], ct);
        await files.PurgeOwnersAsync(FileOwnerType.FarmActivity, activityIds, ct);
        await files.PurgeOwnersAsync(FileOwnerType.HarvestRecord, harvestIds, ct);
    }

    public async Task<SeasonSummaryDto> GetSummaryAsync(int id, CancellationToken ct = default)
    {
        await access.GetSeasonAsync(id, ct);
        var s = await uow.PlantingSeasons.QueryNoTracking()
            .Include(x => x.Crop).Include(x => x.Zone)
            .Include(x => x.HarvestRecords).Include(x => x.Activities)
            .AsSplitQuery()
            .FirstAsync(x => x.Id == id, ct);

        var now = DateTime.UtcNow;
        var canViewFinance = await access.CanViewFinanceAsync(s.Zone!.FarmId, ct);
        var canEditFinance = canViewFinance &&
            (currentUser.CanAccessAllFarms || s.Status is not (SeasonStatus.Completed or SeasonStatus.Failed));
        var revenue = canViewFinance ? s.HarvestRecords.Sum(h => h.QuantityKg * (h.UnitPrice ?? 0)) : 0m;
        var cost = canViewFinance ? s.Activities.Sum(a => a.Cost) : 0m;
        var area = s.Zone?.AreaM2 ?? 0;

        return new SeasonSummaryDto
        {
            SeasonId = s.Id,
            SeasonCode = s.SeasonCode,
            CropName = s.Crop?.Name ?? "",
            ZoneName = s.Zone?.Name ?? "",
            Status = s.Status,
            StartDate = s.StartDate,
            ExpectedHarvestDate = s.ExpectedHarvestDate,
            DaysSinceStart = Math.Max(0, (int)(now - s.StartDate).TotalDays),
            DaysToHarvest = s.ExpectedHarvestDate.HasValue && s.Status < SeasonStatus.Completed
                ? (int)Math.Ceiling((s.ExpectedHarvestDate.Value - now).TotalDays) : null,
            EstimatedYieldKg = s.EstimatedYieldKg,
            ActualYieldKg = s.ActualYieldKg,
            YieldAchievementPercent = s.EstimatedYieldKg > 0 ? Math.Round(s.ActualYieldKg / s.EstimatedYieldKg * 100, 2) : 0,
            YieldPerM2 = area > 0 ? Math.Round(s.ActualYieldKg / area, 3) : 0,
            HarvestCount = s.HarvestRecords.Count,
            Revenue = revenue,
            TotalCost = cost,
            Profit = revenue - cost,
            CanViewFinance = canViewFinance,
            CanEditFinance = canEditFinance,
            CostByActivity = canViewFinance
                ? s.Activities.GroupBy(a => a.ActivityType.ToString()).ToDictionary(g => g.Key, g => g.Sum(a => a.Cost))
                : []
        };
    }

    private async Task EnsureNoOtherActiveSeasonAsync(int zoneId, int? excludeId, CancellationToken ct)
    {
        var other = await uow.PlantingSeasons.Query().Where(s => s.ZoneId == zoneId && s.Id != excludeId &&
                (s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting))
            .Select(s => s.SeasonCode).FirstOrDefaultAsync(ct);
        if (other != null)
            throw new ConflictException($"Khu vực đang có vụ mùa {other} hoạt động. Hãy kết thúc vụ đó trước.");
    }

    private async Task<string> GenerateCodeAsync(int zoneId, DateTime start, CancellationToken ct)
    {
        var prefix = $"VU-{start:yyyy}-Z{zoneId}-";
        var n = await uow.PlantingSeasons.CountAsync(s => s.SeasonCode.StartsWith(prefix), ct) + 1;
        string code;
        do { code = $"{prefix}{n++:00}"; }
        while (await uow.PlantingSeasons.AnyAsync(s => s.SeasonCode == code, ct));
        return code;
    }
}
