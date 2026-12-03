using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Data;

/// <summary>Creates a one-time, relational demo portfolio with several operating farms.</summary>
public static class OperationalDemoSeeder
{
    private static readonly FarmPlan[] FarmPlans =
    [
        new("Nông trại mẫu - Đà Lạt 01", "Đơn Dương, Lâm Đồng", 420_000m, 11.7500m, 108.5200m),
        new("Nông trại mẫu - Bảo Lộc 02", "Bảo Lộc, Lâm Đồng", 360_000m, 11.5480m, 107.8077m),
        new("Nông trại mẫu - Buôn Ma Thuột 03", "Buôn Ma Thuột, Đắk Lắk", 580_000m, 12.6675m, 108.0378m),
        new("Nông trại mẫu - Gia Lai 04", "Chư Sê, Gia Lai", 640_000m, 13.6920m, 108.0860m),
        new("Nông trại mẫu - Long An 05", "Thạnh Hóa, Long An", 390_000m, 10.6600m, 106.1800m),
        new("Nông trại mẫu - Đồng Tháp 06", "Cao Lãnh, Đồng Tháp", 340_000m, 10.4600m, 105.6300m),
        new("Nông trại mẫu - Ninh Thuận 07", "Ninh Hải, Ninh Thuận", 470_000m, 11.5700m, 108.9900m),
        new("Nông trại mẫu - Tây Ninh 08", "Tân Châu, Tây Ninh", 510_000m, 11.3100m, 106.1000m)
    ];

    private static readonly ZonePlan[] ZonePlans =
    [
        new("Nhà kính A1", ZoneType.Greenhouse, 24_000m, "Đất đỏ bazan"),
        new("Nhà kính A2", ZoneType.Greenhouse, 21_000m, "Đất đỏ bazan"),
        new("Thủy canh B1", ZoneType.Hydroponic, 12_000m, "Xơ dừa và perlite"),
        new("Cánh đồng C1", ZoneType.OpenField, 42_000m, "Đất phù sa"),
        new("Cánh đồng C2", ZoneType.OpenField, 38_000m, "Đất thịt pha cát"),
        new("Nông trại đứng D1", ZoneType.VerticalFarm, 8_000m, "Giá thể hữu cơ"),
        new("Nhà lưới E1", ZoneType.Greenhouse, 27_000m, "Đất thịt"),
        new("Vườn cây F1", ZoneType.OpenField, 49_000m, "Đất đỏ vàng"),
        new("Thủy canh B2", ZoneType.Hydroponic, 14_000m, "Dung dịch dinh dưỡng tuần hoàn"),
        new("Khu ươm giống G1", ZoneType.Greenhouse, 9_000m, "Giá thể gieo ươm")
    ];

    private static readonly Crop[] CropPlans =
    [
        new() { Name = "Ớt chuông", Category = "Rau ăn quả", OptimalTempMin = 18, OptimalTempMax = 28, OptimalHumidityMin = 60, OptimalHumidityMax = 82, OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 78, OptimalPhMin = 5.8m, OptimalPhMax = 6.8m, GrowthDurationDays = 100 },
        new() { Name = "Dưa lưới", Category = "Hoa quả", OptimalTempMin = 22, OptimalTempMax = 32, OptimalHumidityMin = 60, OptimalHumidityMax = 80, OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 75, OptimalPhMin = 6.0m, OptimalPhMax = 7.0m, GrowthDurationDays = 85 },
        new() { Name = "Khoai lang", Category = "Củ", OptimalTempMin = 21, OptimalTempMax = 30, OptimalHumidityMin = 60, OptimalHumidityMax = 85, OptimalSoilMoistureMin = 55, OptimalSoilMoistureMax = 75, OptimalPhMin = 5.5m, OptimalPhMax = 6.8m, GrowthDurationDays = 120 },
        new() { Name = "Bơ", Category = "Cây ăn trái", OptimalTempMin = 18, OptimalTempMax = 30, OptimalHumidityMin = 60, OptimalHumidityMax = 85, OptimalSoilMoistureMin = 55, OptimalSoilMoistureMax = 80, OptimalPhMin = 5.5m, OptimalPhMax = 7.0m, GrowthDurationDays = 240 },
        new() { Name = "Sầu riêng", Category = "Cây ăn trái", OptimalTempMin = 23, OptimalTempMax = 32, OptimalHumidityMin = 70, OptimalHumidityMax = 90, OptimalSoilMoistureMin = 65, OptimalSoilMoistureMax = 85, OptimalPhMin = 5.5m, OptimalPhMax = 6.5m, GrowthDurationDays = 300 }
    ];

