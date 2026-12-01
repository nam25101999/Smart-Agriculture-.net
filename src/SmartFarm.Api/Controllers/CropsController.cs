using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Danh mục giống cây trồng và ngưỡng môi trường tối ưu (Admin/Manager quản lý)</summary>
[ApiController]
[Route("api/crops")]
[Produces("application/json")]
public class CropsController(ICropService crops) : ControllerBase
{
    /// <summary>Danh sách giống cây trồng (tìm theo tên hoặc lọc theo nhóm cây)</summary>
    [HttpGet]
    public async Task<ActionResult<List<Crop>>> GetAll([FromQuery] string? search, [FromQuery] string? category, CancellationToken ct) =>
        Ok(await crops.GetAllAsync(search, category, ct));

    /// <summary>Chi tiết giống cây trồng và các ngưỡng môi trường tối ưu</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<Crop>> GetById(int id, CancellationToken ct) => Ok(await crops.GetByIdAsync(id, ct));

    /// <summary>Thêm giống cây trồng mới (chỉ Admin / Manager)</summary>
    [HttpPost]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Create(CreateCropDto dto, CancellationToken ct)
    {
        var crop = await crops.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = crop.Id }, crop);
    }

    /// <summary>Cập nhật giống cây trồng và ngưỡng tối ưu (chỉ Admin / Manager)</summary>
    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Update(int id, UpdateCropDto dto, CancellationToken ct) =>
        Ok(await crops.UpdateAsync(id, dto, ct));

    /// <summary>Xóa giống cây trồng (chỉ Admin / Manager)</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await crops.DeleteAsync(id, ct);
        return NoContent();
    }
}
