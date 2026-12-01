using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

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
