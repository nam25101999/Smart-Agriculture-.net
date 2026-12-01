using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Quản lý khu vực canh tác (nhà kính, thủy canh, ngoài trời...)</summary>
[ApiController]
[Route("api/zones")]
[Produces("application/json")]
public class ZonesController(IZoneService zones, IIrrigationScheduleService irrigation) : ControllerBase
{
    /// <summary>Danh sách khu vực canh tác có phân trang (lọc theo nông trại, loại khu vực, trạng thái)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<Zone>>> GetAll([FromQuery] ZoneQuery query, CancellationToken ct) =>
        Ok(await zones.GetPagedAsync(query, ct));

    /// <summary>Chi tiết một khu vực canh tác theo ID</summary>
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

    /// <summary>Tạo khu vực mới trong nông trại (kiểm tra tổng diện tích không vượt quá diện tích nông trại)</summary>
    [HttpPost]
    public async Task<ActionResult<Zone>> Create(CreateZoneDto dto, CancellationToken ct)
    {
        var zone = await zones.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = zone.Id }, zone);
    }

    /// <summary>Cập nhật thông tin khu vực canh tác</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<Zone>> Update(int id, UpdateZoneDto dto, CancellationToken ct) =>
        Ok(await zones.UpdateAsync(id, dto, ct));

    /// <summary>Xóa khu vực canh tác</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await zones.DeleteAsync(id, ct);
        return NoContent();
    }
}
