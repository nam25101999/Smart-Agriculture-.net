using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Nhật ký thao tác: ai đã bật bơm, sửa ngưỡng, xóa dữ liệu... (chỉ Admin / Manager)</summary>
[ApiController]
[Route("api/audit-logs")]
[Produces("application/json")]
[Authorize(Roles = Roles.AdminOrManager)]
public class AuditLogsController(IAuditLogService audit) : ControllerBase
{
    /// <summary>Danh sách nhật ký thao tác có phân trang (lọc theo người dùng, loại đối tượng, hành động, thời gian)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<AuditLog>>> GetAll([FromQuery] AuditLogQuery query, CancellationToken ct) =>
        Ok(await audit.GetPagedAsync(query, ct));

    /// <summary>Xuất nhật ký thao tác ra CSV</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    public async Task<IActionResult> Export([FromQuery] AuditLogQuery query, CancellationToken ct)
    {
        query.Page = 1;
        query.PageSize = 100_000;
        var page = await audit.GetPagedAsync(query, ct, maxPageSize: 100_000);
        var csv = CsvExport.Build(page.Items,
            ("CreatedAt", a => a.CreatedAt), ("UserId", a => a.UserId), ("UserName", a => a.UserName),
            ("Action", a => a.Action), ("EntityType", a => a.EntityType), ("EntityId", a => a.EntityId),
            ("Changes", a => a.Changes), ("IpAddress", a => a.IpAddress));
        return File(csv, "text/csv; charset=utf-8", $"audit-{DateTime.UtcNow:yyyyMMddHHmm}.csv");
    }
}
