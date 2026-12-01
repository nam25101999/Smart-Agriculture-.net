using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class ProductionReportQuery
{
    [Range(2000, 2100)]
    public int Year { get; set; } = DateTime.UtcNow.Year;

    /// <summary>Bỏ trống = báo cáo cả năm</summary>
    [Range(1, 12)]
    public int? Month { get; set; }

    /// <summary>Bỏ trống = tất cả nông trại trong phạm vi được xem</summary>
    public int? FarmId { get; set; }
}

/// <summary>Báo cáo sản xuất: sản lượng, doanh thu, chi phí, lợi nhuận trong kỳ</summary>
public class ProductionReportDto
{
    public string Title { get; set; } = string.Empty;
    public string PeriodLabel { get; set; } = string.Empty;
    public int Year { get; set; }
    public int? Month { get; set; }
    public int? FarmId { get; set; }
    public string? FarmName { get; set; }

    /// <summary>Ngày đầu kỳ (giờ địa phương)</summary>
    public DateOnly From { get; set; }

    /// <summary>Ngày cuối kỳ (giờ địa phương, tính cả ngày này)</summary>
    public DateOnly To { get; set; }

    public DateTime GeneratedAt { get; set; }
    public string? GeneratedBy { get; set; }

    public ReportTotalsDto Totals { get; set; } = new();
    public List<ReportMonthRowDto> ByMonth { get; set; } = [];
    public List<ReportCropRowDto> ByCrop { get; set; } = [];
    public List<ReportSeasonRowDto> BySeason { get; set; } = [];
    public List<ReportCostRowDto> CostByActivity { get; set; } = [];
}

public class ReportTotalsDto
{
    public int SeasonCount { get; set; }
    public int HarvestCount { get; set; }
    public int ActivityCount { get; set; }
    public decimal HarvestKg { get; set; }
    public decimal Revenue { get; set; }
    public decimal Cost { get; set; }
    public decimal Profit { get; set; }

    /// <summary>Tỷ suất lợi nhuận trên doanh thu (%)</summary>
    public decimal? ProfitMarginPercent { get; set; }
}

public class ReportMonthRowDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal HarvestKg { get; set; }
    public decimal Revenue { get; set; }
    public decimal Cost { get; set; }
    public decimal Profit { get; set; }
}

public class ReportCropRowDto
{
    public string CropName { get; set; } = string.Empty;
    public decimal HarvestKg { get; set; }
    public decimal Revenue { get; set; }
    public decimal Cost { get; set; }
    public decimal Profit { get; set; }
}

public class ReportSeasonRowDto
{
    public int SeasonId { get; set; }
    public string SeasonCode { get; set; } = string.Empty;
    public string CropName { get; set; } = string.Empty;
    public string ZoneName { get; set; } = string.Empty;
    public string FarmName { get; set; } = string.Empty;
    public SeasonStatus Status { get; set; }
    public decimal HarvestKg { get; set; }
    public decimal Revenue { get; set; }
    public decimal Cost { get; set; }
    public decimal Profit { get; set; }
}

public class ReportCostRowDto
{
    public ActivityType ActivityType { get; set; }
    public string Label { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal Cost { get; set; }
}
