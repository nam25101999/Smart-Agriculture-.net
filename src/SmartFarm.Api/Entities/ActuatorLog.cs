using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

/// <summary>Nhật ký bật/tắt thiết bị chấp hành</summary>
public class ActuatorLog
{
    [Key]
    public int Id { get; set; }

    public int ActuatorId { get; set; }

    public bool TurnedOn { get; set; }

    public CommandSource Source { get; set; }

    [MaxLength(100)]
    public string? TriggeredBy { get; set; }

    [MaxLength(255)]
    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Actuator? Actuator { get; set; }
}
