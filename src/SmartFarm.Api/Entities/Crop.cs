using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class Crop
{
    [Key]
    public int Id { get; set; }

    [Required(ErrorMessage = "Tên giống cây không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Category { get; set; } // Rau ăn lá, Rau ăn quả, Củ, Hoa,...

    // Nhiệt độ tối ưu (°C)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal OptimalTempMin { get; set; }

    [Column(TypeName = "decimal(5, 2)")]
    public decimal OptimalTempMax { get; set; }

    // Độ ẩm không khí tối ưu (%)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal OptimalHumidityMin { get; set; }

    [Column(TypeName = "decimal(5, 2)")]
    public decimal OptimalHumidityMax { get; set; }

    // Độ ẩm đất tối ưu (%)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal? OptimalSoilMoistureMin { get; set; }

    [Column(TypeName = "decimal(5, 2)")]
    public decimal? OptimalSoilMoistureMax { get; set; }

    // pH đất tối ưu
    [Column(TypeName = "decimal(4, 2)")]
    public decimal? OptimalPhMin { get; set; }

    [Column(TypeName = "decimal(4, 2)")]
    public decimal? OptimalPhMax { get; set; }

    /// <summary>Số ngày sinh trưởng từ gieo trồng tới thu hoạch</summary>
    public int? GrowthDurationDays { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    [JsonIgnore]
    public ICollection<PlantingSeason> PlantingSeasons { get; set; } = new List<PlantingSeason>();
}
