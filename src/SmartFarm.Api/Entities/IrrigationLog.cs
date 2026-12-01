using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

/// <summary>Nhật ký mỗi lần tưới (theo lịch, chạy tay hoặc do luật tự động)</summary>
public class IrrigationLog
{
    [Key]
    public int Id { get; set; }

    public int ZoneId { get; set; }

    public int? IrrigationScheduleId { get; set; }

    public CommandSource Source { get; set; }

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;

    public DateTime PlannedEndAt { get; set; }

    public int DurationMinutes { get; set; }

    [Column(TypeName = "decimal(10, 2)")]
    public decimal? WaterVolumeLiters { get; set; }

    /// <summary>Số thiết bị bơm/van được kích hoạt</summary>
    public int ActuatorCount { get; set; }

    [MaxLength(255)]
    public string? Notes { get; set; }

    [JsonIgnore]
    public Zone? Zone { get; set; }

    [JsonIgnore]
    public IrrigationSchedule? IrrigationSchedule { get; set; }
}
