using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IDashboardService
{
    Task<DashboardOverviewDto> GetOverviewAsync(int? farmId, CancellationToken ct = default);
    Task<HarvestReportDto> GetHarvestReportAsync(HarvestReportQuery query, CancellationToken ct = default);
}

public class DashboardService(
    IUnitOfWork uow,
    IAccessService access,
    ICurrentUser currentUser,
    IAlertService alertService,
    IOptions<SmartFarmOptions> options) : IDashboardService
{
    public async Task<DashboardOverviewDto> GetOverviewAsync(int? farmId, CancellationToken ct = default)
    {
        if (farmId.HasValue) await access.GetFarmAsync(farmId.Value, ct);

        var farms = access.Farms();
        if (farmId.HasValue) farms = farms.Where(f => f.Id == farmId);
        var farmIds = farms.Select(f => f.Id);
        var zones = uow.Zones.Query().Where(z => farmIds.Contains(z.FarmId));
        var zoneIds = zones.Select(z => z.Id);
        var devices = uow.IotDevices.Query().Where(d => zoneIds.Contains(d.ZoneId));
        var seasons = uow.PlantingSeasons.Query().Where(s => zoneIds.Contains(s.ZoneId));
        var seasonIds = seasons.Select(s => s.Id);

        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);

        // "Hôm nay" theo giờ địa phương của nông trại
        var tz = options.Value.GetTimeZone();
        var localToday = TimeZoneInfo.ConvertTimeFromUtc(now, tz).Date;
        var todayStartUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(localToday, DateTimeKind.Unspecified), tz);

        var harvestMonth = uow.HarvestRecords.Query().Where(h => seasonIds.Contains(h.PlantingSeasonId) && h.HarvestDate >= monthStart);
        var financeSeasons = access.FinanceSeasons();
        if (farmId.HasValue) financeSeasons = financeSeasons.Where(s => s.Zone!.FarmId == farmId);
        var financeSeasonIds = financeSeasons.Select(s => s.Id);
        var canViewFinance = currentUser.CanAccessAllFarms ||
                             (farmId.HasValue
                                 ? await access.CanViewFinanceAsync(farmId.Value, ct)
                                 : await access.FinanceFarms().AnyAsync(ct));
        var irrigationToday = uow.IrrigationLogs.Query().Where(l => zoneIds.Contains(l.ZoneId) && l.StartedAt >= todayStartUtc && l.ActuatorCount > 0);

        var activeSeasons = await seasons.AsNoTracking()
            .Include(s => s.Crop).Include(s => s.Zone)
            .Where(s => s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting)
            .OrderBy(s => s.ExpectedHarvestDate)
            .ToListAsync(ct);

        return new DashboardOverviewDto
        {
            FarmCount = await farms.CountAsync(ct),
            ZoneCount = await zones.CountAsync(ct),
            TotalAreaM2 = await farms.SumAsync(f => (decimal?)f.AreaM2, ct) ?? 0,
            DeviceCount = await devices.CountAsync(ct),
            OnlineDevices = await devices.CountAsync(d => d.Status == DeviceStatus.Online, ct),
            OfflineDevices = await devices.CountAsync(d => d.Status == DeviceStatus.Offline || d.Status == DeviceStatus.Error, ct),
            ActiveActuators = await uow.Actuators.CountAsync(a => a.IsActive && zoneIds.Contains(a.IotDevice!.ZoneId), ct),
            ActiveSeasons = activeSeasons.Count,
            UnresolvedAlerts = await alertService.CountUnresolvedAsync(farmId, ct),
            HarvestKgThisMonth = await harvestMonth.SumAsync(h => (decimal?)h.QuantityKg, ct) ?? 0,
            RevenueThisMonth = canViewFinance
                ? await uow.HarvestRecords.Query().Where(h => financeSeasonIds.Contains(h.PlantingSeasonId) && h.HarvestDate >= monthStart)
                    .SumAsync(h => (decimal?)(h.QuantityKg * (h.UnitPrice ?? 0)), ct) ?? 0
                : 0,
            CostThisMonth = canViewFinance
                ? await uow.FarmActivities.Query()
                    .Where(a => financeSeasonIds.Contains(a.PlantingSeasonId) && a.PerformedAt >= monthStart)
                    .SumAsync(a => (decimal?)a.Cost, ct) ?? 0
                : 0,
            CanViewFinance = canViewFinance,
            IrrigationRunsToday = await irrigationToday.CountAsync(ct),
            WaterUsedLitersToday = await irrigationToday.SumAsync(l => l.WaterVolumeLiters, ct) ?? 0,
            RecentAlerts = await uow.Alerts.QueryNoTracking()
                .Where(a => zoneIds.Contains(a.ZoneId) && !a.IsResolved)
                .OrderByDescending(a => a.Severity).ThenByDescending(a => a.CreatedAt)
                .Take(10).ToListAsync(ct),
            UpcomingHarvests = activeSeasons.Select(s => ToProgress(s, now)).ToList()
        };
    }

    public async Task<HarvestReportDto> GetHarvestReportAsync(HarvestReportQuery q, CancellationToken ct = default)
    {
        var seasons = access.Seasons();
        if (q.FarmId.HasValue) seasons = seasons.Where(s => s.Zone!.FarmId == q.FarmId);
        var seasonIds = seasons.Select(s => s.Id);
        var financeIds = (await access.FinanceSeasons()
            .Where(s => !q.FarmId.HasValue || s.Zone!.FarmId == q.FarmId)
            .Select(s => s.Id)
            .ToListAsync(ct)).ToHashSet();

        var query = uow.HarvestRecords.Query().Where(h => seasonIds.Contains(h.PlantingSeasonId));
        if (q.From.HasValue) query = query.Where(h => h.HarvestDate >= q.From);
        if (q.To.HasValue) query = query.Where(h => h.HarvestDate <= q.To);

        var rows = await query.Select(h => new
        {
            h.PlantingSeasonId,
            h.QuantityKg,
            Revenue = h.QuantityKg * (h.UnitPrice ?? 0),
            h.HarvestDate,
            h.PlantingSeason!.CropId,
            CropName = h.PlantingSeason.Crop!.Name
        }).ToListAsync(ct);

        decimal SafeRev(int sId, decimal rev) => financeIds.Contains(sId) ? rev : 0;

        return new HarvestReportDto
        {
            TotalQuantityKg = rows.Sum(r => r.QuantityKg),
            TotalRevenue = rows.Sum(r => SafeRev(r.PlantingSeasonId, r.Revenue)),
            ByCrop = rows.GroupBy(r => new { r.CropId, r.CropName })
                .Select(g => new HarvestByCropDto
                {
                    CropId = g.Key.CropId,
                    CropName = g.Key.CropName,
                    QuantityKg = g.Sum(r => r.QuantityKg),
                    Revenue = g.Sum(r => SafeRev(r.PlantingSeasonId, r.Revenue)),
                    HarvestCount = g.Count()
                }).OrderByDescending(x => x.Revenue).ToList(),
            ByMonth = rows.GroupBy(r => new { r.HarvestDate.Year, r.HarvestDate.Month })
                .Select(g => new HarvestByMonthDto
                {
                    Year = g.Key.Year,
                    Month = g.Key.Month,
                    QuantityKg = g.Sum(r => r.QuantityKg),
                    Revenue = g.Sum(r => SafeRev(r.PlantingSeasonId, r.Revenue))
                }).OrderBy(x => x.Year).ThenBy(x => x.Month).ToList()
        };
    }

    private static SeasonProgressDto ToProgress(PlantingSeason s, DateTime now)
    {
        decimal progress = 0;
        if (s.ExpectedHarvestDate.HasValue && s.ExpectedHarvestDate > s.StartDate)
        {
            var total = (s.ExpectedHarvestDate.Value - s.StartDate).TotalDays;
            var elapsed = (now - s.StartDate).TotalDays;
            progress = (decimal)Math.Clamp(elapsed / total * 100, 0, 100);
        }
        return new SeasonProgressDto
        {
            SeasonId = s.Id,
            SeasonCode = s.SeasonCode,
            CropName = s.Crop?.Name ?? "",
            ZoneName = s.Zone?.Name ?? "",
            ExpectedHarvestDate = s.ExpectedHarvestDate,
            DaysToHarvest = s.ExpectedHarvestDate.HasValue ? (int)Math.Ceiling((s.ExpectedHarvestDate.Value - now).TotalDays) : null,
            ProgressPercent = Math.Round(progress, 1)
        };
    }
}
