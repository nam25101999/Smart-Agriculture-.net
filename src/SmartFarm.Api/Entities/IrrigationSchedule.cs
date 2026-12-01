using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class IrrigationSchedule
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int ZoneId { get; set; }

    [Required(ErrorMessage = "Tiêu đề lịch tưới không được để trống")]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    /// <summary>Giờ bắt đầu tưới trong ngày (giờ địa phương của nông trại)</summary>
    public TimeOnly StartTime { get; set; }

    public int DurationMinutes { get; set; }

    [Column(TypeName = "decimal(10, 2)")]
    public decimal? WaterVolumeLiters { get; set; }

    /// <summary>Các ngày lặp lại theo chuẩn ISO: 1 = Thứ Hai ... 7 = Chủ Nhật, ví dụ "1,3,5"</summary>
    [MaxLength(50)]
    public string DaysOfWeek { get; set; } = "1,2,3,4,5,6,7";

    /// <summary>Bỏ qua lượt tưới nếu độ ẩm đất hiện tại đã đạt/vượt ngưỡng này (tưới thông minh)</summary>
    [Column(TypeName = "decimal(5, 2)")]
    public decimal? SkipIfSoilMoistureAbove { get; set; }

    /// <summary>
    /// Bỏ qua lượt tưới nếu tổng lượng mưa (đã mưa gần đây + dự báo sắp tới) đạt/vượt ngưỡng này (mm).
    /// Chỉ áp dụng cho khu vực ngoài trời (OpenField) của nông trại đã có tọa độ.
    /// </summary>
    [Column(TypeName = "decimal(6, 2)")]
    public decimal? SkipIfRainMm { get; set; }

    public bool IsAutomated { get; set; } = true;

    public bool IsEnabled { get; set; } = true;

    public DateTime? LastRunAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [JsonIgnore]
    public Zone? Zone { get; set; }

    public bool RunsOn(DayOfWeek day)
    {
        var iso = day == DayOfWeek.Sunday ? 7 : (int)day;
        return DaysOfWeek.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Any(d => int.TryParse(d, out var n) && n == iso);
    }
}
