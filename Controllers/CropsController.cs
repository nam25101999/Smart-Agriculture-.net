using DemoDotNet.Common;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>Danh mục giống cây trồng và ngưỡng môi trường tối ưu (Admin/Manager quản lý)</summary>
[ApiController]
[Route("api/crops")]
[Produces("application/json")]
public class CropsController(ICropService crops) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<Crop>>> GetAll([FromQuery] string? search, [FromQuery] string? category, CancellationToken ct) =>
        Ok(await crops.GetAllAsync(search, category, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Crop>> GetById(int id, CancellationToken ct) => Ok(await crops.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Create(CreateCropDto dto, CancellationToken ct)
    {
        var crop = await crops.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = crop.Id }, crop);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<ActionResult<Crop>> Update(int id, UpdateCropDto dto, CancellationToken ct) =>
        Ok(await crops.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.AdminOrManager)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await crops.DeleteAsync(id, ct);
        return NoContent();
    }
}

/// <summary>Quản lý vụ mùa (vòng đời: Planned → Growing → Harvesting → Completed / Failed)</summary>
[ApiController]
[Route("api/planting-seasons")]
[Produces("application/json")]
public class PlantingSeasonsController(IPlantingSeasonService seasons) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<PlantingSeason>>> GetAll([FromQuery] SeasonQuery query, CancellationToken ct) =>
        Ok(await seasons.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PlantingSeason>> GetById(int id, CancellationToken ct) => Ok(await seasons.GetByIdAsync(id, ct));

    /// <summary>Báo cáo vụ mùa: tiến độ, năng suất, doanh thu, chi phí, lợi nhuận</summary>
    [HttpGet("{id:int}/summary")]
    public async Task<ActionResult<SeasonSummaryDto>> Summary(int id, CancellationToken ct) =>
        Ok(await seasons.GetSummaryAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<PlantingSeason>> Create(CreatePlantingSeasonDto dto, CancellationToken ct)
    {
        var season = await seasons.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = season.Id }, season);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PlantingSeason>> Update(int id, UpdatePlantingSeasonDto dto, CancellationToken ct) =>
        Ok(await seasons.UpdateAsync(id, dto, ct));

    /// <summary>Chuyển trạng thái vụ mùa</summary>
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<PlantingSeason>> ChangeStatus(int id, UpdateSeasonStatusDto dto, CancellationToken ct) =>
        Ok(await seasons.ChangeStatusAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await seasons.DeleteAsync(id, ct);
        return NoContent();
    }
}

/// <summary>Nhật ký thu hoạch (tự cập nhật sản lượng thực tế của vụ mùa)</summary>
[ApiController]
[Route("api/harvest-records")]
[Produces("application/json")]
public class HarvestRecordsController(IHarvestRecordService harvests) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<HarvestRecord>>> GetAll([FromQuery] HarvestQuery query, CancellationToken ct) =>
        Ok(await harvests.GetPagedAsync(query, ct));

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

    [HttpPost]
    public async Task<ActionResult<HarvestRecord>> Create(CreateHarvestRecordDto dto, CancellationToken ct)
    {
        var record = await harvests.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = record.Id }, record);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<HarvestRecord>> Update(int id, UpdateHarvestRecordDto dto, CancellationToken ct) =>
        Ok(await harvests.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await harvests.DeleteAsync(id, ct);
        return NoContent();
    }
}

/// <summary>Nhật ký canh tác: bón phân, phun thuốc, làm cỏ... (truy xuất nguồn gốc &amp; chi phí)</summary>
[ApiController]
[Route("api/farm-activities")]
[Produces("application/json")]
public class FarmActivitiesController(IFarmActivityService activities) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<FarmActivity>>> GetAll([FromQuery] ActivityQuery query, CancellationToken ct) =>
        Ok(await activities.GetPagedAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FarmActivity>> GetById(int id, CancellationToken ct) => Ok(await activities.GetByIdAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<FarmActivity>> Create(CreateFarmActivityDto dto, CancellationToken ct)
    {
        var activity = await activities.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = activity.Id }, activity);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<FarmActivity>> Update(int id, CreateFarmActivityDto dto, CancellationToken ct) =>
        Ok(await activities.UpdateAsync(id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await activities.DeleteAsync(id, ct);
        return NoContent();
    }
}
