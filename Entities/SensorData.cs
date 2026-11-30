using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace DemoDotNet.Entities;

public class SensorData
{
    [Key]
    public int Id { get; set; }

    public int? IotDeviceId { get; set; }

    [Required(ErrorMessage = "Mã thiết bị không được để trống")]
    [MaxLength(50)]
    public string DeviceCode { get; set; } = string.Empty;

    // Nhiệt độ không khí (°C)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal Temperature { get; set; }

    // Độ ẩm không khí (%)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal Humidity { get; set; }

    // Độ ẩm của đất (%)
    [Column(TypeName = "decimal(5, 2)")]
    public decimal SoilMoisture { get; set; }

    // Độ pH đất (0.00 đến 14.00)
    [Column(TypeName = "decimal(4, 2)")]
    [Range(0.0, 14.0, ErrorMessage = "Độ pH phải từ 0 đến 14")]
    public decimal? SoilPh { get; set; }

    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    [JsonIgnore]
    public IotDevice? IotDevice { get; set; }
}
