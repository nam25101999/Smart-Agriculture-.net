using System.Reflection;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using SmartFarm.Api.BackgroundJobs;
using SmartFarm.Api.Common;
using SmartFarm.Api.Controllers;
using SmartFarm.Api.Data;
using SmartFarm.Api.Hubs;
using SmartFarm.Api.Jwt;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// ---------- Logging: JSON một dòng cho production (dễ gom bằng Loki/ELK/Seq) ----------
if (config.GetValue("Logging:Json", false))
{
    builder.Logging.ClearProviders();
    builder.Logging.AddJsonConsole(o => o.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ ");
}

// ---------- Cấu hình ----------
builder.Services.Configure<SmartFarmOptions>(config.GetSection(SmartFarmOptions.SectionName));
builder.Services.Configure<SecurityOptions>(config.GetSection(SecurityOptions.SectionName));
builder.Services.Configure<GoogleAuthOptions>(config.GetSection(GoogleAuthOptions.SectionName));
builder.Services.Configure<SmtpOptions>(config.GetSection(SmtpOptions.SectionName));
builder.Services.Configure<TelegramOptions>(config.GetSection(TelegramOptions.SectionName));
builder.Services.Configure<ExpoPushOptions>(config.GetSection(ExpoPushOptions.SectionName));
builder.Services.Configure<UploadOptions>(config.GetSection(UploadOptions.SectionName));
builder.Services.Configure<WeatherOptions>(config.GetSection(WeatherOptions.SectionName));
builder.Services.Configure<TraceabilityOptions>(config.GetSection(TraceabilityOptions.SectionName));
// Thư mục ảnh tương đối được tính theo thư mục gốc của ứng dụng
builder.Services.PostConfigure<UploadOptions>(o =>
    o.RootPath = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, o.RootPath)));

// ---------- MVC + JSON ----------
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddHttpContextAccessor();

// ---------- Swagger (kèm nút Authorize JWT) ----------
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Smart Farm API",
        Version = "v1",
        Description = "Backend nông nghiệp thông minh: quản lý nông trại, IoT, cảnh báo, tự động hóa tưới tiêu, vụ mùa và báo cáo."
    });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Dán access token nhận được từ /api/auth/login"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
    var xml = Path.Combine(AppContext.BaseDirectory, $"{Assembly.GetExecutingAssembly().GetName().Name}.xml");
    if (File.Exists(xml)) c.IncludeXmlComments(xml, includeControllerXmlComments: true);
});

// ---------- Xác thực / phân quyền ----------
if (!builder.Environment.IsDevelopment() && builder.Environment.EnvironmentName != "Testing" &&
    config["JwtSettings:Secret"]?.StartsWith("CHANGE-ME") == true)
    throw new InvalidOperationException("Hãy cấu hình JwtSettings__Secret (biến môi trường) trước khi chạy production");
builder.Services.AddJwtAuthentication(config);
builder.Services.AddScoped<ICurrentUser, CurrentUser>();

// ---------- CSDL ----------
// Database:Provider = "InMemory": chế độ demo không cần SQL Server (dữ liệu mất khi tắt ứng dụng, KHÔNG dùng cho production)
var useInMemoryDb = string.Equals(config["Database:Provider"], "InMemory", StringComparison.OrdinalIgnoreCase);
if (useInMemoryDb && builder.Environment.IsProduction())
    throw new InvalidOperationException("Database:Provider=InMemory chỉ dùng để demo, không được bật ở Production");
builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (useInMemoryDb) options.UseInMemoryDatabase("SmartFarmDemo");
    else options.UseSqlServer(config.GetConnectionString("DefaultConnection"), sql => sql.EnableRetryOnFailure(3));
});

// ---------- Nghiệp vụ ----------
builder.Services.AddSmartFarmServices();
builder.Services.AddSignalR();
builder.Services.AddSingleton<IRealtimeNotifier, SignalRNotifier>();

if (config.GetValue("SmartFarm:EnableBackgroundJobs", true))
{
    builder.Services.AddHostedService<IrrigationSchedulerWorker>();
    builder.Services.AddHostedService<DeviceMonitorWorker>();
    builder.Services.AddHostedService<NotificationWorker>();
}

// ---------- Giới hạn tần suất ----------
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    var authLimit = config.GetValue("RateLimit:AuthPerMinute", 10);
    var deviceLimit = config.GetValue("RateLimit:DevicePerMinute", 120);
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = authLimit, Window = TimeSpan.FromMinutes(1) }));
    // Trang truy xuất công khai: giới hạn theo IP
    var publicLimit = config.GetValue("RateLimit:PublicPerMinute", 60);
    o.AddPolicy("public", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = publicLimit, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("device", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Request.Headers[DeviceGatewayController.CodeHeader].ToString() is { Length: > 0 } code ? code : "anonymous",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = deviceLimit, Window = TimeSpan.FromMinutes(1) }));
});

