using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Lịch tưới tự động và nhật ký tưới</summary>
[ApiController]
[Route("api/irrigation-schedules")]
[Produces("application/json")]
public class IrrigationSchedulesController(IIrrigationScheduleService schedules) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<IrrigationSchedule>>> GetAll([FromQuery] IrrigationScheduleQuery query, CancellationToken ct) =>
        Ok(await schedules.GetPagedAsync(query, ct));

    /// <summary>Nhật ký các lần tưới (theo lịch, thủ công, tự động)</summary>
    [HttpGet("logs")]
    public async Task<ActionResult<PagedResult<IrrigationLog>>> Logs([FromQuery] IrrigationLogQuery query, CancellationToken ct) =>
        Ok(await schedules.GetLogsAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<IrrigationSchedule>> GetById(int id, CancellationToken ct) => Ok(await schedules.GetByIdAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<IrrigationSchedule>> Create(CreateIrrigationScheduleDto dto, CancellationToken ct)
    {
        var schedule = await schedules.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = schedule.Id }, schedule);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<IrrigationSchedule>> Update(int id, UpdateIrrigationScheduleDto dto, CancellationToken ct) =>
        Ok(await schedules.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/enable")]
    public async Task<ActionResult<IrrigationSchedule>> Enable(int id, CancellationToken ct) => Ok(await schedules.SetEnabledAsync(id, true, ct));

    [HttpPost("{id:int}/disable")]
    public async Task<ActionResult<IrrigationSchedule>> Disable(int id, CancellationToken ct) => Ok(await schedules.SetEnabledAsync(id, false, ct));

    /// <summary>Chạy lịch tưới ngay lập tức</summary>
    [HttpPost("{id:int}/run")]
    public async Task<ActionResult<IrrigationLog>> RunNow(int id, RunIrrigationDto dto, CancellationToken ct) =>
        Ok(await schedules.RunNowAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await schedules.DeleteAsync(id, ct);
        return NoContent();
    }
}