    public static async Task SeedAsync(AppDbContext context, ILogger logger, CancellationToken ct = default)
    {
        var markerNames = FarmPlans.Select(f => f.Name).ToArray();
        if (await context.Farms.AnyAsync(f => markerNames.Contains(f.Name), ct))
        {
            logger.LogInformation("Operational demo portfolio is already present; skipping sample seed.");
            return;
        }

        var owners = await context.Users.Where(u => u.IsActive && u.Role == Roles.Farmer)
            .OrderBy(u => u.Id).ToListAsync(ct);
        if (owners.Count == 0)
            owners = await context.Users.Where(u => u.IsActive && (u.Role == Roles.Admin || u.Role == Roles.Manager))
                .OrderBy(u => u.Id).ToListAsync(ct);
        if (owners.Count == 0)
        {
            logger.LogWarning("Operational demo portfolio skipped because no active user exists.");
            return;
        }

        async Task SeedPortfolioDataAsync()
        {
            var now = DateTime.UtcNow;
            var cropNames = CropPlans.Select(c => c.Name).ToArray();
            var existingCropNames = await context.Crops.Where(c => cropNames.Contains(c.Name))
                .Select(c => c.Name).ToListAsync(ct);
            var existingCropSet = new HashSet<string>(existingCropNames, StringComparer.OrdinalIgnoreCase);
            context.Crops.AddRange(CropPlans.Where(c => !existingCropSet.Contains(c.Name)));
            await context.SaveChangesAsync(ct);
            var crops = await context.Crops.OrderBy(c => c.Id).ToListAsync(ct);

            var farms = FarmPlans.Select((plan, index) => new Farm
            {
                Name = plan.Name,
                Location = plan.Location,
                AreaM2 = plan.AreaM2,
                Latitude = plan.Latitude,
                Longitude = plan.Longitude,
                UserId = owners[index % owners.Count].Id,
                CreatedAt = now.AddYears(-3).AddDays(index * 19)
            }).ToList();
            context.Farms.AddRange(farms);
            await context.SaveChangesAsync(ct);

            var zones = new List<ZoneBundle>(FarmPlans.Length * ZonePlans.Length);
            for (var farmIndex = 0; farmIndex < farms.Count; farmIndex++)
            {
                for (var zoneIndex = 0; zoneIndex < ZonePlans.Length; zoneIndex++)
                {
                    var plan = ZonePlans[zoneIndex];
                    var zone = new Zone
                    {
                        FarmId = farms[farmIndex].Id,
                        Name = plan.Name,
                        ZoneType = plan.Type,
                        AreaM2 = plan.AreaM2,
                        SoilType = plan.SoilType,
                        CreatedAt = now.AddYears(-2).AddDays(farmIndex * 17 + zoneIndex)
                    };
                    context.Zones.Add(zone);
                    zones.Add(new ZoneBundle(farmIndex, zoneIndex, farms[farmIndex], zone));
                }
            }
            await context.SaveChangesAsync(ct);

            foreach (var bundle in zones)
            {
                var sequence = bundle.FarmIndex * ZonePlans.Length + bundle.ZoneIndex + 1;
                var sensorCode = $"OPS-F{bundle.FarmIndex + 1:00}-Z{bundle.ZoneIndex + 1:00}-S";
                var controllerCode = $"OPS-F{bundle.FarmIndex + 1:00}-Z{bundle.ZoneIndex + 1:00}-C";
                var status = sequence % 29 == 0 ? DeviceStatus.Offline
                    : sequence % 17 == 0 ? DeviceStatus.Maintenance : DeviceStatus.Online;
                var lastPing = status == DeviceStatus.Online ? now.AddMinutes(-3 - sequence % 18) : now.AddHours(-4);
                bundle.Sensor = MakeDevice(bundle.Zone, sensorCode, $"Trạm cảm biến {bundle.Zone.Name}", DeviceType.SensorStation,
                    $"10.{60 + bundle.FarmIndex}.{bundle.ZoneIndex + 1}.10", status, lastPing, now);
                bundle.Controller = MakeDevice(bundle.Zone, controllerCode, $"Bộ điều khiển {bundle.Zone.Name}", DeviceType.ActuatorController,
                    $"10.{60 + bundle.FarmIndex}.{bundle.ZoneIndex + 1}.11", status, lastPing, now);
                context.IotDevices.AddRange(bundle.Sensor, bundle.Controller);
            }
            await context.SaveChangesAsync(ct);

            var actuatorsByZone = new Dictionary<int, List<Actuator>>();
            foreach (var bundle in zones)
            {
                var sequence = bundle.FarmIndex * ZonePlans.Length + bundle.ZoneIndex;
                var pumpActive = sequence % 31 == 0;
                var outputs = new (string Name, ActuatorType Type, string Description)[]
                {
                    ("Máy bơm tưới", ActuatorType.WaterPump, "Bơm chính của khu vực"),
                    ("Van tưới nhỏ giọt", ActuatorType.DripValve, "Điều tiết nước theo luống"),
                    ("Quạt thông gió", ActuatorType.VentilationFan, "Thông gió nhà kính"),
                    ("Rèm che nắng", ActuatorType.ShadeCurtain, "Điều chỉnh ánh sáng")
                };
                var actuators = outputs.Select((output, index) => new Actuator
                {
                    IotDeviceId = bundle.Controller.Id,
                    Name = $"{output.Name} - {bundle.Zone.Name}",
                    ActuatorType = output.Type,
                    ChannelPin = index + 1,
                    IsActive = index == 0 && pumpActive,
                    LastTriggeredAt = index == 0 && pumpActive ? now.AddMinutes(-8) : null,
                    AutoOffAt = index == 0 && pumpActive ? now.AddMinutes(12) : null,
                    Description = output.Description
                }).ToList();
                context.Actuators.AddRange(actuators);
                actuatorsByZone[bundle.Zone.Id] = actuators;
            }
            await context.SaveChangesAsync(ct);

            var schedulesByZone = new Dictionary<int, IrrigationSchedule>();
            foreach (var bundle in zones)
            {
                var morning = new IrrigationSchedule
                {
                    ZoneId = bundle.Zone.Id,
                    Title = $"Tưới sáng - {bundle.Zone.Name}",
                    StartTime = new TimeOnly(5, 45).AddMinutes(bundle.FarmIndex * 4),
                    DurationMinutes = 25,
                    WaterVolumeLiters = 2_000m + bundle.ZoneIndex * 175m,
                    DaysOfWeek = "1,2,3,4,5,6,7",
                    SkipIfSoilMoistureAbove = 78m,
                    SkipIfRainMm = bundle.Zone.ZoneType == ZoneType.OpenField ? 5m : null
                };
                var afternoon = new IrrigationSchedule
                {
                    ZoneId = bundle.Zone.Id,
                    Title = $"Tưới chiều - {bundle.Zone.Name}",
                    StartTime = new TimeOnly(16, 15),
                    DurationMinutes = 18,
                    WaterVolumeLiters = 1_500m + bundle.ZoneIndex * 125m,
                    DaysOfWeek = "1,3,5,7",
                    SkipIfSoilMoistureAbove = 74m
                };
                context.IrrigationSchedules.AddRange(morning, afternoon);
                schedulesByZone[bundle.Zone.Id] = morning;

                var outputs = actuatorsByZone[bundle.Zone.Id];
                context.AutomationRules.AddRange(
                    new AutomationRule
                    {
                        ZoneId = bundle.Zone.Id,
                        Name = $"Bật tưới khi đất khô - {bundle.Zone.Name}",
                        Metric = SensorMetric.SoilMoisture,
                        Operator = ComparisonOperator.LessThan,
                        Threshold = 48m,
                        ActuatorId = outputs[0].Id,
                        TurnOn = true,
                        DurationMinutes = 12,
                        CooldownMinutes = 60
                    },
                    new AutomationRule
                    {
                        ZoneId = bundle.Zone.Id,
                        Name = $"Thông gió khi nhiệt độ cao - {bundle.Zone.Name}",
                        Metric = SensorMetric.Temperature,
                        Operator = ComparisonOperator.GreaterThan,
                        Threshold = 31m,
                        ActuatorId = outputs[2].Id,
                        TurnOn = true,
                        DurationMinutes = 20,
                        CooldownMinutes = 25
                    });
            }

            var currentSeasons = new Dictionary<int, PlantingSeason>();
            var historicalSeasons = new List<(ZoneBundle Bundle, PlantingSeason Season)>();
            foreach (var bundle in zones)
            {
                var crop = crops[(bundle.FarmIndex * 3 + bundle.ZoneIndex) % crops.Count];
                var duration = crop.GrowthDurationDays ?? 90;
                var status = bundle.ZoneIndex == 8 ? SeasonStatus.Planned
                    : bundle.ZoneIndex % 5 == 0 ? SeasonStatus.Harvesting : SeasonStatus.Growing;
                var start = status == SeasonStatus.Planned ? now.AddDays(8 + bundle.FarmIndex)
                    : status == SeasonStatus.Harvesting ? now.AddDays(-Math.Max(14, duration - 6))
                    : now.AddDays(-Math.Min(42, Math.Max(14, duration / 2)));
                var season = new PlantingSeason
                {
                    ZoneId = bundle.Zone.Id,
                    CropId = crop.Id,
                    SeasonCode = $"OPS-26-F{bundle.FarmIndex + 1:00}-Z{bundle.ZoneIndex + 1:00}-C",
                    StartDate = start,
                    ExpectedHarvestDate = status == SeasonStatus.Harvesting ? now.AddDays(6) : start.AddDays(duration),
                    Status = status,
                    EstimatedYieldKg = EstimateYield(bundle.Zone),
                    Notes = "Vụ mẫu đang theo dõi qua cảm biến và lịch canh tác."
                };
                context.PlantingSeasons.Add(season);
                currentSeasons[bundle.Zone.Id] = season;

                if (bundle.ZoneIndex % 2 == 0)
                {
                    var actualHarvest = now.AddDays(-28 - (bundle.FarmIndex + bundle.ZoneIndex) % 18);
                    var historical = new PlantingSeason
                    {
                        ZoneId = bundle.Zone.Id,
                        CropId = crop.Id,
                        SeasonCode = $"OPS-25-F{bundle.FarmIndex + 1:00}-Z{bundle.ZoneIndex + 1:00}-H",
                        StartDate = actualHarvest.AddDays(-duration),
                        ExpectedHarvestDate = actualHarvest,
                        ActualHarvestDate = actualHarvest,
                        Status = SeasonStatus.Completed,
                        EstimatedYieldKg = EstimateYield(bundle.Zone),
                        ActualYieldKg = Math.Round(EstimateYield(bundle.Zone) * (0.91m + (bundle.ZoneIndex % 7) * 0.02m), 2),
                        Notes = "Vụ đã hoàn thành; số liệu thu hoạch và chi phí dùng cho báo cáo mẫu."
                    };
                    context.PlantingSeasons.Add(historical);
                    historicalSeasons.Add((bundle, historical));
                }
            }
            await context.SaveChangesAsync(ct);

            var random = new Random(20261202);
            foreach (var bundle in zones)
            {
                var season = currentSeasons[bundle.Zone.Id];
                var owner = owners[bundle.FarmIndex % owners.Count];
                var activityDate = now.AddDays(-1 - (bundle.FarmIndex * 3 + bundle.ZoneIndex) % 12);
                context.FarmActivities.Add(new FarmActivity
                {
                    PlantingSeasonId = season.Id,
                    ActivityType = bundle.ZoneIndex % 3 == 0 ? ActivityType.Fertilizing : ActivityType.Inspection,
                    PerformedAt = activityDate,
                    Material = bundle.ZoneIndex % 3 == 0 ? "Phân hữu cơ vi sinh" : "Kiểm tra định kỳ",
                    Quantity = bundle.ZoneIndex % 3 == 0 ? 18m + bundle.ZoneIndex : null,
                    Unit = bundle.ZoneIndex % 3 == 0 ? "kg" : null,
                    Cost = bundle.ZoneIndex % 3 == 0 ? 260_000m + bundle.ZoneIndex * 12_000m : 0m,
                    PerformedBy = owner.FullName,
                    Notes = "Hoạt động mẫu trong nhật ký vận hành."
                });

                for (var hour = 23; hour >= 0; hour--)
                {
                    var recordedAt = now.AddHours(-hour);
                    var baseTemperature = bundle.Zone.ZoneType == ZoneType.Greenhouse ? 24m : 26m;
                    var temperature = Math.Round(baseTemperature + ((decimal)random.NextDouble() - 0.5m) * 4m, 2);
                    var daylight = recordedAt.Hour is >= 7 and <= 18;
                    context.SensorData.Add(new SensorData
                    {
                        IotDeviceId = bundle.Sensor.Id,
                        ZoneId = bundle.Zone.Id,
                        DeviceCode = bundle.Sensor.DeviceCode,
                        Temperature = temperature,
                        Humidity = Math.Round(68m + (decimal)random.NextDouble() * 18m, 2),
                        SoilMoisture = Math.Round(52m + (decimal)random.NextDouble() * 28m, 2),
                        SoilPh = Math.Round(5.8m + (decimal)random.NextDouble() * 1.2m, 2),
                        LightLux = daylight ? random.Next(12_000, 48_000) : random.Next(8, 180),
                        Co2Ppm = random.Next(410, 920),
                        RecordedAt = recordedAt
                    });
                }

                var pump = actuatorsByZone[bundle.Zone.Id][0];
                var sequence = bundle.FarmIndex * ZonePlans.Length + bundle.ZoneIndex;
                if (sequence % 4 == 0)
                {
                    var logTime = now.AddMinutes(-35 - sequence % 60);
                    context.ActuatorLogs.AddRange(
                        new ActuatorLog { ActuatorId = pump.Id, TurnedOn = true, Source = CommandSource.Schedule, TriggeredBy = "Lịch tưới mẫu", Reason = "Bắt đầu chu kỳ tưới sáng", CreatedAt = logTime },
                        new ActuatorLog { ActuatorId = pump.Id, TurnedOn = false, Source = CommandSource.AutoOff, TriggeredBy = "Hệ thống", Reason = "Kết thúc chu kỳ tưới", CreatedAt = logTime.AddMinutes(18) });
                }

                var schedule = schedulesByZone[bundle.Zone.Id];
                var irrigationStart = now.AddHours(-1 - bundle.ZoneIndex % 5);
                context.IrrigationLogs.Add(new IrrigationLog
                {
                    ZoneId = bundle.Zone.Id,
                    IrrigationScheduleId = schedule.Id,
                    Source = CommandSource.Schedule,
                    StartedAt = irrigationStart,
                    PlannedEndAt = irrigationStart.AddMinutes(schedule.DurationMinutes),
                    DurationMinutes = schedule.DurationMinutes,
                    WaterVolumeLiters = schedule.WaterVolumeLiters,
                    ActuatorCount = 2,
                    Notes = "Chu kỳ tưới mẫu đã hoàn tất."
                });
            }

            foreach (var (bundle, season) in historicalSeasons)
            {
                var harvestDate = season.ActualHarvestDate!.Value;
                var harvestYield = season.ActualYieldKg;
                context.HarvestRecords.Add(new HarvestRecord
                {
                    PlantingSeasonId = season.Id,
                    HarvestDate = harvestDate,
                    QuantityKg = harvestYield,
                    QualityGrade = bundle.ZoneIndex % 3 == 0 ? "Loại 1" : "Loại 2",
                    UnitPrice = 18_000m + (bundle.FarmIndex * 2_500m) + (bundle.ZoneIndex * 700m),
                    HarvestedBy = owners[bundle.FarmIndex % owners.Count].FullName,
                    TraceCode = $"OP{bundle.FarmIndex + 1:00}{bundle.ZoneIndex + 1:00}H25",
                    Notes = "Đợt thu hoạch mẫu đã cân và nhập kho."
                });
                context.FarmActivities.Add(new FarmActivity
                {
                    PlantingSeasonId = season.Id,
                    ActivityType = ActivityType.Seeding,
                    PerformedAt = season.StartDate,
                    Material = "Cây giống đạt chuẩn",
                    Quantity = 1_000m + bundle.ZoneIndex * 80m,
                    Unit = "cây",
                    Cost = 1_200_000m + bundle.ZoneIndex * 85_000m,
                    PerformedBy = owners[bundle.FarmIndex % owners.Count].FullName,
                    Notes = "Ghi nhận đầu vụ mẫu."
                });
            }

            for (var farmIndex = 0; farmIndex < farms.Count; farmIndex++)
            {
                var activeZone = zones[farmIndex * ZonePlans.Length];
                var resolvedZone = zones[farmIndex * ZonePlans.Length + 4];
                context.Alerts.AddRange(
                    new Alert
                    {
                        ZoneId = activeZone.Zone.Id,
                        IotDeviceId = activeZone.Sensor.Id,
                        AlertType = AlertType.LowSoilMoisture,
                        Title = $"Độ ẩm đất thấp - {farms[farmIndex].Name}",
                        Message = $"Độ ẩm khu {activeZone.Zone.Name} đang thấp hơn ngưỡng tưới. Hệ thống đã đưa khu vực vào danh sách cần theo dõi.",
                        Severity = farmIndex == 3 ? AlertSeverity.Critical : AlertSeverity.Warning,
                        CreatedAt = now.AddMinutes(-24 - farmIndex * 17)
                    },
                    new Alert
                    {
                        ZoneId = resolvedZone.Zone.Id,
                        IotDeviceId = resolvedZone.Sensor.Id,
                        AlertType = AlertType.HighTemperature,
                        Title = $"Đã xử lý nhiệt độ cao - {resolvedZone.Zone.Name}",
                        Message = "Quạt thông gió đã giảm nhiệt độ về vùng vận hành an toàn.",
                        Severity = AlertSeverity.Info,
                        IsResolved = true,
                        ResolvedAt = now.AddHours(-5 - farmIndex),
                        ResolvedBy = "Kỹ thuật viên mẫu",
                        CreatedAt = now.AddHours(-8 - farmIndex)
                    });
            }

            await context.SaveChangesAsync(ct);
            logger.LogInformation(
                "Seeded operational demo portfolio: {FarmCount} farms, {ZoneCount} zones, {DeviceCount} devices, {SensorReadingCount} hourly readings.",
                farms.Count, zones.Count, zones.Count * 2, zones.Count * 24);
        }

        if (!context.Database.IsRelational())
        {
            await SeedPortfolioDataAsync();
            return;
        }

        var strategy = context.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            if (await context.Farms.AnyAsync(f => markerNames.Contains(f.Name), ct)) return;

            await using var transaction = await context.Database.BeginTransactionAsync(ct);
            try
            {
                await SeedPortfolioDataAsync();
                await transaction.CommitAsync(ct);
            }
            catch
            {
                await transaction.RollbackAsync(ct);
                context.ChangeTracker.Clear();
                throw;
            }
        });
    }

    private static IotDevice MakeDevice(Zone zone, string code, string name, DeviceType type, string ip,
        DeviceStatus status, DateTime lastPing, DateTime now) => new()
    {
        ZoneId = zone.Id,
        DeviceCode = code,
        Name = name,
        DeviceType = type,
        Status = status,
        IpAddress = ip,
        FirmwareVersion = "v2.4.1",
        LastPingAt = lastPing,
        ApiKeyHash = SecurityHelper.Sha256(DataSeeder.DemoDeviceKey(code)),
        CreatedAt = now.AddYears(-1)
    };

    private static decimal EstimateYield(Zone zone)
    {
        var yieldPerSquareMeter = zone.ZoneType switch
        {
            ZoneType.Hydroponic => 4.6m,
            ZoneType.VerticalFarm => 5.2m,
            ZoneType.Greenhouse => 3.7m,
            _ => 2.1m
        };
        return Math.Round(zone.AreaM2 * yieldPerSquareMeter, 2);
    }

    private sealed record FarmPlan(string Name, string Location, decimal AreaM2, decimal Latitude, decimal Longitude);
    private sealed record ZonePlan(string Name, ZoneType Type, decimal AreaM2, string SoilType);
    private sealed class ZoneBundle(int farmIndex, int zoneIndex, Farm farm, Zone zone)
    {
        public int FarmIndex { get; } = farmIndex;
        public int ZoneIndex { get; } = zoneIndex;
        public Farm Farm { get; } = farm;
        public Zone Zone { get; } = zone;
        public IotDevice Sensor { get; set; } = null!;
        public IotDevice Controller { get; set; } = null!;
    }
}
