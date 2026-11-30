using DemoDotNet.Common;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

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

/// <summary>Cảnh báo môi trường &amp; thiết bị</summary>
[ApiController]
[Route("api/alerts")]
[Produces("application/json")]
public class AlertsController(IAlertService alerts) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<Alert>>> GetAll([FromQuery] AlertQuery query, CancellationToken ct) =>
        Ok(await alerts.GetPagedAsync(query, ct));

    /// <summary>Số cảnh báo chưa xử lý theo mức độ</summary>
    [HttpGet("unresolved-count")]
    public async Task<ActionResult<AlertCountDto>> UnresolvedCount([FromQuery] int? farmId, CancellationToken ct) =>
        Ok(await alerts.CountUnresolvedAsync(farmId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Alert>> GetById(int id, CancellationToken ct) => Ok(await alerts.GetByIdAsync(id, ct));

    /// <summary>Tạo cảnh báo thủ công</summary>
    [HttpPost]
    public async Task<ActionResult<Alert>> Create(CreateAlertDto dto, CancellationToken ct)
    {
        var alert = await alerts.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = alert.Id }, alert);
    }

    [HttpPost("{id:int}/resolve")]
    public async Task<ActionResult<Alert>> Resolve(int id, CancellationToken ct) => Ok(await alerts.ResolveAsync(id, ct));

    /// <summary>Đánh dấu đã xử lý toàn bộ cảnh báo (tùy chọn theo khu vực)</summary>
    [HttpPost("resolve-all")]
    public async Task<IActionResult> ResolveAll([FromQuery] int? zoneId, CancellationToken ct) =>
        Ok(new { resolved = await alerts.ResolveManyAsync(zoneId, ct) });

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await alerts.DeleteAsync(id, ct);
        return NoContent();
    }
}

/// <summary>Bảng điều khiển &amp; báo cáo</summary>
[ApiController]
[Route("api/dashboard")]
[Produces("application/json")]
public class DashboardController(IDashboardService dashboard) : ControllerBase
{
    /// <summary>Tổng quan toàn hệ thống (hoặc 1 nông trại)</summary>
    [HttpGet("overview")]
    public async Task<ActionResult<DashboardOverviewDto>> Overview([FromQuery] int? farmId, CancellationToken ct) =>
        Ok(await dashboard.GetOverviewAsync(farmId, ct));

    /// <summary>Báo cáo sản lượng / doanh thu theo cây trồng và theo tháng</summary>
    [HttpGet("harvest-report")]
    public async Task<ActionResult<HarvestReportDto>> HarvestReport([FromQuery] HarvestReportQuery query, CancellationToken ct) =>
        Ok(await dashboard.GetHarvestReportAsync(query, ct));
}
