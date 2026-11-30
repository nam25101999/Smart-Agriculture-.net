using DemoDotNet.Common;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>Quản lý thiết bị IoT (trạm cảm biến, bộ điều khiển, gateway)</summary>
[ApiController]
[Route("api/iot-devices")]
[Produces("application/json")]
public class IotDevicesController(IIotDeviceService devices) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<IotDevice>>> GetAll([FromQuery] DeviceQuery query, CancellationToken ct) =>
        Ok(await devices.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<IotDevice>> GetById(int id, CancellationToken ct) => Ok(await devices.GetByIdAsync(id, ct));

    /// <summary>Đăng ký thiết bị. Phản hồi chứa ApiKey - chỉ hiển thị 1 lần, hãy nạp vào firmware.</summary>
    [HttpPost]
    public async Task<ActionResult<DeviceCredentialsDto>> Create(CreateIotDeviceDto dto, CancellationToken ct)
    {
        var result = await devices.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Device.Id }, result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<IotDevice>> Update(int id, UpdateIotDeviceDto dto, CancellationToken ct) =>
        Ok(await devices.UpdateAsync(id, dto, ct));

    /// <summary>Cấp lại khóa API (khóa cũ mất hiệu lực ngay)</summary>
    [HttpPost("{id:int}/regenerate-key")]
    public async Task<ActionResult<DeviceCredentialsDto>> RegenerateKey(int id, CancellationToken ct) =>
        Ok(await devices.RegenerateKeyAsync(id, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await devices.DeleteAsync(id, ct);
        return NoContent();
    }
}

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

/// <summary>Luật tự động hóa: NẾU chỉ số cảm biến vượt ngưỡng THÌ bật/tắt thiết bị</summary>
[ApiController]
[Route("api/automation-rules")]
[Produces("application/json")]
public class AutomationRulesController(IAutomationRuleService rules) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<AutomationRule>>> GetAll([FromQuery] AutomationRuleQuery query, CancellationToken ct) =>
        Ok(await rules.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AutomationRule>> GetById(int id, CancellationToken ct) => Ok(await rules.GetByIdAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<AutomationRule>> Create(CreateAutomationRuleDto dto, CancellationToken ct)
    {
        var rule = await rules.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = rule.Id }, rule);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<AutomationRule>> Update(int id, CreateAutomationRuleDto dto, CancellationToken ct) =>
        Ok(await rules.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/enable")]
    public async Task<ActionResult<AutomationRule>> Enable(int id, CancellationToken ct) => Ok(await rules.SetEnabledAsync(id, true, ct));

    [HttpPost("{id:int}/disable")]
    public async Task<ActionResult<AutomationRule>> Disable(int id, CancellationToken ct) => Ok(await rules.SetEnabledAsync(id, false, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await rules.DeleteAsync(id, ct);
        return NoContent();
    }
}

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
