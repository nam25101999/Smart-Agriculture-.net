using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class Alert
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    public int? IotDeviceId { get; set; }

    public AlertType AlertType { get; set; } = AlertType.Manual;

    [Required]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string Message { get; set; } = string.Empty;

    public AlertSeverity Severity { get; set; } = AlertSeverity.Warning;

    public bool IsResolved { get; set; }

    public DateTime? ResolvedAt { get; set; }

    [MaxLength(100)]
    public string? ResolvedBy { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Zone? Zone { get; set; }

    [JsonIgnore]
    public IotDevice? IotDevice { get; set; }
}
