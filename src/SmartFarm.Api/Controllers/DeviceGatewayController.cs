using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Controllers;

/// <summary>
/// Cổng giao tiếp dành cho phần cứng IoT (ESP32, Raspberry Pi, gateway LoRa...).
/// Xác thực bằng header <c>X-Device-Code</c> + <c>X-Device-Key</c> thay vì JWT.
/// </summary>
[ApiController]
[Route("api/device-gateway")]
[AllowAnonymous]
[EnableRateLimiting("device")]
[Produces("application/json")]
public class DeviceGatewayController(
    IIotDeviceService devices,
    ISensorProcessingService processing,
    IUnitOfWork uow) : ControllerBase
{
    public const string CodeHeader = "X-Device-Code";
    public const string KeyHeader = "X-Device-Key";

    /// <summary>Gửi số đo cảm biến. Phản hồi kèm trạng thái mong muốn của các thiết bị chấp hành.</summary>
    [HttpPost("telemetry")]
    [ProducesResponseType(typeof(TelemetryResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<TelemetryResultDto>> Telemetry(
        [FromHeader(Name = CodeHeader)] string deviceCode,
        [FromHeader(Name = KeyHeader)] string deviceKey,
        TelemetryDto dto, CancellationToken ct)
    {
        var device = await AuthenticateAsync(deviceCode, deviceKey, ct);
        if (device.Status == DeviceStatus.Maintenance)
            throw new BadRequestException("Thiết bị đang ở chế độ bảo trì, dữ liệu không được ghi nhận");
        return Ok(await processing.IngestAsync(device, dto, ct));
    }

    /// <summary>Heartbeat định kỳ: báo còn sống, cập nhật firmware/IP, nhận lệnh điều khiển</summary>
    [HttpPost("heartbeat")]
    public async Task<ActionResult<List<ActuatorCommandDto>>> Heartbeat(
        [FromHeader(Name = CodeHeader)] string deviceCode,
        [FromHeader(Name = KeyHeader)] string deviceKey,
        HeartbeatDto dto, CancellationToken ct)
    {
        var device = await AuthenticateAsync(deviceCode, deviceKey, ct);
        device.LastPingAt = DateTime.UtcNow;
        if (device.Status is DeviceStatus.Offline or DeviceStatus.Error) device.Status = DeviceStatus.Online;
        if (dto.FirmwareVersion != null) device.FirmwareVersion = dto.FirmwareVersion;
        device.IpAddress = dto.IpAddress ?? HttpContext.Connection.RemoteIpAddress?.ToString() ?? device.IpAddress;
        await uow.SaveChangesAsync(ct);
        return Ok(await GetCommandsAsync(device.Id, ct));
    }

    /// <summary>Lấy trạng thái mong muốn của các thiết bị chấp hành (polling)</summary>
    [HttpGet("commands")]
    public async Task<ActionResult<List<ActuatorCommandDto>>> Commands(
        [FromHeader(Name = CodeHeader)] string deviceCode,
        [FromHeader(Name = KeyHeader)] string deviceKey,
        CancellationToken ct)
    {
        var device = await AuthenticateAsync(deviceCode, deviceKey, ct);
        return Ok(await GetCommandsAsync(device.Id, ct));
    }

    private async Task<IotDevice> AuthenticateAsync(string code, string key, CancellationToken ct) =>
        await devices.AuthenticateAsync(code, key, ct)
        ?? throw new UnauthorizedException("Mã thiết bị hoặc khóa API không hợp lệ");

    private Task<List<ActuatorCommandDto>> GetCommandsAsync(int deviceId, CancellationToken ct) =>
        uow.Actuators.QueryNoTracking().Where(a => a.IotDeviceId == deviceId).OrderBy(a => a.ChannelPin)
            .Select(a => new ActuatorCommandDto
            {
                ActuatorId = a.Id,
                ChannelPin = a.ChannelPin,
                ActuatorType = a.ActuatorType,
                IsActive = a.IsActive,
                AutoOffAt = a.AutoOffAt
            }).ToListAsync(ct);
}
