using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateSensorDataDto
{
    [Required(ErrorMessage = "Mã thiết bị không được để trống")]
    public string DeviceCode { get; set; } = "IOT-SENSOR-STATION-01";

    public decimal Temperature { get; set; } = 24.8m;

    public decimal Humidity { get; set; } = 68.5m;

    public decimal SoilMoisture { get; set; } = 72.0m;

    [Range(0.0, 14.0, ErrorMessage = "Độ pH phải từ 0 đến 14")]
    public decimal? SoilPh { get; set; } = 6.5m;
}

