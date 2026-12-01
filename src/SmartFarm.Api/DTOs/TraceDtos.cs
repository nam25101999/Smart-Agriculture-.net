using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

/// <summary>Thông tin truy xuất nguồn gốc công khai của một lô thu hoạch (không chứa giá, chi phí, thông tin cá nhân)</summary>
public class TraceDto
{
    public string Code { get; set; } = string.Empty;
    public string ProductName { get; set; } = string.Empty;
    public string? ProductCategory { get; set; }
    public string FarmName { get; set; } = string.Empty;
    public string FarmLocation { get; set; } = string.Empty;
    public string ZoneName { get; set; } = string.Empty;
    public ZoneType ZoneType { get; set; }
    public string SeasonCode { get; set; } = string.Empty;
    public DateTime SeasonStartDate { get; set; }
    public DateTime HarvestDate { get; set; }
    public decimal QuantityKg { get; set; }
    public string QualityGrade { get; set; } = string.Empty;
    public List<TraceActivityDto> Activities { get; set; } = [];
    public List<TraceImageDto> Images { get; set; } = [];
}

public class TraceActivityDto
{
    public DateTime PerformedAt { get; set; }
    public ActivityType ActivityType { get; set; }
    public string Label { get; set; } = string.Empty;
    public string? Material { get; set; }
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
}

public class TraceImageDto
{
    public string Url { get; set; } = string.Empty;
    public string? Caption { get; set; }
}

public class TraceLinkDto
{
    public int HarvestRecordId { get; set; }
    public string Code { get; set; } = string.Empty;

    /// <summary>Trang công khai người mua mở khi quét QR</summary>
    public string PublicUrl { get; set; } = string.Empty;

    /// <summary>Ảnh mã QR (PNG) để in tem</summary>
    public string QrImageUrl { get; set; } = string.Empty;
}
