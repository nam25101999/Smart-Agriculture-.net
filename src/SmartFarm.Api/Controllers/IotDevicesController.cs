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
    /// <summary>Danh sách thiết bị IoT có phân trang (lọc theo nông trại, khu vực, loại, trạng thái)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<IotDevice>>> GetAll([FromQuery] DeviceQuery query, CancellationToken ct) =>
        Ok(await devices.GetPagedAsync(query, ct));

    /// <summary>Chi tiết một thiết bị IoT theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<IotDevice>> GetById(int id, CancellationToken ct) => Ok(await devices.GetByIdAsync(id, ct));

    /// <summary>Đăng ký thiết bị. Phản hồi chứa ApiKey - chỉ hiển thị 1 lần, hãy nạp vào firmware.</summary>
    [HttpPost]
    public async Task<ActionResult<DeviceCredentialsDto>> Create(CreateIotDeviceDto dto, CancellationToken ct)
    {
        var result = await devices.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Device.Id }, result);
    }

    /// <summary>Cập nhật thông tin thiết bị IoT (tên, khu vực, firmware, chế độ bảo trì)</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<IotDevice>> Update(int id, UpdateIotDeviceDto dto, CancellationToken ct) =>
        Ok(await devices.UpdateAsync(id, dto, ct));

    /// <summary>Cấp lại khóa API (khóa cũ mất hiệu lực ngay)</summary>
    [HttpPost("{id:int}/regenerate-key")]
    public async Task<ActionResult<DeviceCredentialsDto>> RegenerateKey(int id, CancellationToken ct) =>
        Ok(await devices.RegenerateKeyAsync(id, ct));

    /// <summary>
    /// Xoá toàn bộ số đo cảm biến, cảnh báo, nhật ký bật/tắt và nhật ký tưới của một nông trại;
    /// tắt mọi thiết bị chấp hành và đưa thiết bị về Offline. Dùng để bỏ dữ liệu mẫu trước khi nối thiết bị thật.
    /// Chỉ chủ nông trại, Admin hoặc Manager.
    /// </summary>
    [HttpPost("reset-data")]
    public async Task<ActionResult<TelemetryResetResultDto>> ResetData([FromQuery] int farmId, CancellationToken ct) =>
        Ok(await devices.ResetTelemetryAsync(farmId, ct));

    /// <summary>Xóa thiết bị IoT</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await devices.DeleteAsync(id, ct);
        return NoContent();
    }
}
