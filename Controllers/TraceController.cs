using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Unicode;
using DemoDotNet.Common;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace DemoDotNet.Controllers;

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

/// <summary>Trang truy xuất nguồn gốc công khai: người mua quét QR là xem được, không cần đăng nhập</summary>
[ApiController]
[AllowAnonymous]
[EnableRateLimiting("public")]
public class TraceController(ITraceabilityService trace, IOptions<SmartFarmOptions> farmOptions) : ControllerBase
{
    private static readonly CultureInfo Vi = CultureInfo.GetCultureInfo("vi-VN");

    /// <summary>Thông tin truy xuất dạng JSON (dùng cho app / web riêng)</summary>
    [HttpGet("api/trace/{code}")]
    [Produces("application/json")]
    public async Task<ActionResult<TraceDto>> Get(string code, CancellationToken ct) =>
        Ok(await trace.GetPublicAsync(code, ct));

    /// <summary>Trang HTML hiển thị khi quét mã QR</summary>
    [HttpGet("trace/{code}")]
    [ApiExplorerSettings(IgnoreApi = true)]
    public async Task<IActionResult> Page(string code, CancellationToken ct)
    {
        Response.Headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'";
        Response.Headers.CacheControl = "public, max-age=300";
        try
        {
            var dto = await trace.GetPublicAsync(code, ct);
            return Content(Render(dto, farmOptions.Value.GetTimeZone()), "text/html; charset=utf-8");
        }
        catch (NotFoundException)
        {
            Response.StatusCode = StatusCodes.Status404NotFound;
            return Content(Layout("Không tìm thấy", "<p class=\"muted\">Mã truy xuất không tồn tại hoặc đã bị xóa.</p>"),
                "text/html; charset=utf-8");
        }
    }

    // Mã hóa HTML nhưng giữ nguyên chữ tiếng Việt có dấu
    private static readonly HtmlEncoder Html = HtmlEncoder.Create(UnicodeRanges.All);

    private static string E(string? s) => Html.Encode(s ?? string.Empty);

    private static string Render(TraceDto t, TimeZoneInfo tz)
    {
        string Date(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(utc, tz).ToString("dd/MM/yyyy", Vi);
        var zoneType = t.ZoneType switch
        {
            ZoneType.OpenField => "Ngoài trời",
            ZoneType.Greenhouse => "Nhà kính / nhà màng",
            ZoneType.Hydroponic => "Thủy canh",
            ZoneType.VerticalFarm => "Canh tác thẳng đứng",
            _ => ""
        };

        var sb = new StringBuilder();
        sb.Append($"<p class=\"muted\">Mã truy xuất: <b>{E(t.Code.ToUpperInvariant())}</b></p>");
        sb.Append("<div class=\"card\"><dl>");
        void Row(string k, string v) => sb.Append($"<dt>{E(k)}</dt><dd>{v}</dd>");
        Row("Sản phẩm", E(t.ProductName) + (t.ProductCategory is null ? "" : $" <span class=\"muted\">({E(t.ProductCategory)})</span>"));
        Row("Nông trại", E(t.FarmName));
        Row("Địa chỉ", E(t.FarmLocation));
        Row("Khu vực trồng", E(t.ZoneName) + (zoneType == "" ? "" : $" – {E(zoneType)}"));
        Row("Vụ mùa", E(t.SeasonCode) + $" (bắt đầu {Date(t.SeasonStartDate)})");
        Row("Ngày thu hoạch", Date(t.HarvestDate));
        Row("Khối lượng lô", E(t.QuantityKg.ToString("N2", Vi)) + " kg");
        Row("Phân loại", E(t.QualityGrade));
        sb.Append("</dl></div>");

        sb.Append("<h2>Nhật ký canh tác</h2>");
        if (t.Activities.Count == 0)
            sb.Append("<p class=\"muted\">Chưa có nhật ký.</p>");
        else
        {
            sb.Append("<ol class=\"timeline\">");
            foreach (var a in t.Activities)
            {
                var detail = string.Join(" ", new[]
                {
                    a.Material,
                    a.Quantity.HasValue ? $"{a.Quantity.Value.ToString("0.##", Vi)} {a.Unit}".Trim() : null
                }.Where(x => !string.IsNullOrWhiteSpace(x)));
                sb.Append($"<li><span class=\"date\">{Date(a.PerformedAt)}</span> <b>{E(a.Label)}</b>");
                if (detail.Length > 0) sb.Append($"<br><span class=\"muted\">{E(detail)}</span>");
                sb.Append("</li>");
            }
            sb.Append("</ol>");
        }

        if (t.Images.Count > 0)
        {
            sb.Append("<h2>Hình ảnh</h2><div class=\"gallery\">");
            foreach (var img in t.Images)
                sb.Append($"<figure><img src=\"{E(img.Url)}\" alt=\"{E(img.Caption ?? t.ProductName)}\" loading=\"lazy\">" +
                          (img.Caption is null ? "" : $"<figcaption>{E(img.Caption)}</figcaption>") + "</figure>");
            sb.Append("</div>");
        }

        return Layout($"{t.ProductName} – {t.FarmName}", sb.ToString());
    }

    private static string Layout(string title, string body) => $$"""
        <!doctype html>
        <html lang="vi">
        <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>{{E(title)}} · Truy xuất nguồn gốc</title>
        <style>
        :root { --green:#2e7d32; --bg:#f6f8f6; --card:#fff; --text:#1c2b1e; --muted:#5f6f62; --line:#dfe7e0; }
        @media (prefers-color-scheme: dark) { :root { --bg:#111612; --card:#1a211b; --text:#e6efe7; --muted:#9db0a0; --line:#2c372d; --green:#66bb6a; } }
        * { box-sizing:border-box; }
        body { margin:0; font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
        main { max-width:720px; margin:0 auto; padding:16px; }
        header { background:var(--green); color:#fff; padding:20px 16px; }
        header div { max-width:720px; margin:0 auto; }
        header small { opacity:.85; letter-spacing:.04em; text-transform:uppercase; font-size:12px; }
        h1 { margin:4px 0 0; font-size:22px; }
        h2 { font-size:17px; margin:24px 0 8px; color:var(--green); }
        .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 16px; }
        dl { display:grid; grid-template-columns:max-content 1fr; gap:6px 16px; margin:0; }
        dt { color:var(--muted); } dd { margin:0; font-weight:500; overflow-wrap:anywhere; }
        .muted { color:var(--muted); }
        .timeline { list-style:none; padding:0; margin:0; border-left:2px solid var(--green); }
        .timeline li { padding:6px 0 10px 14px; position:relative; }
        .timeline li::before { content:""; position:absolute; left:-6px; top:12px; width:10px; height:10px; border-radius:50%; background:var(--green); }
        .date { font-variant-numeric:tabular-nums; color:var(--muted); margin-right:6px; }
        .gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; }
        figure { margin:0; } img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:8px; display:block; }
        figcaption { font-size:13px; color:var(--muted); margin-top:4px; }
        footer { text-align:center; font-size:12px; color:var(--muted); padding:24px 16px; }
        @media (max-width:420px) { dl { grid-template-columns:1fr; gap:0; } dd { margin-bottom:8px; } }
        </style>
        </head>
        <body>
        <header><div><small>Truy xuất nguồn gốc</small><h1>{{E(title)}}</h1></div></header>
        <main>{{body}}</main>
        <footer>Thông tin do nông trại cung cấp qua hệ thống Smart Farm</footer>
        </body>
        </html>
        """;
}
