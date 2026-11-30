using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateIrrigationScheduleDto
{
    [Required]
    public int ZoneId { get; set; } = 1;

    [Required]
    public string Title { get; set; } = "Tưới nhỏ giọt buổi sáng";

    public TimeOnly StartTime { get; set; } = new TimeOnly(6, 30); // 06:30 AM

    [Range(1, 1440)]
    public int DurationMinutes { get; set; } = 25;

    public decimal? WaterVolumeLiters { get; set; } = 500.0m;

    public string DaysOfWeek { get; set; } = "1,2,3,4,5,6,7";

    public bool IsAutomated { get; set; } = true;
}
