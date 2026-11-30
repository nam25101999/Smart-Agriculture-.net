using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý giống cây trồng và điều kiện môi trường lý tưởng
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class CropsController : ControllerBase
{
    private readonly ICropService _cropService;

    public CropsController(ICropService cropService)
    {
        _cropService = cropService;
    }

    /// <summary>
    /// Lấy danh sách tất cả các loại cây trồng
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<Crop>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<Crop>>> GetAll()
    {
        var crops = await _cropService.GetAllAsync();
        return Ok(crops);
    }

    /// <summary>
    /// Thêm giống cây trồng mới kèm các thông số môi trường tối ưu
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(Crop), StatusCodes.Status201Created)]
    public async Task<ActionResult<Crop>> Create([FromBody] CreateCropDto dto)
    {
        var crop = await _cropService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetAll), new { id = crop.Id }, crop);
    }
}
