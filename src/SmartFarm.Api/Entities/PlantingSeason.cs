using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class PlantingSeason
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    [Required]
    public int CropId { get; set; }

    [Required]
    [MaxLength(50)]
    public string SeasonCode { get; set; } = string.Empty; // Mã vụ mùa (ví dụ: VU-2026-DAUTAY-01)

    public DateTime StartDate { get; set; }

    public DateTime? ExpectedHarvestDate { get; set; }

    public DateTime? ActualHarvestDate { get; set; }

    public SeasonStatus Status { get; set; } = SeasonStatus.Planned;

    // Sản lượng dự kiến (kg)
    [Column(TypeName = "decimal(18, 2)")]
    public decimal EstimatedYieldKg { get; set; }

    // Sản lượng thực tế đạt được (kg) = tổng các đợt thu hoạch
    [Column(TypeName = "decimal(18, 2)")]
    public decimal ActualYieldKg { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Zone? Zone { get; set; }

    [JsonIgnore]
    public Crop? Crop { get; set; }

    [JsonIgnore]
    public ICollection<HarvestRecord> HarvestRecords { get; set; } = new List<HarvestRecord>();

    [JsonIgnore]
    public ICollection<FarmActivity> Activities { get; set; } = new List<FarmActivity>();
}
