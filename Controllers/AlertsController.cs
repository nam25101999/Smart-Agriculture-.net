using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý cảnh báo sự cố, vượt ngưỡng thông số môi trường và thiết bị
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class AlertsController : ControllerBase
{
    private readonly IAlertService _alertService;

    public AlertsController(IAlertService alertService)
    {
        _alertService = alertService;
    }

    /// <summary>
    /// Lấy danh sách toàn bộ cảnh báo
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<Alert>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<Alert>>> GetAll()
    {
        var alerts = await _alertService.GetAllAsync();
        return Ok(alerts);
    }

    /// <summary>
    /// Lấy chi tiết cảnh báo theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Alert), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Alert>> GetById(int id)
    {
        var alert = await _alertService.GetByIdAsync(id);
        if (alert == null) return NotFound(new { message = "Không tìm thấy cảnh báo!" });
        return Ok(alert);
    }

    /// <summary>
    /// Tạo mới một cảnh báo môi trường / thiết bị
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(Alert), StatusCodes.Status201Created)]
    public async Task<ActionResult<Alert>> Create([FromBody] CreateAlertDto dto)
    {
        var alert = await _alertService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = alert.Id }, alert);
    }

    /// <summary>
    /// Đánh dấu đã xử lý cảnh báo
    /// </summary>
    /// <param name="id">Mã ID cảnh báo</param>
    /// <param name="resolvedBy">Tên người xử lý (Kỹ sư / Quản lý)</param>
    [HttpPost("{id}/resolve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Resolve(int id, [FromQuery] string resolvedBy = "Kỹ sư vận hành")
    {
        bool success = await _alertService.ResolveAlertAsync(id, resolvedBy);
        if (!success) return NotFound(new { message = "Không tìm thấy cảnh báo!" });
        return Ok(new { message = "Đã xử lý cảnh báo thành công!" });
    }

    /// <summary>
    /// Xóa cảnh báo
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _alertService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy cảnh báo!" });
        return Ok(new { message = "Đã xóa cảnh báo thành công!" });
    }
}
