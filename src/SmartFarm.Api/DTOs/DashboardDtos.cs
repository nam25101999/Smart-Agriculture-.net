using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class DashboardOverviewDto
{
    public int FarmCount { get; set; }
    public int ZoneCount { get; set; }
    public decimal TotalAreaM2 { get; set; }
    public int DeviceCount { get; set; }
    public int OnlineDevices { get; set; }
    public int OfflineDevices { get; set; }
    public int ActiveActuators { get; set; }
    public int ActiveSeasons { get; set; }
    public AlertCountDto UnresolvedAlerts { get; set; } = new();
    public decimal HarvestKgThisMonth { get; set; }
    public decimal RevenueThisMonth { get; set; }
    public decimal CostThisMonth { get; set; }
    public bool CanViewFinance { get; set; } = true;
    public int IrrigationRunsToday { get; set; }
    public decimal WaterUsedLitersToday { get; set; }
    public List<Alert> RecentAlerts { get; set; } = [];
    public List<SeasonProgressDto> UpcomingHarvests { get; set; } = [];
}

public class SeasonProgressDto
{
    public int SeasonId { get; set; }
    public string SeasonCode { get; set; } = string.Empty;
    public string CropName { get; set; } = string.Empty;
    public string ZoneName { get; set; } = string.Empty;
    public DateTime? ExpectedHarvestDate { get; set; }
    public int? DaysToHarvest { get; set; }
    public decimal ProgressPercent { get; set; }
}

public class HarvestReportQuery
{
    public int? FarmId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class HarvestReportDto
{
    public decimal TotalQuantityKg { get; set; }
    public decimal TotalRevenue { get; set; }
    public List<HarvestByCropDto> ByCrop { get; set; } = [];
    public List<HarvestByMonthDto> ByMonth { get; set; } = [];
}

public class HarvestByCropDto
{
    public int CropId { get; set; }
    public string CropName { get; set; } = string.Empty;
    public decimal QuantityKg { get; set; }
    public decimal Revenue { get; set; }
    public int HarvestCount { get; set; }
}

public class HarvestByMonthDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal QuantityKg { get; set; }
    public decimal Revenue { get; set; }
}
