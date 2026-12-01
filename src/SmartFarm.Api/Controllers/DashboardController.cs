using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Bảng điều khiển &amp; báo cáo</summary>
[ApiController]
[Route("api/dashboard")]
[Produces("application/json")]
public class DashboardController(IDashboardService dashboard) : ControllerBase
{
    /// <summary>Tổng quan toàn hệ thống (hoặc 1 nông trại)</summary>
    [HttpGet("overview")]
    public async Task<ActionResult<DashboardOverviewDto>> Overview([FromQuery] int? farmId, CancellationToken ct) =>
        Ok(await dashboard.GetOverviewAsync(farmId, ct));

    /// <summary>Báo cáo sản lượng / doanh thu theo cây trồng và theo tháng</summary>
    [HttpGet("harvest-report")]
    public async Task<ActionResult<HarvestReportDto>> HarvestReport([FromQuery] HarvestReportQuery query, CancellationToken ct) =>
        Ok(await dashboard.GetHarvestReportAsync(query, ct));
}
