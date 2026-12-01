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
    [HttpGet]
    public async Task<ActionResult<List<Crop>>> GetAll([FromQuery] string? search, [FromQuery] string? category, CancellationToken ct) =>
        Ok(await crops.GetAllAsync(search, category, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Crop>> GetById(int id, CancellationToken ct) => Ok(await crops.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Create(CreateCropDto dto, CancellationToken ct)
    {
        var crop = await crops.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = crop.Id }, crop);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Update(int id, UpdateCropDto dto, CancellationToken ct) =>
        Ok(await crops.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await crops.DeleteAsync(id, ct);
        return NoContent();
    }
}
