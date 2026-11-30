using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace DemoDotNet.Entities;

public class Crop
{
    [Key]
    public int Id { get; set; }

    [Required(ErrorMessage = "Tên giống cây không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Category { get; set; } // Rau ăn lá, Rau ăn quả, Củ, Hoa,...

    // Nhiệt độ tối ưu (°C): kiểu decimal(5, 2)
    [Column(TypeName = "decimal(5, 2)")]
    [Range(-20.0, 60.0, ErrorMessage = "Nhiệt độ tối thiểu từ -20°C đến 60°C")]
    public decimal OptimalTempMin { get; set; }

    [Column(TypeName = "decimal(5, 2)")]
    [Range(-20.0, 60.0, ErrorMessage = "Nhiệt độ tối đa từ -20°C đến 60°C")]
    public decimal OptimalTempMax { get; set; }

    // Độ ẩm tối ưu (%): kiểu decimal(5, 2)
    [Column(TypeName = "decimal(5, 2)")]
    [Range(0.0, 100.0, ErrorMessage = "Độ ẩm phải từ 0% đến 100%")]
    public decimal OptimalHumidityMin { get; set; }

    [Column(TypeName = "decimal(5, 2)")]
    [Range(0.0, 100.0, ErrorMessage = "Độ ẩm phải từ 0% đến 100%")]
    public decimal OptimalHumidityMax { get; set; }

    [JsonIgnore]
    public ICollection<PlantingSeason> PlantingSeasons { get; set; } = new List<PlantingSeason>();
}
