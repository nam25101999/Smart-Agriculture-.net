using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DemoDotNet.Services;

public interface IReportService
{
    Task<ProductionReportDto> GetProductionReportAsync(ProductionReportQuery query, CancellationToken ct = default);
}

public class ReportService(
    AppDbContext db,
    IAccessService access,
    ICurrentUser currentUser,
    IOptions<SmartFarmOptions> options) : IReportService
{
    public async Task<ProductionReportDto> GetProductionReportAsync(ProductionReportQuery q, CancellationToken ct = default)
    {
        string? farmName = null;
        if (q.FarmId.HasValue) farmName = (await access.GetFarmAsync(q.FarmId.Value, ct)).Name;

        // Kỳ báo cáo theo giờ địa phương của nông trại => đổi sang UTC để truy vấn
        var tz = options.Value.GetTimeZone();
        var fromLocal = new DateTime(q.Year, q.Month ?? 1, 1);
        var toLocal = q.Month.HasValue ? fromLocal.AddMonths(1) : fromLocal.AddYears(1);
        var fromUtc = TimeZoneInfo.ConvertTimeToUtc(fromLocal, tz);
        var toUtc = TimeZoneInfo.ConvertTimeToUtc(toLocal, tz);

        var seasons = access.Seasons();
        if (q.FarmId.HasValue) seasons = seasons.Where(s => s.Zone!.FarmId == q.FarmId);
        var seasonIds = seasons.Select(s => s.Id);

        var harvests = await db.HarvestRecords.AsNoTracking()
            .Where(h => seasonIds.Contains(h.PlantingSeasonId) && h.HarvestDate >= fromUtc && h.HarvestDate < toUtc)
            .Select(h => new { h.PlantingSeasonId, h.HarvestDate, h.QuantityKg, Revenue = h.QuantityKg * (h.UnitPrice ?? 0) })
            .ToListAsync(ct);

        var activities = await db.FarmActivities.AsNoTracking()
            .Where(a => seasonIds.Contains(a.PlantingSeasonId) && a.PerformedAt >= fromUtc && a.PerformedAt < toUtc)
            .Select(a => new { a.PlantingSeasonId, a.PerformedAt, a.ActivityType, a.Cost })
            .ToListAsync(ct);

        var involved = harvests.Select(h => h.PlantingSeasonId).Concat(activities.Select(a => a.PlantingSeasonId)).Distinct().ToList();
        var seasonInfo = await db.PlantingSeasons.AsNoTracking()
            .Where(s => involved.Contains(s.Id))
            .Select(s => new
            {
                s.Id, s.SeasonCode, s.Status,
                CropName = s.Crop!.Name, ZoneName = s.Zone!.Name, FarmName = s.Zone.Farm!.Name
            })
            .ToDictionaryAsync(s => s.Id, ct);

        (int Y, int M) MonthOf(DateTime utc)
        {
            var local = TimeZoneInfo.ConvertTimeFromUtc(utc, tz);
            return (local.Year, local.Month);
        }

        var report = new ProductionReportDto
        {
            Title = "Báo cáo sản xuất" + (farmName is null ? "" : $" – {farmName}"),
            PeriodLabel = q.Month.HasValue ? $"Tháng {q.Month:00}/{q.Year}" : $"Năm {q.Year}",
            Year = q.Year,
            Month = q.Month,
            FarmId = q.FarmId,
            FarmName = farmName,
            From = DateOnly.FromDateTime(fromLocal),
            To = DateOnly.FromDateTime(toLocal.AddDays(-1)),
            GeneratedAt = DateTime.UtcNow,
            GeneratedBy = currentUser.Name
        };

        // Tổng
        var revenue = harvests.Sum(h => h.Revenue);
        var cost = activities.Sum(a => a.Cost);
        report.Totals = new ReportTotalsDto
        {
            SeasonCount = involved.Count,
            HarvestCount = harvests.Count,
            ActivityCount = activities.Count,
            HarvestKg = harvests.Sum(h => h.QuantityKg),
            Revenue = revenue,
            Cost = cost,
            Profit = revenue - cost,
            ProfitMarginPercent = revenue > 0 ? Math.Round((revenue - cost) / revenue * 100, 1) : null
        };

        // Theo tháng (đủ các tháng trong kỳ, kể cả tháng không có số liệu)
        List<(int Y, int M)> months = q.Month.HasValue
            ? [(q.Year, q.Month.Value)]
            : Enumerable.Range(1, 12).Select(m => (q.Year, m)).ToList();
        foreach (var (y, m) in months)
        {
            var hs = harvests.Where(h => MonthOf(h.HarvestDate) == (y, m)).ToList();
            var cs = activities.Where(a => MonthOf(a.PerformedAt) == (y, m)).Sum(a => a.Cost);
            var rev = hs.Sum(h => h.Revenue);
            report.ByMonth.Add(new ReportMonthRowDto
            {
                Year = y, Month = m, HarvestKg = hs.Sum(h => h.QuantityKg), Revenue = rev, Cost = cs, Profit = rev - cs
            });
        }

        // Theo vụ mùa
        foreach (var id in involved)
        {
            var info = seasonInfo[id];
            var rev = harvests.Where(h => h.PlantingSeasonId == id).Sum(h => h.Revenue);
            var cs = activities.Where(a => a.PlantingSeasonId == id).Sum(a => a.Cost);
            report.BySeason.Add(new ReportSeasonRowDto
            {
                SeasonId = id, SeasonCode = info.SeasonCode, CropName = info.CropName, ZoneName = info.ZoneName,
                FarmName = info.FarmName, Status = info.Status,
                HarvestKg = harvests.Where(h => h.PlantingSeasonId == id).Sum(h => h.QuantityKg),
                Revenue = rev, Cost = cs, Profit = rev - cs
            });
        }
        report.BySeason = report.BySeason.OrderByDescending(s => s.Profit).ThenBy(s => s.SeasonCode).ToList();

        // Theo cây trồng
        report.ByCrop = report.BySeason.GroupBy(s => s.CropName)
            .Select(g => new ReportCropRowDto
            {
                CropName = g.Key, HarvestKg = g.Sum(x => x.HarvestKg), Revenue = g.Sum(x => x.Revenue),
                Cost = g.Sum(x => x.Cost), Profit = g.Sum(x => x.Profit)
            })
            .OrderByDescending(c => c.Profit).ToList();

        // Chi phí theo loại công việc
        report.CostByActivity = activities.GroupBy(a => a.ActivityType)
            .Select(g => new ReportCostRowDto
            {
                ActivityType = g.Key, Label = ActivityLabels.Of(g.Key), Count = g.Count(), Cost = g.Sum(a => a.Cost)
            })
            .OrderByDescending(c => c.Cost).ToList();

        return report;
    }
}

/// <summary>Tên tiếng Việt cho loại công việc canh tác</summary>
public static class ActivityLabels
{
    public static string Of(ActivityType type) => type switch
    {
        ActivityType.Fertilizing => "Bón phân",
        ActivityType.PestControl => "Phun thuốc BVTV",
        ActivityType.Pruning => "Tỉa cành",
        ActivityType.Weeding => "Làm cỏ",
        ActivityType.Seeding => "Gieo hạt / trồng cây con",
        ActivityType.SoilPreparation => "Làm đất",
        ActivityType.Inspection => "Kiểm tra đồng ruộng",
        _ => "Khác"
    };

    public static string Of(SeasonStatus status) => status switch
    {
        SeasonStatus.Planned => "Kế hoạch",
        SeasonStatus.Growing => "Đang sinh trưởng",
        SeasonStatus.Harvesting => "Đang thu hoạch",
        SeasonStatus.Completed => "Hoàn thành",
        SeasonStatus.Failed => "Thất bại",
        _ => status.ToString()
    };
}
