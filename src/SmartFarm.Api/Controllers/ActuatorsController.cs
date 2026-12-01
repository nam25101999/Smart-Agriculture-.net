using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Thiết bị chấp hành: máy bơm, van, quạt, rèm, đèn...</summary>
[ApiController]
[Route("api/actuators")]
[Produces("application/json")]
public class ActuatorsController(IActuatorService actuators) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<Actuator>>> GetAll([FromQuery] ActuatorQuery query, CancellationToken ct) =>
        Ok(await actuators.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Actuator>> GetById(int id, CancellationToken ct) => Ok(await actuators.GetByIdAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<Actuator>> Create(CreateActuatorDto dto, CancellationToken ct)
    {
        var actuator = await actuators.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = actuator.Id }, actuator);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Actuator>> Update(int id, UpdateActuatorDto dto, CancellationToken ct) =>
        Ok(await actuators.UpdateAsync(id, dto, ct));

    /// <summary>Bật / tắt thiết bị (có thể hẹn tự tắt sau N phút)</summary>
    [HttpPost("{id:int}/control")]
    public async Task<ActionResult<Actuator>> Control(int id, ControlActuatorDto dto, CancellationToken ct) =>
        Ok(await actuators.ControlAsync(id, dto, ct));

    /// <summary>Đảo trạng thái bật/tắt</summary>
    [HttpPost("{id:int}/toggle")]
    public async Task<ActionResult<Actuator>> Toggle(int id, CancellationToken ct) => Ok(await actuators.ToggleAsync(id, ct));

    /// <summary>Lịch sử bật/tắt</summary>
    [HttpGet("{id:int}/logs")]
    public async Task<ActionResult<PagedResult<ActuatorLog>>> Logs(int id, [FromQuery] PagedQuery paging, CancellationToken ct) =>
        Ok(await actuators.GetLogsAsync(id, paging, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await actuators.DeleteAsync(id, ct);
        return NoContent();
    }
}
