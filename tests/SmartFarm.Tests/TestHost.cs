using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Jwt;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace SmartFarm.Tests;

/// <summary>Người dùng giả lập có thể đổi trong lúc test</summary>
public class TestUser : ICurrentUser
{
    public int? UserId { get; set; }
    public string? Role { get; set; } = Roles.Admin;
    public string? Name { get; set; } = "Tester";
    public bool IsAuthenticated => UserId.HasValue;
    public bool IsAdmin => Role == Roles.Admin;
    public bool CanAccessAllFarms => Role is Roles.Admin or Roles.Manager;
    public int RequireUserId() => UserId ?? throw new UnauthorizedException("no user");
}

/// <summary>DI container với CSDL InMemory riêng cho mỗi test</summary>
public sealed class TestHost : IDisposable
{
    private readonly ServiceProvider _root;
    private readonly IServiceScope _scope;

    public TestUser User { get; } = new();

    /// <summary>Thư mục tạm chứa ảnh tải lên, bị xóa khi kết thúc test</summary>
    public string UploadRoot { get; } = Path.Combine(Path.GetTempPath(), "smartfarm-test-uploads", Guid.NewGuid().ToString("N"));
    public IServiceProvider Services => _scope.ServiceProvider;
    public AppDbContext Db => Services.GetRequiredService<AppDbContext>();

    public TestHost(Action<SmartFarmOptions>? configure = null, Action<IServiceCollection>? configureServices = null)
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddLogging(b => b.SetMinimumLevel(LogLevel.Warning));
        services.Configure<SmartFarmOptions>(o =>
        {
            o.TimeZoneId = "Asia/Ho_Chi_Minh";
            configure?.Invoke(o);
        });
        services.Configure<JwtSettings>(o => o.Secret = "unit-test-secret-key-that-is-long-enough-123");
        services.AddScoped<IJwtService, JwtService>();
        services.AddSingleton<ICurrentUser>(User);
        services.AddSingleton<IRealtimeNotifier, NullRealtimeNotifier>();
        services.Configure<UploadOptions>(o => o.RootPath = UploadRoot);
        services.AddSmartFarmServices();
        configureServices?.Invoke(services);

        _root = services.BuildServiceProvider();
        _scope = _root.CreateScope();
    }

    public T Get<T>() where T : notnull => Services.GetRequiredService<T>();

    /// <summary>Tạo dữ liệu cơ bản: 2 nông dân, mỗi người 1 nông trại; nông trại 1 có khu vực, cây cà chua đang trồng, trạm cảm biến, bộ điều khiển + bơm + quạt</summary>
    public async Task<Seed> SeedAsync()
    {
        var db = Db;
        var u1 = new User { FullName = "Farmer 1", Email = "f1@test.vn", Password = BCrypt.Net.BCrypt.HashPassword("Password1!"), Role = Roles.Farmer };
        var u2 = new User { FullName = "Farmer 2", Email = "f2@test.vn", Password = BCrypt.Net.BCrypt.HashPassword("Password1!"), Role = Roles.Farmer };
        db.Users.AddRange(u1, u2);
        await db.SaveChangesAsync();

        var farm1 = new Farm { Name = "Farm 1", Location = "Đà Lạt", AreaM2 = 1000, UserId = u1.Id };
        var farm2 = new Farm { Name = "Farm 2", Location = "Bảo Lộc", AreaM2 = 1000, UserId = u2.Id };
        db.Farms.AddRange(farm1, farm2);
        await db.SaveChangesAsync();

        var zone = new Zone { FarmId = farm1.Id, Name = "Nhà kính A", AreaM2 = 500 };
        db.Zones.Add(zone);
        var crop = new Crop
        {
            Name = "Cà chua", OptimalTempMin = 18, OptimalTempMax = 27, OptimalHumidityMin = 60, OptimalHumidityMax = 80,
            OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 80, OptimalPhMin = 6, OptimalPhMax = 6.8m, GrowthDurationDays = 90
        };
        db.Crops.Add(crop);
        await db.SaveChangesAsync();

        db.PlantingSeasons.Add(new PlantingSeason
        {
            ZoneId = zone.Id, CropId = crop.Id, SeasonCode = "VU-TEST-01", StartDate = DateTime.UtcNow.AddDays(-30),
            Status = SeasonStatus.Growing, EstimatedYieldKg = 500
        });

        var sensor = new IotDevice
        {
            ZoneId = zone.Id, DeviceCode = "SENSOR-1", Name = "Sensor", DeviceType = DeviceType.SensorStation,
            Status = DeviceStatus.Online, LastPingAt = DateTime.UtcNow, ApiKeyHash = SecurityHelper.Sha256("sensor-key")
        };
        var controller = new IotDevice
        {
            ZoneId = zone.Id, DeviceCode = "CTRL-1", Name = "Controller", DeviceType = DeviceType.ActuatorController,
            Status = DeviceStatus.Online, LastPingAt = DateTime.UtcNow, ApiKeyHash = SecurityHelper.Sha256("ctrl-key")
        };
        db.IotDevices.AddRange(sensor, controller);
        await db.SaveChangesAsync();

        var pump = new Actuator { IotDeviceId = controller.Id, Name = "Bơm", ActuatorType = ActuatorType.WaterPump, ChannelPin = 1 };
        var fan = new Actuator { IotDeviceId = controller.Id, Name = "Quạt", ActuatorType = ActuatorType.VentilationFan, ChannelPin = 2 };
        db.Actuators.AddRange(pump, fan);
        await db.SaveChangesAsync();

        return new Seed(u1, u2, farm1, farm2, zone, crop, sensor, controller, pump, fan);
    }

    public void Dispose()
    {
        _scope.Dispose();
        _root.Dispose();
        if (Directory.Exists(UploadRoot)) Directory.Delete(UploadRoot, recursive: true);
    }
}

public record Seed(User Farmer1, User Farmer2, Farm Farm1, Farm Farm2, Zone Zone, Crop Crop,
    IotDevice Sensor, IotDevice Controller, Actuator Pump, Actuator Fan);
