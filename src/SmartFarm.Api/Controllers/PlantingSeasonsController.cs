using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Quản lý vụ mùa (vòng đời: Planned → Growing → Harvesting → Completed / Failed)</summary>
[ApiController]
[Route("api/planting-seasons")]
[Produces("application/json")]
public class PlantingSeasonsController(IPlantingSeasonService seasons) : ControllerBase
{
    /// <summary>Danh sách vụ mùa có phân trang (lọc theo nông trại, khu vực, cây trồng, trạng thái)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<PlantingSeason>>> GetAll([FromQuery] SeasonQuery query, CancellationToken ct) =>
        Ok(await seasons.GetPagedAsync(query, ct));

    /// <summary>Chi tiết một vụ mùa theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<PlantingSeason>> GetById(int id, CancellationToken ct) => Ok(await seasons.GetByIdAsync(id, ct));

    /// <summary>Báo cáo vụ mùa: tiến độ, năng suất, doanh thu, chi phí, lợi nhuận</summary>
    [HttpGet("{id:int}/summary")]
    public async Task<ActionResult<SeasonSummaryDto>> Summary(int id, CancellationToken ct) =>
        Ok(await seasons.GetSummaryAsync(id, ct));

    /// <summary>Tạo vụ mùa mới (tự sinh mã vụ &amp; ngày thu hoạch dự kiến; tối đa 1 vụ đang hoạt động mỗi khu vực)</summary>
    [HttpPost]
    public async Task<ActionResult<PlantingSeason>> Create(CreatePlantingSeasonDto dto, CancellationToken ct)
    {
        var season = await seasons.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = season.Id }, season);
    }

    /// <summary>Cập nhật thông tin vụ mùa</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<PlantingSeason>> Update(int id, UpdatePlantingSeasonDto dto, CancellationToken ct) =>
        Ok(await seasons.UpdateAsync(id, dto, ct));

    /// <summary>Chuyển trạng thái vụ mùa (Planned → Growing → Harvesting → Completed / Failed)</summary>
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<PlantingSeason>> ChangeStatus(int id, UpdateSeasonStatusDto dto, CancellationToken ct) =>
        Ok(await seasons.ChangeStatusAsync(id, dto, ct));

    /// <summary>Xóa vụ mùa</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await seasons.DeleteAsync(id, ct);
        return NoContent();
    }
}
