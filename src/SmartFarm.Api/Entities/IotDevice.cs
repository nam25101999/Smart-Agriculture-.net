using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class IotDevice
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    [Required(ErrorMessage = "Mã thiết bị không được để trống")]
    [MaxLength(50)]
    public string DeviceCode { get; set; } = string.Empty; // Mã Serial / MAC address

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public DeviceType DeviceType { get; set; } = DeviceType.SensorStation;

    public DeviceStatus Status { get; set; } = DeviceStatus.Offline;

    [MaxLength(50)]
    public string? IpAddress { get; set; }

    [MaxLength(50)]
    public string? FirmwareVersion { get; set; }

    public DateTime? LastPingAt { get; set; }

    /// <summary>SHA-256 của khóa API thiết bị (khóa gốc chỉ trả về 1 lần khi tạo/cấp lại)</summary>
    [JsonIgnore]
    [MaxLength(128)]
    public string? ApiKeyHash { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Zone? Zone { get; set; }

    [JsonIgnore]
    public ICollection<SensorData> SensorDataList { get; set; } = new List<SensorData>();

    [JsonIgnore]
    public ICollection<Actuator> Actuators { get; set; } = new List<Actuator>();

    [JsonIgnore]
    public ICollection<Alert> Alerts { get; set; } = new List<Alert>();
}
