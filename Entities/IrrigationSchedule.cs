using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace DemoDotNet.Entities;

public class IrrigationSchedule
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    [Required(ErrorMessage = "Tiêu đề lịch tưới không được để trống")]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public TimeOnly StartTime { get; set; } // Giờ bắt đầu tưới trong ngày

    public int DurationMinutes { get; set; } // Thời lượng tưới (phút)

    // Khối lượng nước tưới (Lít)
    [Column(TypeName = "decimal(10, 2)")]
    public decimal? WaterVolumeLiters { get; set; }

    [MaxLength(50)]
    public string DaysOfWeek { get; set; } = "1,2,3,4,5,6,7"; // Các ngày trong tuần lặp lại

    public bool IsAutomated { get; set; } = true;

    public bool IsEnabled { get; set; } = true;

    public DateTime? LastRunAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    [JsonIgnore]
    public Zone? Zone { get; set; }
}
