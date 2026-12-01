using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Nhật ký canh tác: bón phân, phun thuốc, làm cỏ... (truy xuất nguồn gốc &amp; chi phí)</summary>
[ApiController]
[Route("api/farm-activities")]
[Produces("application/json")]
public class FarmActivitiesController(IFarmActivityService activities) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<FarmActivity>>> GetAll([FromQuery] ActivityQuery query, CancellationToken ct) =>
        Ok(await activities.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FarmActivity>> GetById(int id, CancellationToken ct) => Ok(await activities.GetByIdAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<FarmActivity>> Create(CreateFarmActivityDto dto, CancellationToken ct)
    {
        var activity = await activities.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = activity.Id }, activity);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<FarmActivity>> Update(int id, CreateFarmActivityDto dto, CancellationToken ct) =>
        Ok(await activities.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await activities.DeleteAsync(id, ct);
        return NoContent();
    }
}
