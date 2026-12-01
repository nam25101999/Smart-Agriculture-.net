using DemoDotNet.Common;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>Quản lý nông trại</summary>
[ApiController]
[Route("api/farms")]
[Produces("application/json")]
public class FarmsController(IFarmService farms) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<Farm>>> GetAll([FromQuery] FarmQuery query, CancellationToken ct) =>
        Ok(await farms.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Farm>> GetById(int id, CancellationToken ct) => Ok(await farms.GetByIdAsync(id, ct));

    /// <summary>Tổng quan nông trại: thiết bị, vụ mùa, cảnh báo, sản lượng và điều kiện từng khu vực</summary>
    [HttpGet("{id:int}/summary")]
    public async Task<ActionResult<FarmSummaryDto>> Summary(int id, CancellationToken ct) =>
        Ok(await farms.GetSummaryAsync(id, ct));

    /// <summary>Dự báo thời tiết tại nông trại (hiện tại, 48 giờ tới, 7 ngày tới) – cần có tọa độ</summary>
    [HttpGet("{id:int}/weather")]
    public async Task<ActionResult<WeatherForecastDto>> Weather(int id, CancellationToken ct) =>
        Ok(await farms.GetWeatherAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<Farm>> Create(CreateFarmDto dto, CancellationToken ct)
    {
        var farm = await farms.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = farm.Id }, farm);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Farm>> Update(int id, UpdateFarmDto dto, CancellationToken ct) =>
        Ok(await farms.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await farms.DeleteAsync(id, ct);
        return NoContent();
    }
}

/// <summary>Quản lý khu vực canh tác (nhà kính, thủy canh, ngoài trời...)</summary>
[ApiController]
[Route("api/zones")]
[Produces("application/json")]
public class ZonesController(IZoneService zones, IIrrigationScheduleService irrigation) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<Zone>>> GetAll([FromQuery] ZoneQuery query, CancellationToken ct) =>
        Ok(await zones.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Zone>> GetById(int id, CancellationToken ct) => Ok(await zones.GetByIdAsync(id, ct));

    /// <summary>Điều kiện môi trường hiện tại so với ngưỡng tối ưu của cây đang trồng</summary>
    [HttpGet("{id:int}/conditions")]
    public async Task<ActionResult<ZoneConditionsDto>> Conditions(int id, CancellationToken ct) =>
        Ok(await zones.GetConditionsAsync(id, ct));

    /// <summary>Tưới ngay toàn bộ bơm/van của khu vực trong N phút</summary>
    [HttpPost("{id:int}/irrigate")]
    public async Task<ActionResult<IrrigationLog>> Irrigate(int id, RunIrrigationDto dto, CancellationToken ct) =>
        Ok(await irrigation.RunZoneAsync(id, dto.DurationMinutes ?? 15, ct));

    [HttpPost]
    public async Task<ActionResult<Zone>> Create(CreateZoneDto dto, CancellationToken ct)
    {
        var zone = await zones.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = zone.Id }, zone);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Zone>> Update(int id, UpdateZoneDto dto, CancellationToken ct) =>
        Ok(await zones.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await zones.DeleteAsync(id, ct);
        return NoContent();
    }
}
