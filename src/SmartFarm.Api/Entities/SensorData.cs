using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class SensorData
{
    [Key]
    public int Id { get; set; }

    public int? IotDeviceId { get; set; }

    /// <summary>Khu vực tại thời điểm đo (lưu kèm để truy vấn nhanh theo khu vực)</summary>
    public int? ZoneId { get; set; }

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
    public decimal? SoilPh { get; set; }

    // Cường độ ánh sáng (lux)
    [Column(TypeName = "decimal(10, 2)")]
    public decimal? LightLux { get; set; }

    // Nồng độ CO2 (ppm)
    [Column(TypeName = "decimal(8, 2)")]
    public decimal? Co2Ppm { get; set; }

    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public IotDevice? IotDevice { get; set; }

    public decimal? GetMetric(SensorMetric metric) => metric switch
    {
        SensorMetric.Temperature => Temperature,
        SensorMetric.Humidity => Humidity,
        SensorMetric.SoilMoisture => SoilMoisture,
        SensorMetric.SoilPh => SoilPh,
        SensorMetric.LightLux => LightLux,
        SensorMetric.Co2Ppm => Co2Ppm,
        _ => null
    };
}
