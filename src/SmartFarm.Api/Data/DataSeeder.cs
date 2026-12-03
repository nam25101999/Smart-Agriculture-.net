using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Data;

/// <summary>
/// Dữ liệu mẫu cho môi trường phát triển (bật bằng SmartFarm:SeedDemoData).
/// Khóa API thiết bị mẫu có dạng "devkey-{DeviceCode}" - CHỈ dùng để thử nghiệm.
/// </summary>
public static class DataSeeder
{
    public static string DemoDeviceKey(string deviceCode) => $"devkey-{deviceCode}";

    /// <param name="includeTelemetry">
    /// true: thêm 24 giờ số đo giả và 2 cảnh báo mẫu, thiết bị ở trạng thái Online.
    /// false (mặc định): thiết bị bắt đầu Offline, chưa có số đo; dữ liệu đến từ ESP32 thật hoặc Wokwi.
    /// </param>
    public static async Task SeedAsync(AppDbContext context, bool includeTelemetry = false)
    {
        // Thiết bị cũ chưa có khóa API => cấp khóa mẫu để có thể thử cổng IoT
        var keyless = await context.IotDevices.Where(d => d.ApiKeyHash == null).ToListAsync();
        foreach (var d in keyless) d.ApiKeyHash = SecurityHelper.Sha256(DemoDeviceKey(d.DeviceCode));

        // Cây trồng cũ chưa có ngưỡng đất / pH
        var crops0 = await context.Crops.Where(c => c.OptimalSoilMoistureMin == null).ToListAsync();
        foreach (var c in crops0)
        {
            c.OptimalSoilMoistureMin = 55; c.OptimalSoilMoistureMax = 80;
            c.OptimalPhMin = 5.8m; c.OptimalPhMax = 7.0m;
        }
        await context.SaveChangesAsync();

        if (await context.Users.AnyAsync()) return;

        // ===================== USERS =====================
        var users = new List<User>
        {
            new() { FullName = "Nguyễn Văn Admin", Email = "admin@farmproject.vn", Password = BCrypt.Net.BCrypt.HashPassword("Admin@123"), PhoneNumber = "0901234567", Role = Roles.Admin },
            new() { FullName = "Phạm Kỹ Sư", Email = "manager@farmproject.vn", Password = BCrypt.Net.BCrypt.HashPassword("Manager@123"), PhoneNumber = "0934567890", Role = Roles.Manager },
            new() { FullName = "Trần Thị Bình", Email = "binh.farmer@farmproject.vn", Password = BCrypt.Net.BCrypt.HashPassword("Farmer@123"), PhoneNumber = "0912345678", Role = Roles.Farmer },
            new() { FullName = "Lê Minh Khoa", Email = "khoa.farmer@farmproject.vn", Password = BCrypt.Net.BCrypt.HashPassword("Farmer@123"), PhoneNumber = "0923456789", Role = Roles.Farmer }
        };
        context.Users.AddRange(users);
        await context.SaveChangesAsync();

        // ===================== CROPS =====================
        var crops = new List<Crop>
        {
            new() { Name = "Cà chua", Category = "Rau ăn quả", OptimalTempMin = 18, OptimalTempMax = 27, OptimalHumidityMin = 60, OptimalHumidityMax = 80, OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 80, OptimalPhMin = 6.0m, OptimalPhMax = 6.8m, GrowthDurationDays = 90 },
            new() { Name = "Dưa leo", Category = "Rau ăn quả", OptimalTempMin = 20, OptimalTempMax = 30, OptimalHumidityMin = 65, OptimalHumidityMax = 85, OptimalSoilMoistureMin = 65, OptimalSoilMoistureMax = 85, OptimalPhMin = 6.0m, OptimalPhMax = 7.0m, GrowthDurationDays = 60 },
            new() { Name = "Rau muống", Category = "Rau ăn lá", OptimalTempMin = 25, OptimalTempMax = 35, OptimalHumidityMin = 70, OptimalHumidityMax = 90, OptimalSoilMoistureMin = 70, OptimalSoilMoistureMax = 95, OptimalPhMin = 5.5m, OptimalPhMax = 7.0m, GrowthDurationDays = 30 },
            new() { Name = "Xà lách", Category = "Rau ăn lá", OptimalTempMin = 15, OptimalTempMax = 22, OptimalHumidityMin = 60, OptimalHumidityMax = 80, OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 80, OptimalPhMin = 6.0m, OptimalPhMax = 7.0m, GrowthDurationDays = 45 },
            new() { Name = "Dâu tây", Category = "Hoa quả", OptimalTempMin = 15, OptimalTempMax = 25, OptimalHumidityMin = 55, OptimalHumidityMax = 75, OptimalSoilMoistureMin = 55, OptimalSoilMoistureMax = 75, OptimalPhMin = 5.5m, OptimalPhMax = 6.5m, GrowthDurationDays = 120 },
        };
        context.Crops.AddRange(crops);
        await context.SaveChangesAsync();

        // ===================== FARMS & ZONES =====================
        var farms = new List<Farm>
        {
            new() { Name = "Nông trại Xanh Bình", Location = "Đà Lạt, Lâm Đồng", AreaM2 = 5000, Latitude = 11.9404m, Longitude = 108.4583m, UserId = users[2].Id },
            new() { Name = "Nông trại Minh Khoa", Location = "Bảo Lộc, Lâm Đồng", AreaM2 = 8000, Latitude = 11.5480m, Longitude = 107.8077m, UserId = users[3].Id }
        };
        context.Farms.AddRange(farms);
        await context.SaveChangesAsync();

        // Chia sẻ mẫu: Lê Minh Khoa làm nhân công (Worker) tại Nông trại Xanh Bình
        context.FarmMembers.Add(new FarmMember
        {
            FarmId = farms[0].Id,
            UserId = users[3].Id,
            Role = FarmRole.Worker,
            AddedByUserId = users[2].Id
        });
        await context.SaveChangesAsync();

        var zones = new List<Zone>
        {
            new() { FarmId = farms[0].Id, Name = "Khu nhà kính A1",   ZoneType = ZoneType.Greenhouse, AreaM2 = 1000, SoilType = "Đất thịt pha cát" },
            new() { FarmId = farms[0].Id, Name = "Khu thủy canh B1",  ZoneType = ZoneType.Hydroponic, AreaM2 = 500 },
            new() { FarmId = farms[1].Id, Name = "Khu ngoài trời C1", ZoneType = ZoneType.OpenField,  AreaM2 = 2000, SoilType = "Đất phù sa" },
            new() { FarmId = farms[1].Id, Name = "Khu nhà kính D1",   ZoneType = ZoneType.Greenhouse, AreaM2 = 1500, SoilType = "Đất đỏ bazan" },
        };
        context.Zones.AddRange(zones);
        await context.SaveChangesAsync();

        // ===================== IOT DEVICES =====================
        var now = DateTime.UtcNow;
        IotDevice Device(Zone z, string code, string name, DeviceType type, string ip) => new()
        {
            ZoneId = z.Id, DeviceCode = code, Name = name, DeviceType = type, Status = includeTelemetry ? DeviceStatus.Online : DeviceStatus.Offline,
            IpAddress = ip, FirmwareVersion = "v2.0.0", LastPingAt = includeTelemetry ? now : null, ApiKeyHash = SecurityHelper.Sha256(DemoDeviceKey(code))
        };
        var devices = new List<IotDevice>
        {
            Device(zones[0], "DEV-A1-001", "Trạm cảm biến nhà kính A1", DeviceType.SensorStation, "192.168.1.101"),
            Device(zones[0], "DEV-A1-002", "Bộ điều khiển tưới A1", DeviceType.ActuatorController, "192.168.1.102"),
            Device(zones[1], "DEV-B1-001", "Trạm cảm biến thủy canh B1", DeviceType.SensorStation, "192.168.1.103"),
            Device(zones[2], "DEV-C1-001", "Gateway ngoài trời C1", DeviceType.Gateway, "192.168.1.104"),
        };
        context.IotDevices.AddRange(devices);
        await context.SaveChangesAsync();

        var actuators = new List<Actuator>
        {
            new() { IotDeviceId = devices[1].Id, Name = "Máy bơm tưới A1",      ActuatorType = ActuatorType.WaterPump,      ChannelPin = 1 },
            new() { IotDeviceId = devices[1].Id, Name = "Van tưới nhỏ giọt A1", ActuatorType = ActuatorType.DripValve,      ChannelPin = 2 },
            new() { IotDeviceId = devices[1].Id, Name = "Quạt thông gió A1",    ActuatorType = ActuatorType.VentilationFan, ChannelPin = 3 },
            new() { IotDeviceId = devices[1].Id, Name = "Đèn grow light A1",    ActuatorType = ActuatorType.GrowLight,      ChannelPin = 4 },
            new() { IotDeviceId = devices[3].Id, Name = "Máy bơm ngoài trời C1", ActuatorType = ActuatorType.WaterPump,     ChannelPin = 1 },
        };
        context.Actuators.AddRange(actuators);
        await context.SaveChangesAsync();

        // ===================== SENSOR DATA (24h) =====================
        var rnd = new Random(42);
        for (var i = 0; includeTelemetry && i < 24; i++)
        {
            context.SensorData.Add(new SensorData
            {
                IotDeviceId = devices[0].Id, ZoneId = zones[0].Id, DeviceCode = devices[0].DeviceCode,
                Temperature = Math.Round(22m + (decimal)rnd.NextDouble() * 5, 2),
                Humidity = Math.Round(65m + (decimal)rnd.NextDouble() * 10, 2),
                SoilMoisture = Math.Round(60m + (decimal)rnd.NextDouble() * 15, 2),
                SoilPh = 6.4m, LightLux = i is > 6 and < 18 ? 25000 : 50, Co2Ppm = 420,
                RecordedAt = now.AddHours(-i)
            });
        }
        await context.SaveChangesAsync();

        // ===================== SEASONS =====================
        var seasons = new List<PlantingSeason>
        {
            new() { ZoneId = zones[0].Id, CropId = crops[0].Id, SeasonCode = "VU-2026-CACHUA-01", StartDate = now.AddMonths(-2), ExpectedHarvestDate = now.AddMonths(1), Status = SeasonStatus.Growing, EstimatedYieldKg = 800 },
            new() { ZoneId = zones[1].Id, CropId = crops[3].Id, SeasonCode = "VU-2026-XALACH-01", StartDate = now.AddMonths(-1), ExpectedHarvestDate = now.AddDays(15), Status = SeasonStatus.Growing, EstimatedYieldKg = 300 },
            new() { ZoneId = zones[2].Id, CropId = crops[2].Id, SeasonCode = "VU-2026-RAUMUONG-01", StartDate = now.AddMonths(-3), ExpectedHarvestDate = now.AddDays(-15), ActualHarvestDate = now.AddDays(-15), Status = SeasonStatus.Completed, EstimatedYieldKg = 400, ActualYieldKg = 450 },
        };
        context.PlantingSeasons.AddRange(seasons);
        await context.SaveChangesAsync();

        context.HarvestRecords.Add(new HarvestRecord
        {
            PlantingSeasonId = seasons[2].Id, HarvestDate = now.AddDays(-15), QuantityKg = 450, QualityGrade = "Loại 1",
            UnitPrice = 15000, HarvestedBy = "Lê Minh Khoa", Notes = "Thu hoạch đợt 1, chất lượng tốt"
        });
        context.FarmActivities.AddRange(
            new FarmActivity { PlantingSeasonId = seasons[0].Id, ActivityType = ActivityType.Fertilizing, PerformedAt = now.AddDays(-40), Material = "NPK 16-16-8", Quantity = 25, Unit = "kg", Cost = 450000, PerformedBy = "Trần Thị Bình" },
            new FarmActivity { PlantingSeasonId = seasons[0].Id, ActivityType = ActivityType.PestControl, PerformedAt = now.AddDays(-20), Material = "Chế phẩm sinh học Trichoderma", Quantity = 2, Unit = "lít", Cost = 300000, PerformedBy = "Trần Thị Bình" },
            new FarmActivity { PlantingSeasonId = seasons[2].Id, ActivityType = ActivityType.Fertilizing, PerformedAt = now.AddDays(-70), Material = "Phân hữu cơ vi sinh", Quantity = 100, Unit = "kg", Cost = 1200000, PerformedBy = "Lê Minh Khoa" });

        // ===================== AUTOMATION & IRRIGATION =====================
        context.AutomationRules.AddRange(
            new AutomationRule { ZoneId = zones[0].Id, Name = "Đất khô thì bật bơm 10 phút", Metric = SensorMetric.SoilMoisture, Operator = ComparisonOperator.LessThan, Threshold = 50, ActuatorId = actuators[0].Id, TurnOn = true, DurationMinutes = 10, CooldownMinutes = 60 },
            new AutomationRule { ZoneId = zones[0].Id, Name = "Nóng thì bật quạt", Metric = SensorMetric.Temperature, Operator = ComparisonOperator.GreaterThan, Threshold = 30, ActuatorId = actuators[2].Id, TurnOn = true, DurationMinutes = 30, CooldownMinutes = 15 },
            new AutomationRule { ZoneId = zones[0].Id, Name = "Mát thì tắt quạt", Metric = SensorMetric.Temperature, Operator = ComparisonOperator.LessThan, Threshold = 24, ActuatorId = actuators[2].Id, TurnOn = false, CooldownMinutes = 15 });

        context.IrrigationSchedules.AddRange(
            new IrrigationSchedule { ZoneId = zones[0].Id, Title = "Tưới sáng A1", StartTime = new TimeOnly(6, 0), DurationMinutes = 30, WaterVolumeLiters = 400, DaysOfWeek = "1,2,3,4,5,6,7", SkipIfSoilMoistureAbove = 80 },
            new IrrigationSchedule { ZoneId = zones[0].Id, Title = "Tưới chiều A1", StartTime = new TimeOnly(16, 0), DurationMinutes = 20, WaterVolumeLiters = 250, DaysOfWeek = "1,3,5" },
            new IrrigationSchedule { ZoneId = zones[2].Id, Title = "Tưới ngoài trời C1", StartTime = new TimeOnly(5, 30), DurationMinutes = 45, WaterVolumeLiters = 1200, DaysOfWeek = "1,4" });

        // ===================== ALERTS =====================
        if (includeTelemetry) context.Alerts.AddRange(
            new Alert { ZoneId = zones[0].Id, IotDeviceId = devices[0].Id, AlertType = AlertType.HighTemperature, Title = "Nhiệt độ cao - Khu nhà kính A1", Message = "Nhiệt độ nhà kính A1 lên đến 32°C, vượt ngưỡng tối ưu 18-27°C của Cà chua.", Severity = AlertSeverity.Warning, CreatedAt = now.AddHours(-2) },
            new Alert { ZoneId = zones[1].Id, IotDeviceId = devices[2].Id, AlertType = AlertType.LowHumidity, Title = "Độ ẩm thấp - Khu thủy canh B1", Message = "Độ ẩm khu thủy canh B1 xuống 55%, cần kiểm tra hệ thống", Severity = AlertSeverity.Info, IsResolved = true, ResolvedAt = now.AddHours(-12), ResolvedBy = "Trần Thị Bình", CreatedAt = now.AddDays(-1) });

        await context.SaveChangesAsync();
    }
}
