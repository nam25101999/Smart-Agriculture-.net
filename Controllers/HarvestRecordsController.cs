using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý nhật ký thu hoạch, năng suất và sản lượng nông sản
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class HarvestRecordsController : ControllerBase
{
    private readonly IHarvestRecordService _harvestService;

    public HarvestRecordsController(IHarvestRecordService harvestService)
    {
        _harvestService = harvestService;
    }

    /// <summary>
    /// Lấy danh sách toàn bộ nhật ký thu hoạch
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<HarvestRecord>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<HarvestRecord>>> GetAll()
    {
        var records = await _harvestService.GetAllAsync();
        return Ok(records);
    }

    /// <summary>
    /// Lấy chi tiết đợt thu hoạch theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(HarvestRecord), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<HarvestRecord>> GetById(int id)
    {
        var record = await _harvestService.GetByIdAsync(id);
        if (record == null) return NotFound(new { message = "Không tìm thấy nhật ký thu hoạch!" });
        return Ok(record);
    }

    /// <summary>
    /// Ghi nhận đợt thu hoạch mới
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(HarvestRecord), StatusCodes.Status201Created)]
    public async Task<ActionResult<HarvestRecord>> Create([FromBody] CreateHarvestRecordDto dto)
    {
        var record = await _harvestService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = record.Id }, record);
    }

    /// <summary>
    /// Xóa bản ghi thu hoạch
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _harvestService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy nhật ký thu hoạch!" });
        return Ok(new { message = "Đã xóa nhật ký thu hoạch thành công!" });
    }
}
