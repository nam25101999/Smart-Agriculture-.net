using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using SmartFarm.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace SmartFarm.Tests;

/// <summary>Chạy toàn bộ pipeline HTTP (auth, rate limit, middleware, controller) với CSDL InMemory</summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    public const string AdminEmail = "root@smartfarm.test";
    public const string AdminPassword = "RootPassword123";
    private readonly string _dbName = Guid.NewGuid().ToString();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("SmartFarm:EnableBackgroundJobs", "false");
        builder.UseSetting("SmartFarm:SeedDemoData", "false");
        builder.UseSetting("Bootstrap:AdminEmail", AdminEmail);
        builder.UseSetting("Bootstrap:AdminPassword", AdminPassword);
        builder.UseSetting("RateLimit:AuthPerMinute", "1000");
        builder.UseSetting("JwtSettings:Secret", "integration-test-secret-key-0123456789abcdef");
        builder.UseSetting("Uploads:RootPath", Path.Combine(Path.GetTempPath(), "smartfarm-it-uploads", _dbName));

        builder.ConfigureServices(services =>
        {
            foreach (var d in services.Where(d =>
                         d.ServiceType == typeof(DbContextOptions<AppDbContext>) ||
                         d.ServiceType == typeof(DbContextOptions) ||
                         (d.ServiceType.IsGenericType && d.ServiceType.GetGenericTypeDefinition() == typeof(IDbContextOptionsConfiguration<>)))
                         .ToList())
                services.Remove(d);
            services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(_dbName));
        });
    }
}

