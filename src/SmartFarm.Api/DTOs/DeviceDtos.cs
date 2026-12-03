using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class CreateIotDeviceDto
{
    [Required]
    public int ZoneId { get; set; }

    [Required]
    [MaxLength(50)]
    [RegularExpression("^[A-Za-z0-9_.:-]+$", ErrorMessage = "Mã thiết bị chỉ gồm chữ, số và các ký tự _ . : -")]
    public string DeviceCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public DeviceType DeviceType { get; set; } = DeviceType.SensorStation;

    [MaxLength(50)]
    public string? IpAddress { get; set; }

    [MaxLength(50)]
    public string? FirmwareVersion { get; set; }
}

public class UpdateIotDeviceDto
{
    [Required]
    public int ZoneId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public DeviceType DeviceType { get; set; }

    /// <summary>Cho phép đặt Maintenance thủ công; Online/Offline do heartbeat quyết định</summary>
    public DeviceStatus? Status { get; set; }

    [MaxLength(50)]
    public string? IpAddress { get; set; }

    [MaxLength(50)]
    public string? FirmwareVersion { get; set; }
}

public class DeviceQuery : PagedQuery
{
    public int? FarmId { get; set; }
    public int? ZoneId { get; set; }
    public DeviceType? DeviceType { get; set; }
    public DeviceStatus? Status { get; set; }
}

/// <summary>Trả về khi tạo thiết bị / cấp lại khóa: ApiKey chỉ hiển thị DUY NHẤT 1 lần</summary>
public class DeviceCredentialsDto
{
    public IotDevice Device { get; set; } = null!;
    public string ApiKey { get; set; } = string.Empty;
}

public class CreateSensorDataDto
{
    [Required(ErrorMessage = "Mã thiết bị không được để trống")]
    [MaxLength(50)]
    public string DeviceCode { get; set; } = string.Empty;

    [Range(-50.0, 100.0)]
    public decimal Temperature { get; set; }

    [Range(0.0, 100.0)]
    public decimal Humidity { get; set; }

    [Range(0.0, 100.0)]
    public decimal SoilMoisture { get; set; }

    [Range(0.0, 14.0, ErrorMessage = "Độ pH phải từ 0 đến 14")]
    public decimal? SoilPh { get; set; }

    [Range(0.0, 200000.0)]
    public decimal? LightLux { get; set; }

    [Range(0.0, 50000.0)]
    public decimal? Co2Ppm { get; set; }

    /// <summary>Thời điểm đo (UTC). Bỏ trống = thời điểm server nhận.</summary>
    public DateTime? RecordedAt { get; set; }
}

/// <summary>Gói dữ liệu thiết bị gửi lên qua cổng IoT (mã thiết bị nằm trong header)</summary>
public class TelemetryDto
{
    [Range(-50.0, 100.0)]
    public decimal Temperature { get; set; }

    [Range(0.0, 100.0)]
    public decimal Humidity { get; set; }

    [Range(0.0, 100.0)]
    public decimal SoilMoisture { get; set; }

    [Range(0.0, 14.0)]
    public decimal? SoilPh { get; set; }

    [Range(0.0, 200000.0)]
    public decimal? LightLux { get; set; }

    [Range(0.0, 50000.0)]
    public decimal? Co2Ppm { get; set; }

    public DateTime? RecordedAt { get; set; }
}

public class HeartbeatDto
{
    [MaxLength(50)]
    public string? FirmwareVersion { get; set; }

    [MaxLength(50)]
    public string? IpAddress { get; set; }
}

public class SensorDataQuery : PagedQuery
{
    public int? FarmId { get; set; }
    public int? ZoneId { get; set; }
    public int? DeviceId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

/// <summary>
/// Phân trang theo con trỏ cho dữ liệu cảm biến (bảng lớn): không đếm tổng, tốc độ như nhau ở mọi trang.
/// Lần đầu bỏ trống cursor; các lần sau gửi lại nextCursor của kết quả trước.
/// </summary>
public class SensorDataCursorQuery
{
    public int? FarmId { get; set; }
    public int? ZoneId { get; set; }
    public int? DeviceId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }

    [MaxLength(100)]
    public string? Cursor { get; set; }

    [Range(1, 1000, ErrorMessage = "limit phải từ 1 đến 1000")]
    public int Limit { get; set; } = 200;
}

public enum AggregateInterval
{
    Hour = 1,
    Day = 2
}

public class SensorStatsQuery
{
    public int? ZoneId { get; set; }
    public int? DeviceId { get; set; }

    /// <summary>Mặc định: 24 giờ gần nhất</summary>
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public AggregateInterval Interval { get; set; } = AggregateInterval.Hour;
}

public class SensorAggregateDto
{
    public DateTime PeriodStart { get; set; }
    public int SampleCount { get; set; }
    public decimal AvgTemperature { get; set; }
    public decimal MinTemperature { get; set; }
    public decimal MaxTemperature { get; set; }
    public decimal AvgHumidity { get; set; }
    public decimal MinHumidity { get; set; }
    public decimal MaxHumidity { get; set; }
    public decimal AvgSoilMoisture { get; set; }
    public decimal MinSoilMoisture { get; set; }
    public decimal MaxSoilMoisture { get; set; }
    public decimal? AvgSoilPh { get; set; }
    public decimal? AvgLightLux { get; set; }
    public decimal? AvgCo2Ppm { get; set; }
}

