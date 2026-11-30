using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class CreateIotDeviceDto
{
    [Required]
    public int ZoneId { get; set; } = 1;

    [Required]
    public string DeviceCode { get; set; } = "IOT-ZONE-01-STATION";

    [Required]
    public string Name { get; set; } = "Trạm đo trung tâm Nhà màng A1";

    public DeviceType DeviceType { get; set; } = DeviceType.SensorStation;

    public DeviceStatus Status { get; set; } = DeviceStatus.Online;

    public string? IpAddress { get; set; } = "192.168.1.105";

    public string? FirmwareVersion { get; set; } = "v2.1.0";
}
