using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Quản lý dữ liệu cảm biến đo đạc từ thiết bị IoT
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class SensorDataController : ControllerBase
{
    private readonly ISensorDataService _sensorDataService;

    public SensorDataController(ISensorDataService sensorDataService)
    {
        _sensorDataService = sensorDataService;
    }

    /// <summary>
    /// Lấy danh sách 50 bản ghi dữ liệu cảm biến mới nhất
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<SensorData>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<SensorData>>> GetLatest()
    {
        var list = await _sensorDataService.GetLatestAsync();
        return Ok(list);
    }

    /// <summary>
    /// Thu thập và lưu dữ liệu mới từ trạm cảm biến IoT
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(SensorData), StatusCodes.Status201Created)]
    public async Task<ActionResult<SensorData>> Create([FromBody] CreateSensorDataDto dto)
    {
        var data = await _sensorDataService.CreateAsync(dto);
        return CreatedAtAction(nameof(GetLatest), new { id = data.Id }, data);
    }
}
