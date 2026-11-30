using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class CreateAlertDto
{
    [Required]
    public int ZoneId { get; set; } = 1;

    public int? IotDeviceId { get; set; } = 1;

    [Required]
    public string Title { get; set; } = "Nhiệt độ nhà màng vượt ngưỡng";

    [Required]
    public string Message { get; set; } = "Nhiệt độ hiện tại 36.5°C, vượt ngưỡng tối đa 32.0°C";

    public AlertSeverity Severity { get; set; } = AlertSeverity.Warning;
}
