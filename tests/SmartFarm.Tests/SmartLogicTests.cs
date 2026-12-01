using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Tests;

public class ThresholdEvaluatorTests
{
    private static readonly Crop Tomato = new()
    {
        Name = "Cà chua", OptimalTempMin = 18, OptimalTempMax = 27, OptimalHumidityMin = 60, OptimalHumidityMax = 80,
        OptimalSoilMoistureMin = 60, OptimalSoilMoistureMax = 80, OptimalPhMin = 6, OptimalPhMax = 6.8m
    };

    [Fact]
    public void Reading_within_optimal_range_produces_no_violation()
    {
        var reading = new SensorData { Temperature = 22, Humidity = 70, SoilMoisture = 70, SoilPh = 6.5m };
        Assert.Empty(ThresholdEvaluator.Evaluate(reading, Tomato, "A"));
    }

    [Fact]
    public void Slight_overheat_is_warning_and_far_overheat_is_critical()
    {
        var slight = ThresholdEvaluator.Evaluate(new SensorData { Temperature = 29, Humidity = 70, SoilMoisture = 70 }, Tomato, "A");
        var far = ThresholdEvaluator.Evaluate(new SensorData { Temperature = 35, Humidity = 70, SoilMoisture = 70 }, Tomato, "A");

        var v1 = Assert.Single(slight);
        Assert.Equal(AlertType.HighTemperature, v1.Type);
        Assert.Equal(AlertSeverity.Warning, v1.Severity);
        Assert.Equal(AlertSeverity.Critical, Assert.Single(far).Severity);
    }

    [Fact]
    public void Dry_soil_and_bad_ph_are_both_reported()
    {
        var result = ThresholdEvaluator.Evaluate(
            new SensorData { Temperature = 22, Humidity = 70, SoilMoisture = 40, SoilPh = 8 }, Tomato, "A");
        Assert.Contains(result, v => v.Type == AlertType.LowSoilMoisture);
        Assert.Contains(result, v => v.Type == AlertType.SoilPhOutOfRange);
    }

    [Theory]
    [InlineData(25, 18, 27, "Optimal")]
    [InlineData(10, 18, 27, "Low")]
    [InlineData(30, 18, 27, "High")]
    public void Classify_returns_expected_status(decimal value, decimal min, decimal max, string expected) =>
        Assert.Equal(expected, ThresholdEvaluator.Classify(value, min, max));

    [Theory]
    [InlineData("1,3,5", DayOfWeek.Monday, true)]
    [InlineData("1,3,5", DayOfWeek.Tuesday, false)]
    [InlineData("7", DayOfWeek.Sunday, true)]
    [InlineData("6", DayOfWeek.Sunday, false)]
    public void Schedule_days_use_iso_numbering(string days, DayOfWeek day, bool expected) =>
        Assert.Equal(expected, new IrrigationSchedule { DaysOfWeek = days }.RunsOn(day));
}

public class SensorPipelineTests
{
    [Fact]
    public async Task Hot_reading_creates_alert_once_thanks_to_deduplication()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var pipeline = host.Get<ISensorProcessingService>();
        var hot = new TelemetryDto { Temperature = 35, Humidity = 70, SoilMoisture = 70 };

        var first = await pipeline.IngestAsync(seed.Sensor, hot);
        var second = await pipeline.IngestAsync(seed.Sensor, hot);

