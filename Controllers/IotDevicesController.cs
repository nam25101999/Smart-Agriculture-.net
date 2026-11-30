using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý thiết bị phần cứng IoT (Trạm cảm biến, Gateway, Controller)
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class IotDevicesController : ControllerBase
{
    private readonly IIotDeviceService _deviceService;

    public IotDevicesController(IIotDeviceService deviceService)
    {
        _deviceService = deviceService;
    }

    /// <summary>
    /// Lấy danh sách toàn bộ thiết bị IoT
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<IotDevice>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<IotDevice>>> GetAll()
    {
        var devices = await _deviceService.GetAllAsync();
        return Ok(devices);
    }

    /// <summary>
    /// Lấy chi tiết thiết bị theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(IotDevice), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IotDevice>> GetById(int id)
    {
        var device = await _deviceService.GetByIdAsync(id);
        if (device == null) return NotFound(new { message = "Không tìm thấy thiết bị!" });
        return Ok(device);
    }

    /// <summary>
    /// Đăng ký thiết bị phần cứng mới vào khu vực
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(IotDevice), StatusCodes.Status201Created)]
    public async Task<ActionResult<IotDevice>> Create([FromBody] CreateIotDeviceDto dto)
    {
        var device = await _deviceService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = device.Id }, device);
    }

    /// <summary>
    /// Xóa thiết bị IoT
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _deviceService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy thiết bị!" });
        return Ok(new { message = "Đã xóa thiết bị thành công!" });
    }
}
