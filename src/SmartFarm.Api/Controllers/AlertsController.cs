using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Cảnh báo môi trường &amp; thiết bị</summary>
[ApiController]
[Route("api/alerts")]
[Produces("application/json")]
public class AlertsController(IAlertService alerts) : ControllerBase
{
    /// <summary>Danh sách cảnh báo có phân trang (lọc theo nông trại, khu vực, mức độ, trạng thái xử lý)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<Alert>>> GetAll([FromQuery] AlertQuery query, CancellationToken ct) =>
        Ok(await alerts.GetPagedAsync(query, ct));

    /// <summary>Số cảnh báo chưa xử lý theo mức độ</summary>
    [HttpGet("unresolved-count")]
    public async Task<ActionResult<AlertCountDto>> UnresolvedCount([FromQuery] int? farmId, CancellationToken ct) =>
        Ok(await alerts.CountUnresolvedAsync(farmId, ct));

    /// <summary>Chi tiết một cảnh báo theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<Alert>> GetById(int id, CancellationToken ct) => Ok(await alerts.GetByIdAsync(id, ct));

    /// <summary>Tạo cảnh báo thủ công</summary>
    [HttpPost]
    public async Task<ActionResult<Alert>> Create(CreateAlertDto dto, CancellationToken ct)
    {
        var alert = await alerts.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = alert.Id }, alert);
    }

    /// <summary>Đánh dấu một cảnh báo là đã xử lý</summary>
    [HttpPost("{id:int}/resolve")]
    public async Task<ActionResult<Alert>> Resolve(int id, CancellationToken ct) => Ok(await alerts.ResolveAsync(id, ct));

    /// <summary>Đánh dấu đã xử lý toàn bộ cảnh báo (tùy chọn theo khu vực)</summary>
    [HttpPost("resolve-all")]
    public async Task<IActionResult> ResolveAll([FromQuery] int? zoneId, CancellationToken ct) =>
        Ok(new { resolved = await alerts.ResolveManyAsync(zoneId, ct) });

    /// <summary>Xóa cảnh báo</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await alerts.DeleteAsync(id, ct);
        return NoContent();
    }
}