        Assert.Equal(1, first.AlertsCreated);
        Assert.Equal(0, second.AlertsCreated);
        var alert = await host.Db.Alerts.SingleAsync();
        Assert.Equal(AlertType.HighTemperature, alert.AlertType);
        Assert.Equal(AlertSeverity.Critical, alert.Severity);
        Assert.Equal(2, await host.Db.SensorData.CountAsync(s => s.ZoneId == seed.Zone.Id));
    }

    [Fact]
    public async Task Automation_rule_turns_pump_on_with_auto_off_and_respects_cooldown()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.Db.AutomationRules.Add(new AutomationRule
        {
            ZoneId = seed.Zone.Id, Name = "Đất khô", Metric = SensorMetric.SoilMoisture, Operator = ComparisonOperator.LessThan,
            Threshold = 50, ActuatorId = seed.Pump.Id, TurnOn = true, DurationMinutes = 10, CooldownMinutes = 60
        });
        await host.Db.SaveChangesAsync();
        var pipeline = host.Get<ISensorProcessingService>();
        var dry = new TelemetryDto { Temperature = 22, Humidity = 70, SoilMoisture = 40 };

        var result = await pipeline.IngestAsync(seed.Sensor, dry);

        Assert.Equal(1, result.RulesTriggered);
        var pump = await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id);
        Assert.True(pump.IsActive);
        Assert.NotNull(pump.AutoOffAt);
        Assert.Single(await host.Db.IrrigationLogs.ToListAsync());
        Assert.Single(await host.Db.ActuatorLogs.Where(l => l.Source == CommandSource.Automation).ToListAsync());

        // Bơm bị tắt tay nhưng vẫn trong thời gian chờ => luật không kích hoạt lại
        pump.IsActive = false;
        await host.Db.SaveChangesAsync();
        var again = await pipeline.IngestAsync(seed.Sensor, dry);
        Assert.Equal(0, again.RulesTriggered);
    }

    [Fact]
    public async Task Telemetry_from_offline_device_brings_it_online_and_resolves_offline_alert()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        seed.Sensor.Status = DeviceStatus.Offline;
        host.Db.Alerts.Add(new Alert
        {
            ZoneId = seed.Zone.Id, IotDeviceId = seed.Sensor.Id, AlertType = AlertType.DeviceOffline, Title = "off", Message = "off"
        });
        await host.Db.SaveChangesAsync();

        await host.Get<ISensorProcessingService>().IngestAsync(seed.Sensor,
            new TelemetryDto { Temperature = 22, Humidity = 70, SoilMoisture = 70 });

        Assert.Equal(DeviceStatus.Online, (await host.Db.IotDevices.FindAsync(seed.Sensor.Id))!.Status);
        Assert.True((await host.Db.Alerts.SingleAsync()).IsResolved);
    }

    [Fact]
    public async Task Device_authenticates_only_with_correct_key()
    {
        using var host = new TestHost();
        await host.SeedAsync();
        var devices = host.Get<IIotDeviceService>();

        Assert.NotNull(await devices.AuthenticateAsync("sensor-1", "sensor-key"));
        Assert.Null(await devices.AuthenticateAsync("SENSOR-1", "wrong"));
        Assert.Null(await devices.AuthenticateAsync("UNKNOWN", "sensor-key"));
    }
}

public class IrrigationEngineTests
{
    private static readonly TimeZoneInfo Vn = new SmartFarmOptions().GetTimeZone();

    private static DateTime LocalToUtc(DateTime local) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), Vn);

    [Fact]
    public async Task Due_schedule_runs_once_and_pumps_turn_off_after_duration()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        // Thứ Hai 01/12/2025 06:00 giờ Việt Nam
        var occurrence = new DateTime(2025, 12, 1, 6, 0, 0);
        host.Db.IrrigationSchedules.Add(new IrrigationSchedule
        {
            ZoneId = seed.Zone.Id, Title = "Sáng", StartTime = new TimeOnly(6, 0), DurationMinutes = 20, DaysOfWeek = "1"
        });
        await host.Db.SaveChangesAsync();
        var engine = host.Get<IIrrigationEngine>();

        Assert.Equal(0, await engine.RunDueSchedulesAsync(LocalToUtc(occurrence.AddMinutes(-1))));
        Assert.Equal(1, await engine.RunDueSchedulesAsync(LocalToUtc(occurrence.AddMinutes(1))));
        Assert.Equal(0, await engine.RunDueSchedulesAsync(LocalToUtc(occurrence.AddMinutes(2)))); // không chạy lặp

        var pump = await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id);
        Assert.True(pump.IsActive);
        Assert.False((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Fan.Id)).IsActive); // quạt không bị bật

        var off = await engine.ProcessAutoOffAsync(LocalToUtc(occurrence.AddMinutes(25)));
        Assert.Equal(1, off);
        Assert.False((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
    }

    [Fact]
    public async Task Schedule_is_skipped_when_soil_is_already_wet()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var occurrence = new DateTime(2025, 12, 1, 6, 0, 0);
        var nowUtc = LocalToUtc(occurrence.AddMinutes(1));
        host.Db.IrrigationSchedules.Add(new IrrigationSchedule
        {
            ZoneId = seed.Zone.Id, Title = "Sáng", StartTime = new TimeOnly(6, 0), DurationMinutes = 20,
            DaysOfWeek = "1", SkipIfSoilMoistureAbove = 75
        });
        host.Db.SensorData.Add(new SensorData
        {
            ZoneId = seed.Zone.Id, DeviceCode = "SENSOR-1", Temperature = 22, Humidity = 70, SoilMoisture = 85,
            RecordedAt = nowUtc.AddMinutes(-10)
        });
        await host.Db.SaveChangesAsync();

        await host.Get<IIrrigationEngine>().RunDueSchedulesAsync(nowUtc);

        Assert.False((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
        var log = await host.Db.IrrigationLogs.SingleAsync();
        Assert.Equal(0, log.ActuatorCount);
        Assert.StartsWith("Bỏ qua", log.Notes);
    }

    [Fact]
    public async Task Missed_schedule_outside_grace_window_is_not_run_late()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.Db.IrrigationSchedules.Add(new IrrigationSchedule
        {
            ZoneId = seed.Zone.Id, Title = "Sáng", StartTime = new TimeOnly(6, 0), DurationMinutes = 20, DaysOfWeek = "1"
        });
        await host.Db.SaveChangesAsync();

        var processed = await host.Get<IIrrigationEngine>().RunDueSchedulesAsync(LocalToUtc(new DateTime(2025, 12, 1, 7, 0, 0)));
        Assert.Equal(0, processed);
    }

    [Fact]
    public async Task Stale_device_is_marked_offline_with_critical_alert()
    {
        using var host = new TestHost(o => o.DeviceOfflineAfterMinutes = 10);
        var seed = await host.SeedAsync();
        seed.Sensor.LastPingAt = DateTime.UtcNow.AddMinutes(-30);
        await host.Db.SaveChangesAsync();

        var count = await host.Get<IDeviceHealthService>().CheckOfflineDevicesAsync(DateTime.UtcNow);

        Assert.Equal(1, count);
        Assert.Equal(DeviceStatus.Offline, (await host.Db.IotDevices.FindAsync(seed.Sensor.Id))!.Status);
        var alert = await host.Db.Alerts.SingleAsync();
        Assert.Equal(AlertType.DeviceOffline, alert.AlertType);
        Assert.Equal(AlertSeverity.Critical, alert.Severity);
    }
}

