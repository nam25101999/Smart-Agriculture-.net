using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class CreateCropDto : IValidatableObject
{
    [Required(ErrorMessage = "Tên giống cây không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Category { get; set; }

    [Range(-20.0, 60.0)]
    public decimal OptimalTempMin { get; set; }

    [Range(-20.0, 60.0)]
    public decimal OptimalTempMax { get; set; }

    [Range(0.0, 100.0)]
    public decimal OptimalHumidityMin { get; set; }

    [Range(0.0, 100.0)]
    public decimal OptimalHumidityMax { get; set; }

    [Range(0.0, 100.0)]
    public decimal? OptimalSoilMoistureMin { get; set; }

    [Range(0.0, 100.0)]
    public decimal? OptimalSoilMoistureMax { get; set; }

    [Range(0.0, 14.0)]
    public decimal? OptimalPhMin { get; set; }

    [Range(0.0, 14.0)]
    public decimal? OptimalPhMax { get; set; }

    [Range(1, 3650)]
    public int? GrowthDurationDays { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (OptimalTempMin > OptimalTempMax)
            yield return new ValidationResult("Nhiệt độ tối thiểu phải nhỏ hơn tối đa", [nameof(OptimalTempMin)]);
        if (OptimalHumidityMin > OptimalHumidityMax)
            yield return new ValidationResult("Độ ẩm tối thiểu phải nhỏ hơn tối đa", [nameof(OptimalHumidityMin)]);
        if (OptimalSoilMoistureMin > OptimalSoilMoistureMax)
            yield return new ValidationResult("Độ ẩm đất tối thiểu phải nhỏ hơn tối đa", [nameof(OptimalSoilMoistureMin)]);
        if (OptimalPhMin > OptimalPhMax)
            yield return new ValidationResult("pH tối thiểu phải nhỏ hơn tối đa", [nameof(OptimalPhMin)]);
    }
}

public class UpdateCropDto : CreateCropDto;

public class CreatePlantingSeasonDto : IValidatableObject
{
    [Required]
    public int ZoneId { get; set; }

    [Required]
    public int CropId { get; set; }

    /// <summary>Để trống để hệ thống tự sinh mã</summary>
    [MaxLength(50)]
    public string? SeasonCode { get; set; }

    public DateTime StartDate { get; set; } = DateTime.UtcNow;

    /// <summary>Để trống để tự tính theo số ngày sinh trưởng của cây</summary>
    public DateTime? ExpectedHarvestDate { get; set; }

    public SeasonStatus Status { get; set; } = SeasonStatus.Planned;

    [Range(0, 100000000)]
    public decimal EstimatedYieldKg { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ExpectedHarvestDate.HasValue && ExpectedHarvestDate < StartDate)
            yield return new ValidationResult("Ngày thu hoạch dự kiến phải sau ngày bắt đầu", [nameof(ExpectedHarvestDate)]);
        if (Status is SeasonStatus.Completed or SeasonStatus.Failed)
            yield return new ValidationResult("Không thể tạo vụ mùa ở trạng thái đã kết thúc", [nameof(Status)]);
    }
}

public class UpdatePlantingSeasonDto
{
    public DateTime StartDate { get; set; }
    public DateTime? ExpectedHarvestDate { get; set; }

    [Range(0, 100000000)]
    public decimal EstimatedYieldKg { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class UpdateSeasonStatusDto
{
    [Required]
    public SeasonStatus Status { get; set; }

    /// <summary>Ngày thu hoạch thực tế (khi chuyển sang Completed)</summary>
    public DateTime? ActualHarvestDate { get; set; }
}

public class SeasonQuery : PagedQuery
{
    public int? FarmId { get; set; }
    public int? ZoneId { get; set; }
    public int? CropId { get; set; }
    public SeasonStatus? Status { get; set; }
}

public class SeasonSummaryDto
{
    public int SeasonId { get; set; }
    public string SeasonCode { get; set; } = string.Empty;
    public string CropName { get; set; } = string.Empty;
    public string ZoneName { get; set; } = string.Empty;
    public SeasonStatus Status { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? ExpectedHarvestDate { get; set; }
    public int DaysSinceStart { get; set; }
    public int? DaysToHarvest { get; set; }
    public decimal EstimatedYieldKg { get; set; }
    public decimal ActualYieldKg { get; set; }
    public decimal YieldAchievementPercent { get; set; }
    public decimal YieldPerM2 { get; set; }
    public int HarvestCount { get; set; }
    public decimal Revenue { get; set; }
    public decimal TotalCost { get; set; }
    public decimal Profit { get; set; }
    public bool CanViewFinance { get; set; } = true;
    public bool CanEditFinance { get; set; } = true;
    public Dictionary<string, decimal> CostByActivity { get; set; } = [];
}

public class CreateFarmActivityDto
{
    [Required]
    public int PlantingSeasonId { get; set; }

    public ActivityType ActivityType { get; set; }

    public DateTime PerformedAt { get; set; } = DateTime.UtcNow;

    [MaxLength(150)]
    public string? Material { get; set; }

    [Range(0, 100000000)]
    public decimal? Quantity { get; set; }

    [MaxLength(20)]
    public string? Unit { get; set; }

    [Range(0, 1000000000)]
    public decimal Cost { get; set; }

    [MaxLength(100)]
    public string? PerformedBy { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class ActivityQuery : PagedQuery
{
    public int? PlantingSeasonId { get; set; }
    public ActivityType? ActivityType { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class CreateHarvestRecordDto
{
    [Required]
    public int PlantingSeasonId { get; set; }

    public DateTime HarvestDate { get; set; } = DateTime.UtcNow;

    [Range(0.01, 1000000)]
    public decimal QuantityKg { get; set; }

    [Required]
    [MaxLength(50)]
    public string QualityGrade { get; set; } = "Loại 1";

    [Range(0, 100000000)]
    public decimal? UnitPrice { get; set; }

    [MaxLength(100)]
    public string? HarvestedBy { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class UpdateHarvestRecordDto
{
    public DateTime HarvestDate { get; set; }

    [Range(0.01, 1000000)]
    public decimal QuantityKg { get; set; }

    [Required]
    [MaxLength(50)]
    public string QualityGrade { get; set; } = "Loại 1";

    [Range(0, 100000000)]
    public decimal? UnitPrice { get; set; }

    [MaxLength(100)]
    public string? HarvestedBy { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class HarvestQuery : PagedQuery
{
    public int? PlantingSeasonId { get; set; }
    public int? FarmId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}