public class ApiIntegrationTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private async Task<HttpClient> AdminClientAsync()
    {
        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login",
            new { email = ApiFactory.AdminEmail, password = ApiFactory.AdminPassword });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage r) =>
        await r.Content.ReadFromJsonAsync<JsonElement>(Json);

    [Fact]
    public async Task Health_is_public_and_api_requires_auth_and_security_headers_are_set()
    {
        var client = factory.CreateClient();
        var live = await client.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal("nosniff", live.Headers.GetValues("X-Content-Type-Options").Single());

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/farms")).StatusCode);
    }

    [Fact]
    public async Task Bootstrap_admin_can_log_in_and_manage_users()
    {
        var client = await AdminClientAsync();
        var users = await client.GetAsync("/api/users");
        Assert.Equal(HttpStatusCode.OK, users.StatusCode);
        Assert.True((await ReadAsync(users)).GetProperty("totalCount").GetInt32() >= 1);
    }

    [Fact]
    public async Task Weak_password_is_rejected_with_400()
    {
        var r = await factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new { fullName = "Weak", email = "weak@test.vn", password = "abcdefgh" });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Account_is_locked_after_repeated_failed_logins()
    {
        var client = factory.CreateClient();
        await client.PostAsJsonAsync("/api/auth/register",
            new { fullName = "Lock", email = "lock@test.vn", password = "Password123" });

        for (var i = 0; i < 5; i++)
            await client.PostAsJsonAsync("/api/auth/login", new { email = "lock@test.vn", password = "Wrong12345" });

        var correct = await client.PostAsJsonAsync("/api/auth/login", new { email = "lock@test.vn", password = "Password123" });
        Assert.Equal(HttpStatusCode.Unauthorized, correct.StatusCode);
        Assert.Contains("tạm khóa", (await ReadAsync(correct)).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Forgot_password_never_reveals_whether_email_exists()
    {
        var r = await factory.CreateClient().PostAsJsonAsync("/api/auth/forgot-password", new { email = "nobody@test.vn" });
        Assert.Equal(HttpStatusCode.Accepted, r.StatusCode);
    }

    [Fact]
    public async Task Device_flow_end_to_end_register_send_telemetry_and_export_csv()
    {
        var client = await AdminClientAsync();

        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "IT Farm", location = "Test", areaM2 = 1000 }));
        var zone = await ReadAsync(await client.PostAsJsonAsync("/api/zones",
            new { farmId = farm.GetProperty("id").GetInt32(), name = "IT Zone", areaM2 = 100 }));
        var created = await client.PostAsJsonAsync("/api/iot-devices",
            new { zoneId = zone.GetProperty("id").GetInt32(), deviceCode = "it-esp32", name = "ESP32" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var createdBody = await ReadAsync(created);
        var apiKey = createdBody.GetProperty("apiKey").GetString()!;

        var device = factory.CreateClient();
        device.DefaultRequestHeaders.Add("X-Device-Code", "IT-ESP32");

        device.DefaultRequestHeaders.Add("X-Device-Key", "wrong");
        var denied = await device.PostAsJsonAsync("/api/device-gateway/telemetry", new { temperature = 25, humidity = 70, soilMoisture = 60 });
        Assert.Equal(HttpStatusCode.Unauthorized, denied.StatusCode);

        device.DefaultRequestHeaders.Remove("X-Device-Key");
        device.DefaultRequestHeaders.Add("X-Device-Key", apiKey);
        var ok = await device.PostAsJsonAsync("/api/device-gateway/telemetry", new { temperature = 25, humidity = 70, soilMoisture = 60 });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);

        var csv = await client.GetAsync($"/api/sensor-data/export?zoneId={zone.GetProperty("id").GetInt32()}");
        Assert.Equal("text/csv", csv.Content.Headers.ContentType?.MediaType);
        var bytes = await csv.Content.ReadAsByteArrayAsync();
        Assert.Equal(0xEF, bytes[0]); // UTF-8 BOM
        Assert.Contains("IT-ESP32", System.Text.Encoding.UTF8.GetString(bytes));

        // Xoá dữ liệu: số đo biến mất, thiết bị về Offline
        var farmId = farm.GetProperty("id").GetInt32();
        var reset = await ReadAsync(await client.PostAsync($"/api/iot-devices/reset-data?farmId={farmId}", null));
        Assert.Equal(1, reset.GetProperty("sensorDataDeleted").GetInt32());
        Assert.Equal(1, reset.GetProperty("devicesReset").GetInt32());
        var after = await client.GetStringAsync($"/api/sensor-data/export?zoneId={zone.GetProperty("id").GetInt32()}");
        Assert.DoesNotContain("IT-ESP32", after);
        var dev = await ReadAsync(await client.GetAsync($"/api/iot-devices/{createdBody.GetProperty("device").GetProperty("id").GetInt32()}"));
        Assert.Equal(JsonValueKind.Null, dev.GetProperty("lastPingAt").ValueKind);
    }

    private static MultipartFormDataContent UploadForm(string ownerType, int ownerId, byte[] content, string fileName,
        string contentType, string? caption = null)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent(ownerType), "ownerType" },
            { new StringContent(ownerId.ToString()), "ownerId" }
        };
        if (caption != null) form.Add(new StringContent(caption), "caption");
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(file, "file", fileName);
        return form;
    }

    [Fact]
    public async Task Image_can_be_uploaded_listed_viewed_and_deleted()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "Img Farm", location = "Test", areaM2 = 1000 }));
        var farmId = farm.GetProperty("id").GetInt32();

        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 1, 2, 3, 4];
        using var form = UploadForm("Farm", farmId, png, "cong.png", "image/png", "Cổng nông trại");

        var upload = await client.PostAsync("/api/files", form);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var file = await ReadAsync(upload);
        var url = file.GetProperty("url").GetString()!;
        Assert.StartsWith("/uploads/", url);
        Assert.EndsWith(".png", url);
        Assert.Equal("Image", file.GetProperty("kind").GetString());
        Assert.Equal("Cổng nông trại", file.GetProperty("caption").GetString());

        var images = await ReadAsync(await client.GetAsync($"/api/files?ownerType=Farm&ownerId={farmId}&kind=Image"));
        Assert.Equal(1, images.GetArrayLength());
        var docs = await ReadAsync(await client.GetAsync($"/api/files?ownerType=Farm&ownerId={farmId}&kind=Document"));
        Assert.Equal(0, docs.GetArrayLength());

        // Ảnh được phục vụ trực tiếp, không cần token (để dùng được trong thẻ <img>) và hiển thị inline
        var view = await factory.CreateClient().GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, view.StatusCode);
        Assert.Equal("image/png", view.Content.Headers.ContentType?.MediaType);
        Assert.Null(view.Content.Headers.ContentDisposition);
        Assert.Equal(png, await view.Content.ReadAsByteArrayAsync());

        var delete = await client.DeleteAsync($"/api/files/{file.GetProperty("id").GetInt32()}");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateClient().GetAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Document_is_forced_to_download_and_keeps_original_name()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "Doc Farm", location = "Test", areaM2 = 1000 }));
        var farmId = farm.GetProperty("id").GetInt32();

        var pdf = "%PDF-1.4\n%test\n"u8.ToArray();
        using var form = UploadForm("Farm", farmId, pdf, "hop-dong.pdf", "application/pdf");
        var upload = await client.PostAsync("/api/files", form);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var file = await ReadAsync(upload);
        Assert.Equal("Document", file.GetProperty("kind").GetString());
        Assert.Equal("application/pdf", file.GetProperty("contentType").GetString());

        var publicCopy = await factory.CreateClient().GetAsync(file.GetProperty("url").GetString());
        Assert.Equal("attachment", publicCopy.Content.Headers.ContentDisposition?.DispositionType);

        var download = await client.GetAsync(file.GetProperty("downloadUrl").GetString());
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("hop-dong.pdf", download.Content.Headers.ContentDisposition?.FileNameStar
                                     ?? download.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        Assert.Equal(pdf, await download.Content.ReadAsByteArrayAsync());

        // Tải về qua API cần đăng nhập
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await factory.CreateClient().GetAsync(file.GetProperty("downloadUrl").GetString())).StatusCode);
    }

    [Fact]
    public async Task Upload_rejects_html_disguised_as_image()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "Bad File Farm", location = "Test", areaM2 = 10 }));

        using var form = UploadForm("Farm", farm.GetProperty("id").GetInt32(),
            "<script>alert(1)</script>"u8.ToArray(), "evil.png", "image/png");
        var r = await client.PostAsync("/api/files", form);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Reports_audit_and_public_traceability_work_over_http()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms",
            new { name = "Trace Farm", location = "Lâm Đồng", areaM2 = 1000, latitude = 11.94, longitude = 108.45 }));
        Assert.Equal(11.94m, farm.GetProperty("latitude").GetDecimal());
        var zone = await ReadAsync(await client.PostAsJsonAsync("/api/zones",
            new { farmId = farm.GetProperty("id").GetInt32(), name = "Luống <b>1</b>", areaM2 = 100, zoneType = "OpenField" }));
        var crop = await ReadAsync(await client.PostAsJsonAsync("/api/crops",
            new { name = "Dâu tây IT", optimalTempMin = 15, optimalTempMax = 25, optimalHumidityMin = 60, optimalHumidityMax = 80 }));
        var season = await ReadAsync(await client.PostAsJsonAsync("/api/planting-seasons",
            new { zoneId = zone.GetProperty("id").GetInt32(), cropId = crop.GetProperty("id").GetInt32(),
                  startDate = DateTime.UtcNow.AddDays(-60), status = "Growing" }));
        var harvest = await ReadAsync(await client.PostAsJsonAsync("/api/harvest-records",
            new { plantingSeasonId = season.GetProperty("id").GetInt32(), harvestDate = DateTime.UtcNow,
                  quantityKg = 25, qualityGrade = "Loại 1", unitPrice = 120000 }));
        var harvestId = harvest.GetProperty("id").GetInt32();

        // Link + QR
        var link = await ReadAsync(await client.GetAsync($"/api/harvest-records/{harvestId}/trace"));
        var publicUrl = new Uri(link.GetProperty("publicUrl").GetString()!);
        Assert.StartsWith("/trace/", publicUrl.AbsolutePath);
        var qr = await client.GetAsync($"/api/harvest-records/{harvestId}/qr");
        Assert.Equal("image/png", qr.Content.Headers.ContentType?.MediaType);

        // Trang công khai: không cần đăng nhập, HTML được mã hóa an toàn, không lộ giá
        var anonymous = factory.CreateClient();
        var page = await anonymous.GetAsync(publicUrl.AbsolutePath);
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        Assert.Equal("text/html", page.Content.Headers.ContentType?.MediaType);
        var html = await page.Content.ReadAsStringAsync();
        Assert.Contains("Dâu tây IT", html);
        Assert.Contains("Luống &lt;b&gt;1&lt;/b&gt;", html);
        Assert.DoesNotContain("120", html.Replace("1200", "")); // không có đơn giá
        Assert.Contains("default-src 'none'", page.Headers.GetValues("Content-Security-Policy").Single());
        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync("/trace/abcdefghjk")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await anonymous.GetAsync("/api/trace/" + publicUrl.Segments[^1])).StatusCode);

        // Báo cáo Excel / PDF
        var year = DateTime.UtcNow.Year;
        var xlsx = await client.GetAsync($"/api/reports/production/excel?year={year}");
        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xlsx.Content.Headers.ContentType?.MediaType);
        var pdf = await client.GetAsync($"/api/reports/production/pdf?year={year}&farmId={farm.GetProperty("id").GetInt32()}");
        Assert.Equal("application/pdf", pdf.Content.Headers.ContentType?.MediaType);

        // Nhật ký thao tác: Admin xem được việc tạo nông trại
        var audit = await ReadAsync(await client.GetAsync($"/api/audit-logs?entityType=Farm&entityId={farm.GetProperty("id").GetInt32()}"));
        var item = audit.GetProperty("items")[0];
        Assert.Equal("Create", item.GetProperty("action").GetString());
        Assert.Equal(JsonValueKind.Number, item.GetProperty("userId").ValueKind);

        // Farmer không được xem nhật ký thao tác
        var farmer = factory.CreateClient();
        await farmer.PostAsJsonAsync("/api/auth/register", new { fullName = "Audit Farmer", email = "auditf@test.vn", password = "Password123" });
        var login = await ReadAsync(await farmer.PostAsJsonAsync("/api/auth/login", new { email = "auditf@test.vn", password = "Password123" }));
        farmer.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await farmer.GetAsync("/api/audit-logs")).StatusCode);
    }

    [Fact]
    public async Task Out_of_range_paging_is_rejected_with_400_instead_of_crashing()
    {
        var client = await AdminClientAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/farms?page=2147483647&pageSize=500")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/farms?pageSize=0")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/sensor-data/feed?cursor=xyz")).StatusCode);

        var page = await ReadAsync(await client.GetAsync("/api/farms?page=1&pageSize=1"));
        Assert.True(page.TryGetProperty("hasNextPage", out _));
        var feed = await client.GetAsync("/api/sensor-data/feed?limit=5");
        Assert.Equal(HttpStatusCode.OK, feed.StatusCode);
    }
}
