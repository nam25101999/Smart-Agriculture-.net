using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Dữ liệu cảm biến: tra cứu, số đo mới nhất, thống kê theo giờ/ngày</summary>
[ApiController]
[Route("api/sensor-data")]
[Produces("application/json")]
public class SensorDataController(ISensorDataService sensorData) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<SensorData>>> GetAll([FromQuery] SensorDataQuery query, CancellationToken ct) =>
        Ok(await sensorData.GetPagedAsync(query, ct));

    /// <summary>Số đo mới nhất theo khu vực hoặc thiết bị</summary>
    [HttpGet("latest")]
    public async Task<ActionResult<SensorData>> Latest([FromQuery] int? zoneId, [FromQuery] int? deviceId, CancellationToken ct)
    {
        var latest = await sensorData.GetLatestAsync(zoneId, deviceId, ct);
        return latest == null ? NotFound() : Ok(latest);
    }

    /// <summary>Thống kê min/max/trung bình theo giờ hoặc ngày (mặc định 24h gần nhất)</summary>
    [HttpGet("statistics")]
    public async Task<ActionResult<List<SensorAggregateDto>>> Statistics([FromQuery] SensorStatsQuery query, CancellationToken ct) =>
        Ok(await sensorData.GetStatisticsAsync(query, ct));

    /// <summary>Xuất dữ liệu cảm biến ra CSV (tối đa 100.000 dòng)</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    public async Task<IActionResult> Export([FromQuery] SensorDataQuery query, CancellationToken ct)
    {
        query.Page = 1;
        query.PageSize = 100_000;
        var page = await sensorData.GetPagedAsync(query, ct, maxPageSize: 100_000);
        var csv = CsvExport.Build(page.Items,
            ("RecordedAtUtc", s => s.RecordedAt), ("DeviceCode", s => s.DeviceCode), ("ZoneId", s => s.ZoneId),
            ("Temperature", s => s.Temperature), ("Humidity", s => s.Humidity), ("SoilMoisture", s => s.SoilMoisture),
            ("SoilPh", s => s.SoilPh), ("LightLux", s => s.LightLux), ("Co2Ppm", s => s.Co2Ppm));
        return File(csv, "text/csv; charset=utf-8", $"sensor-data-{DateTime.UtcNow:yyyyMMddHHmm}.csv");
    }

    /// <summary>Nhập số đo thủ công (đi qua cùng pipeline cảnh báo + tự động hóa như thiết bị thật)</summary>
    [HttpPost]
    public async Task<ActionResult<TelemetryResultDto>> Create(CreateSensorDataDto dto, CancellationToken ct) =>
        Ok(await sensorData.CreateManualAsync(dto, ct));
}
