using SmartFarm.Api.DTOs;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Báo cáo sản xuất theo tháng / năm: sản lượng, doanh thu, chi phí, lợi nhuận (JSON, Excel, PDF)</summary>
[ApiController]
[Route("api/reports")]
[Produces("application/json")]
public class ReportsController(IReportService reports) : ControllerBase
{
    /// <summary>Báo cáo sản xuất dạng JSON (?year=2026&amp;month=12&amp;farmId=1; bỏ month = cả năm)</summary>
    [HttpGet("production")]
    public async Task<ActionResult<ProductionReportDto>> Production([FromQuery] ProductionReportQuery query, CancellationToken ct) =>
        Ok(await reports.GetProductionReportAsync(query, ct));

    /// <summary>Tải báo cáo sản xuất dạng Excel (.xlsx)</summary>
    [HttpGet("production/excel")]
    [Produces("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")]
    public async Task<IActionResult> ProductionExcel([FromQuery] ProductionReportQuery query, CancellationToken ct)
    {
        var report = await reports.GetProductionReportAsync(query, ct);
        return File(ExcelReportWriter.Write(report),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", FileName(query, "xlsx"));
    }

    /// <summary>Tải báo cáo sản xuất dạng PDF</summary>
    [HttpGet("production/pdf")]
    [Produces("application/pdf")]
    public async Task<IActionResult> ProductionPdf([FromQuery] ProductionReportQuery query, CancellationToken ct)
    {
        var report = await reports.GetProductionReportAsync(query, ct);
        return File(PdfReportWriter.Write(report), "application/pdf", FileName(query, "pdf"));
    }

    private static string FileName(ProductionReportQuery q, string ext) =>
        $"bao-cao-san-xuat-{q.Year}{(q.Month.HasValue ? $"-{q.Month:00}" : "")}{(q.FarmId.HasValue ? $"-farm{q.FarmId}" : "")}.{ext}";
}
