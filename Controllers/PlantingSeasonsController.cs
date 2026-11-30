using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý các vụ mùa / đợt gieo trồng
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class PlantingSeasonsController : ControllerBase
{
    private readonly IPlantingSeasonService _seasonService;

    public PlantingSeasonsController(IPlantingSeasonService seasonService)
    {
        _seasonService = seasonService;
    }

    /// <summary>
    /// Lấy danh sách toàn bộ các vụ mùa
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<PlantingSeason>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<PlantingSeason>>> GetAll()
    {
        var seasons = await _seasonService.GetAllAsync();
        return Ok(seasons);
    }

    /// <summary>
    /// Lấy chi tiết vụ mùa theo ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(PlantingSeason), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PlantingSeason>> GetById(int id)
    {
        var season = await _seasonService.GetByIdAsync(id);
        if (season == null) return NotFound(new { message = "Không tìm thấy vụ mùa!" });
        return Ok(season);
    }

    /// <summary>
    /// Tạo mới đợt gieo trồng / vụ mùa
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(PlantingSeason), StatusCodes.Status201Created)]
    public async Task<ActionResult<PlantingSeason>> Create([FromBody] CreatePlantingSeasonDto dto)
    {
        var season = await _seasonService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = season.Id }, season);
    }

    /// <summary>
    /// Xóa thông tin vụ mùa
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _seasonService.DeleteAsync(id);
        if (!success) return NotFound(new { message = "Không tìm thấy vụ mùa!" });
        return Ok(new { message = "Đã xóa vụ mùa thành công!" });
    }
}
