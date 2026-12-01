using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using DemoDotNet.Data;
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
        var apiKey = (await ReadAsync(created)).GetProperty("apiKey").GetString()!;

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
    }

    [Fact]
    public async Task Image_can_be_uploaded_listed_downloaded_and_deleted()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "Img Farm", location = "Test", areaM2 = 1000 }));
        var farmId = farm.GetProperty("id").GetInt32();

        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 1, 2, 3, 4];
        using var form = new MultipartFormDataContent
        {
            { new StringContent("Farm"), "ownerType" },
            { new StringContent(farmId.ToString()), "ownerId" },
            { new StringContent("Cổng nông trại"), "caption" }
        };
        var file = new ByteArrayContent(png);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "cong.png");

        var upload = await client.PostAsync("/api/images", form);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var image = await ReadAsync(upload);
        var url = image.GetProperty("url").GetString()!;
        Assert.StartsWith("/uploads/", url);
        Assert.EndsWith(".png", url);
        Assert.Equal("Cổng nông trại", image.GetProperty("caption").GetString());

        var list = await ReadAsync(await client.GetAsync($"/api/images?ownerType=Farm&ownerId={farmId}"));
        Assert.Equal(1, list.GetArrayLength());

        // Ảnh được phục vụ trực tiếp, không cần token (để dùng được trong thẻ <img>)
        var download = await factory.CreateClient().GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("image/png", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal(png, await download.Content.ReadAsByteArrayAsync());

        var delete = await client.DeleteAsync($"/api/images/{image.GetProperty("id").GetInt32()}");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateClient().GetAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Upload_rejects_files_that_are_not_images()
    {
        var client = await AdminClientAsync();
        var farm = await ReadAsync(await client.PostAsJsonAsync("/api/farms", new { name = "Bad Img Farm", location = "Test", areaM2 = 10 }));

        using var form = new MultipartFormDataContent
        {
            { new StringContent("Farm"), "ownerType" },
            { new StringContent(farm.GetProperty("id").GetInt32().ToString()), "ownerId" }
        };
        var file = new ByteArrayContent("<script>alert(1)</script>"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png"); // giả mạo Content-Type
        form.Add(file, "file", "evil.png");

        var r = await client.PostAsync("/api/images", form);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }
}
