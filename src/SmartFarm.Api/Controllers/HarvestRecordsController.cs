using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Nhật ký thu hoạch (tự cập nhật sản lượng thực tế của vụ mùa)</summary>
[ApiController]
[Route("api/harvest-records")]
[Produces("application/json")]
public class HarvestRecordsController(IHarvestRecordService harvests) : ControllerBase
{
    /// <summary>Danh sách bản ghi thu hoạch có phân trang (lọc theo nông trại, vụ mùa, khoảng thời gian)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<HarvestRecord>>> GetAll([FromQuery] HarvestQuery query, CancellationToken ct) =>
        Ok(await harvests.GetPagedAsync(query, ct));

    /// <summary>Chi tiết một lô thu hoạch theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<HarvestRecord>> GetById(int id, CancellationToken ct) => Ok(await harvests.GetByIdAsync(id, ct));

    /// <summary>Xuất nhật ký thu hoạch ra CSV</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    public async Task<IActionResult> Export([FromQuery] HarvestQuery query, CancellationToken ct)
    {
        query.Page = 1;
        query.PageSize = 100_000;
        var page = await harvests.GetPagedAsync(query, ct, maxPageSize: 100_000);
        var csv = CsvExport.Build(page.Items,
            ("HarvestDate", h => h.HarvestDate), ("PlantingSeasonId", h => h.PlantingSeasonId), ("QuantityKg", h => h.QuantityKg),
            ("QualityGrade", h => h.QualityGrade), ("UnitPrice", h => h.UnitPrice),
            ("Revenue", h => h.QuantityKg * (h.UnitPrice ?? 0)), ("HarvestedBy", h => h.HarvestedBy), ("Notes", h => h.Notes));
        return File(csv, "text/csv; charset=utf-8", $"harvest-{DateTime.UtcNow:yyyyMMddHHmm}.csv");
    }

    /// <summary>Ghi nhận lô thu hoạch mới (tự động cộng sản lượng thực tế cho vụ mùa)</summary>
    [HttpPost]
    public async Task<ActionResult<HarvestRecord>> Create(CreateHarvestRecordDto dto, CancellationToken ct)
    {
        var record = await harvests.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = record.Id }, record);
    }

    /// <summary>Cập nhật thông tin lô thu hoạch</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<HarvestRecord>> Update(int id, UpdateHarvestRecordDto dto, CancellationToken ct) =>
        Ok(await harvests.UpdateAsync(id, dto, ct));

    /// <summary>Xóa lô thu hoạch</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await harvests.DeleteAsync(id, ct);
        return NoContent();
    }
}
