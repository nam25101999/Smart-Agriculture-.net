using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;

namespace DemoDotNet.Data;

public static class DataSeeder
{
    public static async Task SeedAsync(AppDbContext context)
    {
        // Nếu đã có dữ liệu thì bỏ qua
        if (await context.Users.AnyAsync()) return;

        // ===================== USERS =====================
        var users = new List<User>
        {
            new() {
                FullName = "Nguyễn Văn Admin",
                Email = "admin@farmproject.vn",
                Password = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
                PhoneNumber = "0901234567",
                Role = "Admin",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new() {
                FullName = "Trần Thị Bình",
                Email = "binh.farmer@farmproject.vn",
                Password = BCrypt.Net.BCrypt.HashPassword("Farmer@123"),
                PhoneNumber = "0912345678",
                Role = "Farmer",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            },
            new() {
                FullName = "Lê Minh Khoa",
                Email = "khoa.farmer@farmproject.vn",
                Password = BCrypt.Net.BCrypt.HashPassword("Farmer@123"),
                PhoneNumber = "0923456789",
                Role = "Farmer",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            }
        };
        await context.Users.AddRangeAsync(users);
        await context.SaveChangesAsync();

        // ===================== CROPS =====================
        var crops = new List<Crop>
        {
            new() { Name = "Cà chua", Category = "Rau ăn quả", OptimalTempMin = 18, OptimalTempMax = 27, OptimalHumidityMin = 60, OptimalHumidityMax = 80 },
            new() { Name = "Dưa leo", Category = "Rau ăn quả", OptimalTempMin = 20, OptimalTempMax = 30, OptimalHumidityMin = 65, OptimalHumidityMax = 85 },
            new() { Name = "Rau muống", Category = "Rau ăn lá", OptimalTempMin = 25, OptimalTempMax = 35, OptimalHumidityMin = 70, OptimalHumidityMax = 90 },
            new() { Name = "Xà lách", Category = "Rau ăn lá", OptimalTempMin = 15, OptimalTempMax = 22, OptimalHumidityMin = 60, OptimalHumidityMax = 80 },
            new() { Name = "Dâu tây", Category = "Hoa quả", OptimalTempMin = 15, OptimalTempMax = 25, OptimalHumidityMin = 55, OptimalHumidityMax = 75 },
        };
        await context.Crops.AddRangeAsync(crops);
        await context.SaveChangesAsync();

        // ===================== FARMS =====================
        var farms = new List<Farm>
        {
            new() { Name = "Nông trại Xanh Bình", Location = "Đà Lạt, Lâm Đồng", AreaM2 = 5000, UserId = users[1].Id, CreatedAt = DateTime.UtcNow },
            new() { Name = "Nông trại Minh Khoa",  Location = "Bảo Lộc, Lâm Đồng", AreaM2 = 8000, UserId = users[2].Id, CreatedAt = DateTime.UtcNow }
        };
        await context.Farms.AddRangeAsync(farms);
        await context.SaveChangesAsync();

        // ===================== ZONES =====================
        var zones = new List<Zone>
        {
            new() { FarmId = farms[0].Id, Name = "Khu nhà kính A1",   ZoneType = ZoneType.Greenhouse,  AreaM2 = 1000, SoilType = "Đất thịt pha cát", IsActive = true },
            new() { FarmId = farms[0].Id, Name = "Khu thủy canh B1",  ZoneType = ZoneType.Hydroponic,  AreaM2 = 500,  SoilType = null,               IsActive = true },
            new() { FarmId = farms[1].Id, Name = "Khu ngoài trời C1", ZoneType = ZoneType.OpenField,   AreaM2 = 2000, SoilType = "Đất phù sa",        IsActive = true },
            new() { FarmId = farms[1].Id, Name = "Khu nhà kính D1",   ZoneType = ZoneType.Greenhouse,  AreaM2 = 1500, SoilType = "Đất đỏ bazan",      IsActive = true },
        };
        await context.Zones.AddRangeAsync(zones);
        await context.SaveChangesAsync();

        // ===================== IOT DEVICES =====================
        var devices = new List<IotDevice>
        {
            new() { ZoneId = zones[0].Id, DeviceCode = "DEV-A1-001", Name = "Trạm cảm biến nhà kính A1",   DeviceType = DeviceType.SensorStation,      Status = DeviceStatus.Online, IpAddress = "192.168.1.101", FirmwareVersion = "v1.2.0", LastPingAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow },
            new() { ZoneId = zones[0].Id, DeviceCode = "DEV-A1-002", Name = "Bộ điều khiển tưới A1",       DeviceType = DeviceType.ActuatorController, Status = DeviceStatus.Online, IpAddress = "192.168.1.102", FirmwareVersion = "v1.1.0", LastPingAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow },
            new() { ZoneId = zones[1].Id, DeviceCode = "DEV-B1-001", Name = "Trạm cảm biến thủy canh B1", DeviceType = DeviceType.SensorStation,      Status = DeviceStatus.Online, IpAddress = "192.168.1.103", FirmwareVersion = "v1.2.0", LastPingAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow },
            new() { ZoneId = zones[2].Id, DeviceCode = "DEV-C1-001", Name = "Gateway ngoài trời C1",       DeviceType = DeviceType.Gateway,            Status = DeviceStatus.Online, IpAddress = "192.168.1.104", FirmwareVersion = "v2.0.0", LastPingAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow },
        };
        await context.IotDevices.AddRangeAsync(devices);
        await context.SaveChangesAsync();

        // ===================== ACTUATORS =====================
        var actuators = new List<Actuator>
        {
            new() { IotDeviceId = devices[1].Id, Name = "Máy bơm tưới A1",        ActuatorType = ActuatorType.WaterPump,      ChannelPin = 1, IsActive = false },
            new() { IotDeviceId = devices[1].Id, Name = "Van tưới nhỏ giọt A1",   ActuatorType = ActuatorType.DripValve,      ChannelPin = 2, IsActive = true  },
            new() { IotDeviceId = devices[1].Id, Name = "Quạt thông gió A1",      ActuatorType = ActuatorType.VentilationFan, ChannelPin = 3, IsActive = true  },
            new() { IotDeviceId = devices[1].Id, Name = "Đèn grow light A1",      ActuatorType = ActuatorType.GrowLight,      ChannelPin = 4, IsActive = false },
        };
        await context.Actuators.AddRangeAsync(actuators);
        await context.SaveChangesAsync();

        // ===================== SENSOR DATA =====================
        var now = DateTime.UtcNow;
        var sensorDataList = new List<SensorData>();
        for (int i = 0; i < 10; i++)
        {
            sensorDataList.Add(new SensorData
            {
                IotDeviceId  = devices[0].Id,
                DeviceCode   = devices[0].DeviceCode,
                Temperature  = (decimal)(22.5 + i * 0.3),
                Humidity     = (decimal)(70.0 - i * 0.5),
                SoilMoisture = (decimal)(65.0 - i * 0.8),
                SoilPh       = (decimal)6.5,
                RecordedAt   = now.AddHours(-i)
            });
        }
        await context.SensorData.AddRangeAsync(sensorDataList);
        await context.SaveChangesAsync();

        // ===================== PLANTING SEASONS =====================
        var seasons = new List<PlantingSeason>
        {
            new() {
                ZoneId = zones[0].Id, CropId = crops[0].Id,
                SeasonCode = "VU-2026-CACHUA-01",
                StartDate = DateTime.UtcNow.AddMonths(-2),
                ExpectedHarvestDate = DateTime.UtcNow.AddMonths(1),
                Status = SeasonStatus.Growing,
                EstimatedYieldKg = 800,
                ActualYieldKg = 0,
                CreatedAt = DateTime.UtcNow
            },
            new() {
                ZoneId = zones[1].Id, CropId = crops[3].Id,
                SeasonCode = "VU-2026-XALACH-01",
                StartDate = DateTime.UtcNow.AddMonths(-1),
                ExpectedHarvestDate = DateTime.UtcNow.AddMonths(1),
                Status = SeasonStatus.Growing,
                EstimatedYieldKg = 300,
                ActualYieldKg = 0,
                CreatedAt = DateTime.UtcNow
            },
            new() {
                ZoneId = zones[2].Id, CropId = crops[2].Id,
                SeasonCode = "VU-2026-RAUMUONG-01",
                StartDate = DateTime.UtcNow.AddMonths(-3),
                ExpectedHarvestDate = DateTime.UtcNow.AddDays(-15),
                ActualHarvestDate  = DateTime.UtcNow.AddDays(-15),
                Status = SeasonStatus.Completed,
                EstimatedYieldKg = 400,
                ActualYieldKg = 450,
                CreatedAt = DateTime.UtcNow
            },
        };
        await context.PlantingSeasons.AddRangeAsync(seasons);
        await context.SaveChangesAsync();

        // ===================== IRRIGATION SCHEDULES =====================
        var schedules = new List<IrrigationSchedule>
        {
            new() { ZoneId = zones[0].Id, Title = "Tưới sáng A1",       StartTime = new TimeOnly(6,  0), DurationMinutes = 30, IsAutomated = true, IsEnabled = true, DaysOfWeek = "1,2,3,4,5,6,7" },
            new() { ZoneId = zones[0].Id, Title = "Tưới chiều A1",      StartTime = new TimeOnly(16, 0), DurationMinutes = 20, IsAutomated = true, IsEnabled = true, DaysOfWeek = "1,3,5" },
            new() { ZoneId = zones[2].Id, Title = "Tưới ngoài trời C1", StartTime = new TimeOnly(5, 30), DurationMinutes = 45, IsAutomated = true, IsEnabled = true, DaysOfWeek = "1,4" },
        };
        await context.IrrigationSchedules.AddRangeAsync(schedules);
        await context.SaveChangesAsync();

        // ===================== ALERTS =====================
        var alerts = new List<Alert>
        {
            new() {
                ZoneId = zones[0].Id, IotDeviceId = devices[0].Id,
                Title = "Nhiệt độ vượt ngưỡng",
                Message = "Nhiệt độ nhà kính A1 lên đến 32°C, vượt ngưỡng cho phép (27°C)",
                Severity = AlertSeverity.Warning,
                IsResolved = false,
                CreatedAt = DateTime.UtcNow.AddHours(-2)
            },
            new() {
                ZoneId = zones[1].Id, IotDeviceId = devices[2].Id,
                Title = "Độ ẩm thấp",
                Message = "Độ ẩm khu thủy canh B1 xuống 55%, cần kiểm tra hệ thống",
                Severity = AlertSeverity.Info,
                IsResolved = true,
                ResolvedAt = DateTime.UtcNow.AddHours(-12),
                ResolvedBy = "Trần Thị Bình",
                CreatedAt = DateTime.UtcNow.AddDays(-1)
            },
        };
        await context.Alerts.AddRangeAsync(alerts);
        await context.SaveChangesAsync();

        // ===================== HARVEST RECORDS =====================
        var harvests = new List<HarvestRecord>
        {
            new() {
                PlantingSeasonId = seasons[2].Id,
                HarvestDate = DateTime.UtcNow.AddDays(-15),
                QuantityKg = 450,
                QualityGrade = "Loại 1",
                UnitPrice = 15000,
                HarvestedBy = "Lê Minh Khoa",
                Notes = "Thu hoạch đợt 1, chất lượng tốt",
                CreatedAt = DateTime.UtcNow.AddDays(-15)
            }
        };
        await context.HarvestRecords.AddRangeAsync(harvests);
        await context.SaveChangesAsync();
    }
}
