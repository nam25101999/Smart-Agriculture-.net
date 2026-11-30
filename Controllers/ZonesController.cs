using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý các khu vực canh tác (Nhà màng, nhà kính, ngoài trời,...)
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class ZonesController : ControllerBase
{
    private readonly IZoneService _zoneService;

    public ZonesController(IZoneService zoneService)
    {
        _zoneService = zoneService;
    }

    /// <summary>
    /// Lấy danh sách tất cả các khu vực canh tác
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<Zone>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<Zone>>> GetAll()
    {
        var zones = await _zoneService.GetAllAsync();
        return Ok(zones);
    }

    /// <summary>
    /// Lấy chi tiết 1 khu vực theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Zone), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Zone>> GetById(int id)
    {
        var zone = await _zoneService.GetByIdAsync(id);
        if (zone == null) return NotFound(new { message = "Không tìm thấy khu vực!" });
        return Ok(zone);
    }

    /// <summary>
    /// Tạo mới khu vực canh tác
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(Zone), StatusCodes.Status201Created)]
    public async Task<ActionResult<Zone>> Create([FromBody] CreateZoneDto dto)
    {
        var zone = await _zoneService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = zone.Id }, zone);
    }

    /// <summary>
    /// Xóa khu vực canh tác
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _zoneService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy khu vực!" });
        return Ok(new { message = "Đã xóa khu vực thành công!" });
    }
}