// ---------- CORS (cho frontend web/mobile) ----------
var allowedOrigins = config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (allowedOrigins.Length > 0)
        p.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
}));

// ---------- Chạy sau reverse proxy (Nginx / Caddy / IIS) ----------
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    if (config.GetValue("ReverseProxy:TrustAll", false))
    {
        // Chỉ bật khi API KHÔNG mở trực tiếp ra Internet (chỉ proxy truy cập được)
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Clear();
    }
});

builder.Services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);

var app = builder.Build();

// ---------- Pipeline ----------
app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["X-Frame-Options"] = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    await next();
});

// ---------- Phục vụ file đã tải lên (tên ngẫu nhiên, chỉ chứa định dạng đã kiểm tra theo nội dung) ----------
var uploads = app.Services.GetRequiredService<IOptions<UploadOptions>>().Value;
Directory.CreateDirectory(uploads.RootPath);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads.RootPath),
    RequestPath = uploads.RequestPath,
    ServeUnknownFileTypes = false,
    OnPrepareResponse = ctx =>
    {
        // File không bao giờ bị ghi đè (mỗi lần tải lên một tên mới) => cache lâu
        ctx.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        ctx.Context.Response.Headers["Content-Security-Policy"] = "default-src 'none'";
        // Ảnh hiển thị trực tiếp; tài liệu (PDF, DOCX, CSV...) luôn tải về, không mở trong trình duyệt
        if (ctx.Context.Response.ContentType?.StartsWith("image/", StringComparison.OrdinalIgnoreCase) != true)
            ctx.Context.Response.Headers.ContentDisposition = "attachment";
    }
});
// File không tồn tại (đã xóa) => 404 thay vì rơi xuống pipeline xác thực (401)
app.Map(uploads.RequestPath, b => b.Run(ctx =>
{
    ctx.Response.StatusCode = StatusCodes.Status404NotFound;
    return Task.CompletedTask;
}));

// ---------- Giao diện web (React build vào wwwroot, xem frontend/) ----------
var hasWebUi = app.Environment.WebRootPath is { } webRoot && File.Exists(Path.Combine(webRoot, "index.html"));
if (hasWebUi)
{
    app.UseDefaultFiles(); // "/" => index.html
    app.UseStaticFiles(new StaticFileOptions
    {
        OnPrepareResponse = ctx =>
        {
            // File trong /assets có mã băm trong tên => cache lâu; index.html luôn lấy bản mới
            ctx.Context.Response.Headers.CacheControl = ctx.Context.Request.Path.StartsWithSegments("/assets")
                ? "public, max-age=31536000, immutable"
                : "no-cache";
        }
    });
}

if (app.Environment.IsDevelopment() || config.GetValue("Swagger:Enabled", false))
{
    app.UseSwagger();
    app.UseSwaggerUI(c => c.DocumentTitle = "Smart Farm API");
}

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    if (config.GetValue("Https:Redirect", false)) app.UseHttpsRedirection();
}

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<FarmHub>("/hubs/farm");

// Mọi đường dẫn còn lại (trừ API, SignalR, health, swagger, file tải lên, trang truy xuất) trả về ứng dụng React
if (hasWebUi)
{
    app.MapFallbackToFile("{*path:nonfile:regex(^(?!(api|hubs|health|swagger|uploads|trace)(/|$)).*$)}", "index.html")
        .AllowAnonymous();
}

// /health/live: tiến trình còn chạy; /health/ready (và /health): đã kết nối được CSDL
app.MapHealthChecks("/health/live", new() { Predicate = _ => false }).WithMetadata(new AllowAnonymousAttribute());
app.MapHealthChecks("/health/ready", new() { Predicate = c => c.Tags.Contains("ready") }).WithMetadata(new AllowAnonymousAttribute());
app.MapHealthChecks("/health").WithMetadata(new AllowAnonymousAttribute());

// ---------- Migrate + tài khoản Admin + dữ liệu mẫu ----------
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");

    if (config.GetValue("Database:MigrateOnStartup", true) && db.Database.IsRelational())
        await db.Database.MigrateAsync();
    if (config.GetValue("SmartFarm:SeedDemoData", false))
    {
        var seedTelemetry = config.GetValue("SmartFarm:SeedDemoTelemetry", false);
        await DataSeeder.SeedAsync(db, seedTelemetry);
        // Cụm nông trại vận hành có kèm thiết bị và số đo giả: chỉ tạo khi bật SeedDemoTelemetry
        if (seedTelemetry) await OperationalDemoSeeder.SeedAsync(db, logger);
    }

    await AdminBootstrapper.EnsureAdminAsync(db,
        config.GetSection(BootstrapOptions.SectionName).Get<BootstrapOptions>() ?? new(), logger);
}

app.Run();

public partial class Program;