/// <summary>Kết quả xử lý 1 gói dữ liệu cảm biến</summary>
public class TelemetryResultDto
{
    public int SensorDataId { get; set; }
    public int AlertsCreated { get; set; }
    public int RulesTriggered { get; set; }

    /// <summary>Trạng thái mong muốn của các thiết bị chấp hành gắn với thiết bị gửi (để firmware đồng bộ)</summary>
    public List<ActuatorCommandDto> Commands { get; set; } = [];
}

public class ActuatorCommandDto
{
    public int ActuatorId { get; set; }
    public int ChannelPin { get; set; }
    public ActuatorType ActuatorType { get; set; }
    public bool IsActive { get; set; }
    public DateTime? AutoOffAt { get; set; }
}

public class CreateActuatorDto
{
    [Required]
    public int IotDeviceId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ActuatorType ActuatorType { get; set; } = ActuatorType.WaterPump;

    [Range(0, 255)]
    public int ChannelPin { get; set; }

    [MaxLength(255)]
    public string? Description { get; set; }
}

public class UpdateActuatorDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ActuatorType ActuatorType { get; set; }

    [Range(0, 255)]
    public int ChannelPin { get; set; }

    [MaxLength(255)]
    public string? Description { get; set; }
}

public class ControlActuatorDto
{
    public bool TurnOn { get; set; }

    /// <summary>Tự tắt sau N phút (chỉ áp dụng khi bật)</summary>
    [Range(1, 1440)]
    public int? DurationMinutes { get; set; }

    [MaxLength(255)]
    public string? Reason { get; set; }
}

public class ActuatorQuery : PagedQuery
{
    public int? ZoneId { get; set; }
    public int? DeviceId { get; set; }
    public ActuatorType? ActuatorType { get; set; }
    public bool? IsActive { get; set; }
}

public class CreateAutomationRuleDto : IValidatableObject
{
    [Required]
    public int ZoneId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public SensorMetric Metric { get; set; }

    public ComparisonOperator Operator { get; set; }

    public decimal Threshold { get; set; }

    [Required]
    public int ActuatorId { get; set; }

    public bool TurnOn { get; set; } = true;

    [Range(1, 1440)]
    public int? DurationMinutes { get; set; }

    [Range(0, 10080)]
    public int CooldownMinutes { get; set; } = 30;

    public bool IsEnabled { get; set; } = true;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!TurnOn && DurationMinutes.HasValue)
            yield return new ValidationResult("DurationMinutes chỉ dùng khi luật bật thiết bị", [nameof(DurationMinutes)]);
    }
}

public class AutomationRuleQuery : PagedQuery
{
    public int? ZoneId { get; set; }
    public bool? IsEnabled { get; set; }
}

public class CreateIrrigationScheduleDto
{
    [Required]
    public int ZoneId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public TimeOnly StartTime { get; set; }

    [Range(1, 1440)]
    public int DurationMinutes { get; set; }

    [Range(0, 10000000)]
    public decimal? WaterVolumeLiters { get; set; }

    /// <summary>1 = Thứ Hai ... 7 = Chủ Nhật, phân tách bằng dấu phẩy</summary>
    [Required]
    [RegularExpression("^[1-7](,[1-7])*$", ErrorMessage = "DaysOfWeek phải dạng \"1,3,5\" với 1=Thứ Hai ... 7=Chủ Nhật")]
    public string DaysOfWeek { get; set; } = "1,2,3,4,5,6,7";

    [Range(0, 100)]
    public decimal? SkipIfSoilMoistureAbove { get; set; }

    /// <summary>Hoãn tưới nếu mưa (vài giờ qua + dự báo sắp tới) từ X mm trở lên. Chỉ cho khu vực ngoài trời.</summary>
    [Range(0, 500)]
    public decimal? SkipIfRainMm { get; set; }

    public bool IsAutomated { get; set; } = true;
}

public class UpdateIrrigationScheduleDto : CreateIrrigationScheduleDto
{
    public bool IsEnabled { get; set; } = true;
}

public class RunIrrigationDto
{
    [Range(1, 1440)]
    public int? DurationMinutes { get; set; }
}

public class IrrigationScheduleQuery : PagedQuery
{
    public int? ZoneId { get; set; }
    public bool? IsEnabled { get; set; }
}

public class IrrigationLogQuery : PagedQuery
{
    public int? ZoneId { get; set; }
    public int? ScheduleId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class CreateAlertDto
{
    [Required]
    public int ZoneId { get; set; }

    public int? IotDeviceId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string Message { get; set; } = string.Empty;

    public AlertSeverity Severity { get; set; } = AlertSeverity.Warning;
}

public class AlertQuery : PagedQuery
{
    public int? FarmId { get; set; }
    public int? ZoneId { get; set; }
    public AlertSeverity? Severity { get; set; }
    public AlertType? AlertType { get; set; }
    public bool? IsResolved { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class AlertCountDto
{
    public int Total { get; set; }
    public int Info { get; set; }
    public int Warning { get; set; }
    public int Critical { get; set; }
}

/// <summary>Kết quả xoá dữ liệu cảm biến/cảnh báo của một nông trại</summary>
public class TelemetryResetResultDto
{
    public int SensorDataDeleted { get; set; }
    public int AlertsDeleted { get; set; }
    public int ActuatorLogsDeleted { get; set; }
    public int IrrigationLogsDeleted { get; set; }
    public int DevicesReset { get; set; }
}
