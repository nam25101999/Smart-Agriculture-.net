using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace DemoDotNet.Entities;

public class Actuator
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int IotDeviceId { get; set; }

    [Required(ErrorMessage = "Tên thiết bị chấp hành không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ActuatorType ActuatorType { get; set; } = ActuatorType.WaterPump;

    public int ChannelPin { get; set; } // Kênh Relay hoặc chân GPIO điều khiển

    public bool IsActive { get; set; } // Trạng thái Bật/Tắt

    public DateTime? LastTriggeredAt { get; set; }

    [MaxLength(255)]
    public string? Description { get; set; }

    // Navigation property
    [JsonIgnore]
    public IotDevice? IotDevice { get; set; }
}
