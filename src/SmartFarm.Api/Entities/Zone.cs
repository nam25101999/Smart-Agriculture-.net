using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class Zone
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int FarmId { get; set; }

    [Required(ErrorMessage = "Tên khu vực không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ZoneType ZoneType { get; set; } = ZoneType.Greenhouse;

    [Column(TypeName = "decimal(18, 2)")]
    [Range(0.01, 10000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; }

    [MaxLength(100)]
    public string? SoilType { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Farm? Farm { get; set; }

    [JsonIgnore]
    public ICollection<PlantingSeason> PlantingSeasons { get; set; } = new List<PlantingSeason>();

    [JsonIgnore]
    public ICollection<IotDevice> IotDevices { get; set; } = new List<IotDevice>();

    [JsonIgnore]
    public ICollection<IrrigationSchedule> IrrigationSchedules { get; set; } = new List<IrrigationSchedule>();

    [JsonIgnore]
    public ICollection<Alert> Alerts { get; set; } = new List<Alert>();

    [JsonIgnore]
    public ICollection<AutomationRule> AutomationRules { get; set; } = new List<AutomationRule>();
}
