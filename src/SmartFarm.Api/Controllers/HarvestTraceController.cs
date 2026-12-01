using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Unicode;
using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Controllers;

/// <summary>Tạo mã QR truy xuất nguồn gốc cho lô thu hoạch (cần đăng nhập)</summary>
[ApiController]
[Route("api/harvest-records")]
[Produces("application/json")]
public class HarvestTraceController(ITraceabilityService trace, IOptions<TraceabilityOptions> options) : ControllerBase
{
    /// <summary>Lấy mã truy xuất, đường dẫn công khai và đường dẫn ảnh QR của lô thu hoạch</summary>
    [HttpGet("{id:int}/trace")]
    public async Task<ActionResult<TraceLinkDto>> Link(int id, CancellationToken ct)
    {
        var code = await trace.EnsureCodeAsync(id, ct);
        return Ok(new TraceLinkDto
        {
            HarvestRecordId = id,
            Code = code,
            PublicUrl = PublicUrl(code),
            QrImageUrl = $"/api/harvest-records/{id}/qr"
        });
    }

    /// <summary>Ảnh mã QR (PNG) để in tem dán lên sản phẩm. size = số pixel mỗi ô (2–40, mặc định 10)</summary>
    [HttpGet("{id:int}/qr")]
    [Produces("image/png")]
    public async Task<IActionResult> Qr(int id, [FromQuery] int size = 10, CancellationToken ct = default)
    {
        var code = await trace.EnsureCodeAsync(id, ct);
        return File(TraceabilityService.QrPng(PublicUrl(code), size), "image/png", $"qr-{code}.png");
    }

    private string PublicUrl(string code)
    {
        var baseUrl = options.Value.PublicBaseUrl;
        if (string.IsNullOrWhiteSpace(baseUrl)) baseUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
        return $"{baseUrl.TrimEnd('/')}/trace/{code}";
    }
}
