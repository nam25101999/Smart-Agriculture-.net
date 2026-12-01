using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

/// <summary>
/// Luật tự động hóa: NẾU [chỉ số] [toán tử] [ngưỡng] THÌ bật/tắt [thiết bị chấp hành].
/// Ví dụ: Độ ẩm đất nhỏ hơn 40% thì bật máy bơm 15 phút.
/// </summary>
public class AutomationRule
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public SensorMetric Metric { get; set; }

    public ComparisonOperator Operator { get; set; }

    [Column(TypeName = "decimal(10, 2)")]
    public decimal Threshold { get; set; }

    [Required]
    public int ActuatorId { get; set; }

    /// <summary>true = bật thiết bị, false = tắt thiết bị khi điều kiện thỏa mãn</summary>
    public bool TurnOn { get; set; } = true;

    /// <summary>Nếu bật: tự tắt sau N phút (null = giữ nguyên)</summary>
    public int? DurationMinutes { get; set; }

    /// <summary>Thời gian chờ tối thiểu giữa 2 lần kích hoạt</summary>
    public int CooldownMinutes { get; set; } = 30;

    public bool IsEnabled { get; set; } = true;

    public DateTime? LastTriggeredAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Zone? Zone { get; set; }

    [JsonIgnore]
    public Actuator? Actuator { get; set; }

    public bool IsSatisfiedBy(decimal value) => Operator switch
    {
        ComparisonOperator.GreaterThan => value > Threshold,
        ComparisonOperator.GreaterThanOrEqual => value >= Threshold,
        ComparisonOperator.LessThan => value < Threshold,
        ComparisonOperator.LessThanOrEqual => value <= Threshold,
        _ => false
    };
}
