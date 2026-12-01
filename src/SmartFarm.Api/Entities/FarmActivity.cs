using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

/// <summary>
/// Nhật ký canh tác (bón phân, phun thuốc, làm cỏ...) gắn với vụ mùa,
/// phục vụ truy xuất nguồn gốc và tính chi phí / lợi nhuận.
/// </summary>
public class FarmActivity
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int PlantingSeasonId { get; set; }

    public ActivityType ActivityType { get; set; }

    public DateTime PerformedAt { get; set; } = DateTime.UtcNow;

    [MaxLength(150)]
    public string? Material { get; set; } // Tên phân bón / thuốc

    [Column(TypeName = "decimal(12, 2)")]
    public decimal? Quantity { get; set; }

    [MaxLength(20)]
    public string? Unit { get; set; } // kg, lít, chai...

    [Column(TypeName = "decimal(18, 2)")]
    public decimal Cost { get; set; }

    [MaxLength(100)]
    public string? PerformedBy { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public PlantingSeason? PlantingSeason { get; set; }
}
