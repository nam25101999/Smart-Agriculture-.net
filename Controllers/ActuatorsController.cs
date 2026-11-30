using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý và điều khiển các cơ cấu chấp hành (Máy bơm, van tưới, quạt gió, rèm che, đèn LED)
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class ActuatorsController : ControllerBase
{
    private readonly IActuatorService _actuatorService;

    public ActuatorsController(IActuatorService actuatorService)
    {
        _actuatorService = actuatorService;
    }

    /// <summary>
    /// Lấy danh sách tất cả các thiết bị chấp hành
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<Actuator>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<Actuator>>> GetAll()
    {
        var actuators = await _actuatorService.GetAllAsync();
        return Ok(actuators);
    }

    /// <summary>
    /// Lấy chi tiết 1 thiết bị chấp hành theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Actuator), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Actuator>> GetById(int id)
    {
        var actuator = await _actuatorService.GetByIdAsync(id);
        if (actuator == null) return NotFound(new { message = "Không tìm thấy thiết bị chấp hành!" });
        return Ok(actuator);
    }

    /// <summary>
    /// Thêm thiết bị chấp hành mới gắn vào trạm IoT
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(Actuator), StatusCodes.Status201Created)]
    public async Task<ActionResult<Actuator>> Create([FromBody] CreateActuatorDto dto)
    {
        var actuator = await _actuatorService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = actuator.Id }, actuator);
    }

    /// <summary>
    /// Bật / Tắt thiết bị chấp hành (Đảo trạng thái hoạt động)
    /// </summary>
    /// <param name="id">Mã ID của thiết bị (máy bơm, quạt,...)</param>
    [HttpPost("{id}/toggle")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Toggle(int id)
    {
        bool success = await _actuatorService.ToggleStatusAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy thiết bị chấp hành!" });
        return Ok(new { message = "Đã thay đổi trạng thái thiết bị thành công!" });
    }

    /// <summary>
    /// Xóa thiết bị chấp hành
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _actuatorService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy thiết bị!" });
        return Ok(new { message = "Đã xóa thiết bị thành công!" });
    }
}
