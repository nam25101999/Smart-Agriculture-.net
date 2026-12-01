using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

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
