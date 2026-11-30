using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý thông tin Nông trại / Trang trại
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class FarmsController : ControllerBase
{
    private readonly IFarmService _farmService;

    public FarmsController(IFarmService farmService)
    {
        _farmService = farmService;
    }

    /// <summary>
    /// Lấy danh sách toàn bộ nông trại
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<Farm>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<Farm>>> GetAll()
    {
        var farms = await _farmService.GetAllAsync();
        return Ok(farms);
    }

    /// <summary>
    /// Lấy chi tiết 1 nông trại theo ID
    /// </summary>
    /// <param name="id">Mã định danh nông trại</param>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Farm), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Farm>> GetById(int id)
    {
        var farm = await _farmService.GetByIdAsync(id);
        if (farm == null)
        {
            return NotFound(new { message = "Không tìm thấy trang trại!" });
        }
        return Ok(farm);
    }

    /// <summary>
    /// Tạo mới nông trại
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(Farm), StatusCodes.Status201Created)]
    public async Task<ActionResult<Farm>> Create([FromBody] CreateFarmDto dto)
    {
        var farm = await _farmService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = farm.Id }, farm);
    }

    /// <summary>
    /// Xóa nông trại theo ID
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id)
    {
        bool success = await _farmService.DeleteAsync(id);
        if (!success)
        {
            return NotFound(new { message = "Không tìm thấy trang trại!" });
        }

        return Ok(new { message = "Đã xóa trang trại thành công!" });
    }
}