public class AccessAndAuthTests
{
    [Fact]
    public async Task Farmer_sees_only_own_farms_and_gets_404_for_others()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        var farms = host.Get<IFarmService>();

        var page = await farms.GetPagedAsync(new FarmQuery());
        Assert.Equal(seed.Farm1.Id, Assert.Single(page.Items).Id);
        await Assert.ThrowsAsync<NotFoundException>(() => farms.GetByIdAsync(seed.Farm2.Id));

        // Nông dân 2 không điều khiển được máy bơm của nông dân 1
        host.User.UserId = seed.Farmer2.Id;
        await Assert.ThrowsAsync<NotFoundException>(() =>
            host.Get<IActuatorService>().ControlAsync(seed.Pump.Id, new ControlActuatorDto { TurnOn = true }));
        Assert.False((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
    }

    [Fact]
    public async Task Farmer_creating_farm_always_owns_it()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;

        var farm = await host.Get<IFarmService>().CreateAsync(new CreateFarmDto
        {
            Name = "New", Location = "X", AreaM2 = 100, UserId = seed.Farmer2.Id
        });
        Assert.Equal(seed.Farmer1.Id, farm.UserId);
    }

    [Fact]
    public async Task Public_registration_cannot_escalate_role_and_refresh_token_rotates()
    {
        using var host = new TestHost();
        var auth = host.Get<IAuthService>();

        var user = await auth.RegisterAsync(new RegisterRequestDto { FullName = "A", Email = "A@Test.vn", Password = "Password1!" });
        Assert.Equal(Roles.Farmer, user.Role);
        Assert.Equal("a@test.vn", user.Email);

        var login = await auth.LoginAsync(new LoginRequestDto { Email = "a@test.vn", Password = "Password1!" });
        var refreshed = await auth.RefreshAsync(login.RefreshToken);
        Assert.NotEqual(login.RefreshToken, refreshed.RefreshToken);

        await Assert.ThrowsAsync<UnauthorizedException>(() => auth.RefreshAsync(login.RefreshToken));
        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            auth.LoginAsync(new LoginRequestDto { Email = "a@test.vn", Password = "wrong" }));
    }

    [Fact]
    public async Task Harvest_updates_season_yield_and_status_machine_is_enforced()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var season = await host.Db.PlantingSeasons.SingleAsync();
        var harvests = host.Get<IHarvestRecordService>();
        var seasons = host.Get<IPlantingSeasonService>();

        var record = await harvests.CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, QuantityKg = 120, UnitPrice = 20000, HarvestDate = DateTime.UtcNow
        });
        Assert.Equal(SeasonStatus.Harvesting, season.Status);
        Assert.Equal(120, season.ActualYieldKg);

        await harvests.UpdateAsync(record.Id, new UpdateHarvestRecordDto { QuantityKg = 150, UnitPrice = 20000, QualityGrade = "Loại 1", HarvestDate = DateTime.UtcNow });
        Assert.Equal(150, season.ActualYieldKg);

        await seasons.ChangeStatusAsync(season.Id, new UpdateSeasonStatusDto { Status = SeasonStatus.Completed });
        await Assert.ThrowsAsync<BadRequestException>(() =>
            seasons.ChangeStatusAsync(season.Id, new UpdateSeasonStatusDto { Status = SeasonStatus.Growing }));

        var summary = await seasons.GetSummaryAsync(season.Id);
        Assert.Equal(150 * 20000, summary.Revenue);
        Assert.Equal(30, summary.YieldAchievementPercent);
    }

    [Fact]
    public async Task Only_one_active_season_per_zone()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        await Assert.ThrowsAsync<ConflictException>(() => host.Get<IPlantingSeasonService>().CreateAsync(new CreatePlantingSeasonDto
        {
            ZoneId = seed.Zone.Id, CropId = seed.Crop.Id, Status = SeasonStatus.Growing
        }));
    }
}
