using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý lịch tưới nước và dinh dưỡng tự động theo khu vực
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class IrrigationSchedulesController : ControllerBase
{
    private readonly IIrrigationScheduleService _scheduleService;

    public IrrigationSchedulesController(IIrrigationScheduleService scheduleService)
    {
        _scheduleService = scheduleService;
    }

    /// <summary>
    /// Lấy danh sách tất cả các lịch tưới nước
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<IrrigationSchedule>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<IrrigationSchedule>>> GetAll()
    {
        var schedules = await _scheduleService.GetAllAsync();
        return Ok(schedules);
    }

    /// <summary>
    /// Lấy chi tiết lịch tưới theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(IrrigationSchedule), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IrrigationSchedule>> GetById(int id)
    {
        var schedule = await _scheduleService.GetByIdAsync(id);
        if (schedule == null) return NotFound(new { message = "Không tìm thấy lịch tưới!" });
        return Ok(schedule);
    }

    /// <summary>
    /// Tạo mới lịch tưới tự động
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(IrrigationSchedule), StatusCodes.Status201Created)]
    public async Task<ActionResult<IrrigationSchedule>> Create([FromBody] CreateIrrigationScheduleDto dto)
    {
        var schedule = await _scheduleService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = schedule.Id }, schedule);
    }

    /// <summary>
    /// Xóa lịch tưới
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _scheduleService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy lịch tưới!" });
        return Ok(new { message = "Đã xóa lịch tưới thành công!" });
    }
}
