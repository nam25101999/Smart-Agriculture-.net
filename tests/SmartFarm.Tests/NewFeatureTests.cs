using System.Diagnostics;
using ClosedXML.Excel;
using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace SmartFarm.Tests;

internal static class TestTime
{
    private static readonly TimeZoneInfo Tz = new SmartFarmOptions().GetTimeZone();

    public static DateTime LocalToUtc(DateTime local) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), Tz);
}

// =====================================================================
// #7 Nhật ký thao tác
// =====================================================================
public class AuditLogTests
{
    [Fact]
    public async Task Updating_a_farm_records_who_changed_what()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        host.User.Name = "Farmer 1";

        await host.Get<IFarmService>().UpdateAsync(seed.Farm1.Id,
            new UpdateFarmDto { Name = "Farm Đổi Tên", Location = "Đà Lạt", AreaM2 = 1000 });

        var log = await host.Db.AuditLogs.SingleAsync(a => a.EntityType == "Farm" && a.Action == "Update");
        Assert.Equal(seed.Farmer1.Id, log.UserId);
        Assert.Equal("Farmer 1", log.UserName);
        Assert.Equal(seed.Farm1.Id.ToString(), log.EntityId);
        Assert.Contains("Farm Đổi Tên", System.Text.RegularExpressions.Regex.Unescape(log.Changes!));
    }

    [Fact]
    public async Task Turning_a_pump_on_is_audited_and_creation_gets_the_generated_id()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;

        var pump = await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id);
        await host.Get<IActuatorControlService>().SetStateAsync(pump, true, CommandSource.Manual, "Farmer 1", "test", 10);

        var log = await host.Db.AuditLogs.SingleAsync(a => a.EntityType == "Actuator" && a.Action == "Update");
        Assert.Contains("IsActive", log.Changes);
        Assert.Equal(seed.Pump.Id.ToString(), log.EntityId);

        var created = await host.Db.AuditLogs.Where(a => a.EntityType == "Farm" && a.Action == "Create").ToListAsync();
        Assert.All(created, c => Assert.NotEqual("0", c.EntityId));
    }

    [Fact]
    public async Task Heartbeats_and_sensor_data_do_not_flood_the_log_and_secrets_are_masked()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var before = await host.Db.AuditLogs.CountAsync();

        var device = await host.Db.IotDevices.SingleAsync(d => d.Id == seed.Sensor.Id);
        device.LastPingAt = DateTime.UtcNow.AddSeconds(1);
        host.Db.SensorData.Add(new SensorData { ZoneId = seed.Zone.Id, DeviceCode = "SENSOR-1", Temperature = 20, Humidity = 60 });
        await host.Db.SaveChangesAsync();
        Assert.Equal(before, await host.Db.AuditLogs.CountAsync());

        var userLog = await host.Db.AuditLogs.FirstAsync(a => a.EntityType == "User" && a.Action == "Create");
        Assert.Contains("\"Password\":\"***\"", userLog.Changes);
        Assert.DoesNotContain("$2", userLog.Changes); // không lộ hash BCrypt
    }
}

// =====================================================================
// #5 Thời tiết
// =====================================================================
public class FakeWeather : IWeatherService
{
    public decimal Rain { get; set; }
    public bool Fail { get; set; }
    public int Calls { get; private set; }

    public Task<WeatherForecastDto> GetForecastAsync(decimal latitude, decimal longitude, CancellationToken ct = default) =>
        Task.FromResult(new WeatherForecastDto { Latitude = latitude, Longitude = longitude });

    public Task<decimal> GetRainAroundAsync(decimal latitude, decimal longitude, DateTime utcNow, CancellationToken ct = default)
    {
        Calls++;
        if (Fail) throw new ExternalServiceException("down");
        return Task.FromResult(Rain);
    }
}

public class WeatherTests
{
    private static async Task<(TestHost Host, Seed Seed, FakeWeather Weather, DateTime NowUtc)> SetupAsync(ZoneType zoneType,
        bool withCoordinates = true)
    {
        var weather = new FakeWeather();
        var host = new TestHost(configureServices: s => s.AddSingleton<IWeatherService>(weather));
        var seed = await host.SeedAsync();
        var farm = await host.Db.Farms.SingleAsync(f => f.Id == seed.Farm1.Id);
        if (withCoordinates) { farm.Latitude = 11.94m; farm.Longitude = 108.45m; }
        (await host.Db.Zones.SingleAsync(z => z.Id == seed.Zone.Id)).ZoneType = zoneType;
        host.Db.IrrigationSchedules.Add(new IrrigationSchedule
        {
            ZoneId = seed.Zone.Id, Title = "Sáng", StartTime = new TimeOnly(6, 0), DurationMinutes = 20,
            DaysOfWeek = "1", SkipIfRainMm = 5
        });
        await host.Db.SaveChangesAsync();
        return (host, seed, weather, TestTime.LocalToUtc(new DateTime(2025, 12, 1, 6, 1, 0))); // Thứ Hai
    }

    [Fact]
    public async Task Open_field_schedule_is_postponed_when_rain_is_expected()
    {
        var (host, seed, weather, now) = await SetupAsync(ZoneType.OpenField);
        using var _ = host;
        weather.Rain = 8.5m;

        await host.Get<IIrrigationEngine>().RunDueSchedulesAsync(now);

        Assert.False((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
        var log = await host.Db.IrrigationLogs.SingleAsync();
        Assert.StartsWith("Hoãn tưới: mưa 8.5", log.Notes);
    }

    [Fact]
    public async Task Light_rain_below_threshold_still_irrigates()
    {
        var (host, seed, weather, now) = await SetupAsync(ZoneType.OpenField);
        using var _ = host;
        weather.Rain = 1;

        await host.Get<IIrrigationEngine>().RunDueSchedulesAsync(now);
        Assert.True((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
    }

    [Fact]
    public async Task Greenhouse_ignores_rain_and_weather_outage_does_not_block_irrigation()
    {
        var (host, seed, weather, now) = await SetupAsync(ZoneType.Greenhouse);
        using (host)
        {
            weather.Rain = 50;
            await host.Get<IIrrigationEngine>().RunDueSchedulesAsync(now);
            Assert.True((await host.Db.Actuators.SingleAsync(a => a.Id == seed.Pump.Id)).IsActive);
            Assert.Equal(0, weather.Calls);
        }

        var (host2, seed2, weather2, now2) = await SetupAsync(ZoneType.OpenField);
        using (host2)
        {
            weather2.Fail = true;
            await host2.Get<IIrrigationEngine>().RunDueSchedulesAsync(now2);
            Assert.True((await host2.Db.Actuators.SingleAsync(a => a.Id == seed2.Pump.Id)).IsActive);
        }
    }

    [Fact]
    public async Task Farm_weather_requires_coordinates()
    {
        var (host, seed, _, _) = await SetupAsync(ZoneType.OpenField, withCoordinates: false);
        using var _h = host;
        host.User.UserId = seed.Farmer1.Id;
        await Assert.ThrowsAsync<BadRequestException>(() => host.Get<IFarmService>().GetWeatherAsync(seed.Farm1.Id));
    }

    [Fact]
    public void Open_meteo_response_is_parsed_and_converted_to_utc()
    {
        const string json = """
        {
          "latitude": 11.94, "longitude": 108.44, "utc_offset_seconds": 25200, "timezone": "Asia/Bangkok",
          "current": { "time": "2026-12-01T08:00", "temperature_2m": 19.5, "relative_humidity_2m": 88,
                       "precipitation": 0.4, "weather_code": 61, "wind_speed_10m": 6.1 },
          "hourly": { "time": ["2026-12-01T07:00", "2026-12-01T08:00", "2026-12-01T09:00", "2026-12-01T10:00"],
                      "temperature_2m": [19, 19.5, 20, null], "precipitation": [0.2, 0.4, 1.5, 3],
                      "precipitation_probability": [40, 60, 80, 90] },
          "daily": { "time": ["2026-12-01"], "weather_code": [63], "temperature_2m_max": [24.1],
                     "temperature_2m_min": [15.2], "precipitation_sum": [12.3], "precipitation_probability_max": [95] }
        }
        """;
        var retrieved = new DateTime(2026, 12, 1, 1, 0, 0, DateTimeKind.Utc); // 08:00 giờ VN

        var f = OpenMeteoWeatherService.Parse(json, retrieved);

        Assert.Equal(new DateTime(2026, 12, 1, 1, 0, 0, DateTimeKind.Utc), f.Current!.Time);
        Assert.Equal("Mưa nhỏ", f.Current.Description);
        Assert.Equal(4, f.Hourly.Count);
        Assert.Null(f.Hourly[3].TemperatureC);
        Assert.Equal(4.5m, f.RainNext24hMm); // chỉ tính các giờ sau thời điểm lấy dữ liệu
        Assert.Equal(new DateOnly(2026, 12, 1), f.Daily[0].Date);
        Assert.Equal("Mưa vừa", f.Daily[0].Description);
    }
}

// =====================================================================
// #6 Báo cáo
// =====================================================================
public class ReportTests
{
    private static async Task<(TestHost Host, Seed Seed)> SeedReportDataAsync()
    {
        var host = new TestHost();
        var seed = await host.SeedAsync();
        var season = await host.Db.PlantingSeasons.SingleAsync();
        host.Db.HarvestRecords.AddRange(
            new HarvestRecord { PlantingSeasonId = season.Id, HarvestDate = TestTime.LocalToUtc(new(2026, 3, 10)), QuantityKg = 100, UnitPrice = 20000, QualityGrade = "Loại 1" },
            new HarvestRecord { PlantingSeasonId = season.Id, HarvestDate = TestTime.LocalToUtc(new(2026, 4, 1)), QuantityKg = 50, UnitPrice = 18000, QualityGrade = "Loại 2" },
            // Ngày 31/12/2025 23:30 giờ VN: thuộc năm 2025 dù là 16:30 UTC
            new HarvestRecord { PlantingSeasonId = season.Id, HarvestDate = TestTime.LocalToUtc(new(2025, 12, 31, 23, 30, 0)), QuantityKg = 999, UnitPrice = 1, QualityGrade = "Loại 1" });
        host.Db.FarmActivities.AddRange(
            new FarmActivity { PlantingSeasonId = season.Id, ActivityType = ActivityType.Fertilizing, PerformedAt = TestTime.LocalToUtc(new(2026, 3, 1)), Cost = 300000 },
            new FarmActivity { PlantingSeasonId = season.Id, ActivityType = ActivityType.PestControl, PerformedAt = TestTime.LocalToUtc(new(2026, 3, 5)), Cost = 200000 });
        await host.Db.SaveChangesAsync();
        return (host, seed);
    }

    [Fact]
    public async Task Yearly_report_totals_months_crops_and_costs()
    {
        var (host, _) = await SeedReportDataAsync();
        using var _h = host;
        host.User.UserId = 1; host.User.Role = Roles.Admin;

        var r = await host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = 2026 });

        Assert.Equal(150, r.Totals.HarvestKg);
        Assert.Equal(2_900_000, r.Totals.Revenue);
        Assert.Equal(500_000, r.Totals.Cost);
        Assert.Equal(2_400_000, r.Totals.Profit);
        Assert.Equal(12, r.ByMonth.Count);
        Assert.Equal(2_000_000 - 500_000, r.ByMonth[2].Profit); // tháng 3
        Assert.Equal("Cà chua", Assert.Single(r.ByCrop).CropName);
        Assert.Equal("Bón phân", r.CostByActivity[0].Label);
    }

    [Fact]
    public async Task Monthly_report_and_farmer_scope()
    {
        var (host, seed) = await SeedReportDataAsync();
        using var _h = host;
        host.User.UserId = seed.Farmer2.Id; host.User.Role = Roles.Farmer;

        var other = await host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = 2026 });
        Assert.Equal(0, other.Totals.HarvestKg); // nông dân 2 không thấy số liệu nông trại 1
        await Assert.ThrowsAsync<NotFoundException>(() =>
            host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = 2026, FarmId = seed.Farm1.Id }));

        host.User.UserId = seed.Farmer1.Id;
        var april = await host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = 2026, Month = 4 });
        Assert.Equal(50, april.Totals.HarvestKg);
        Assert.Equal("Tháng 04/2026", april.PeriodLabel);
        Assert.Equal(new DateOnly(2026, 4, 30), april.To);
    }

    [Fact]
    public async Task Excel_and_pdf_files_are_generated_with_vietnamese_text()
    {
        var (host, _) = await SeedReportDataAsync();
        using var _h = host;
        var report = await host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = 2026 });

        using (var wb = new XLWorkbook(new MemoryStream(ExcelReportWriter.Write(report))))
        {
            Assert.Equal(["Tổng quan", "Theo tháng", "Theo cây trồng", "Theo vụ mùa", "Chi phí"], wb.Worksheets.Select(w => w.Name));
            var months = wb.Worksheet("Theo tháng");
            Assert.Equal("Tổng cộng", months.Cell(14, 1).GetString());
            Assert.Equal(2_900_000, months.Cell(14, 3).GetDouble());
        }

        var pdf = PdfReportWriter.Write(report);
        Assert.Equal("%PDF"u8.ToArray(), pdf[..4]);

        // Kiểm tra chữ tiếng Việt có dấu được nhúng đúng (cần pdftotext)
        if (File.Exists("/usr/bin/pdftotext"))
        {
            var path = Path.GetTempFileName();
            await File.WriteAllBytesAsync(path, pdf);
            var psi = new ProcessStartInfo("pdftotext", [path, "-"]) { RedirectStandardOutput = true };
            using var p = Process.Start(psi)!;
            var text = await p.StandardOutput.ReadToEndAsync();
            await p.WaitForExitAsync();
            File.Delete(path);
            Assert.Contains("Báo cáo sản xuất", text);
            Assert.Contains("Bón phân", text);
            Assert.Contains("Cà chua", text);
        }
    }
}

// =====================================================================
// #8 Truy xuất nguồn gốc
// =====================================================================
public class TraceabilityTests
{
    [Fact]
    public async Task New_harvest_gets_a_trace_code_and_public_view_hides_money()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id; host.User.Role = Roles.Farmer;
        var season = await host.Db.PlantingSeasons.SingleAsync();
        host.Db.FarmActivities.Add(new FarmActivity
        {
            PlantingSeasonId = season.Id, ActivityType = ActivityType.Fertilizing, PerformedAt = DateTime.UtcNow.AddDays(-5),
            Material = "Phân hữu cơ", Quantity = 20, Unit = "kg", Cost = 500000, PerformedBy = "Anh Ba", Notes = "nội bộ"
        });
        await host.Db.SaveChangesAsync();

        var record = await host.Get<IHarvestRecordService>().CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 120, QualityGrade = "Loại 1", UnitPrice = 30000
        });
        Assert.True(TraceabilityService.IsValidCode(record.TraceCode));

        var view = await host.Get<ITraceabilityService>().GetPublicAsync(record.TraceCode!.ToUpperInvariant());
        Assert.Equal("Cà chua", view.ProductName);
        Assert.Equal("Farm 1", view.FarmName);
        var activity = Assert.Single(view.Activities);
        Assert.Equal("Bón phân", activity.Label);
        var json = System.Text.Json.JsonSerializer.Serialize(view);
        Assert.DoesNotContain("500000", json);
        Assert.DoesNotContain("30000", json);
        Assert.DoesNotContain("Anh Ba", json);
        Assert.DoesNotContain("nội bộ", json);
    }

    [Fact]
    public async Task Old_harvest_gets_code_on_demand_and_others_cannot_generate_it()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var season = await host.Db.PlantingSeasons.SingleAsync();
        var old = new HarvestRecord { PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 1, QualityGrade = "Loại 1" };
        host.Db.HarvestRecords.Add(old);
        await host.Db.SaveChangesAsync();

        host.User.UserId = seed.Farmer2.Id; host.User.Role = Roles.Farmer;
        await Assert.ThrowsAsync<NotFoundException>(() => host.Get<ITraceabilityService>().EnsureCodeAsync(old.Id));

        host.User.UserId = seed.Farmer1.Id;
        var code = await host.Get<ITraceabilityService>().EnsureCodeAsync(old.Id);
        Assert.Equal(code, await host.Get<ITraceabilityService>().EnsureCodeAsync(old.Id)); // ổn định

        await Assert.ThrowsAsync<NotFoundException>(() => host.Get<ITraceabilityService>().GetPublicAsync("khongtontai"));
        await Assert.ThrowsAsync<NotFoundException>(() => host.Get<ITraceabilityService>().GetPublicAsync("../../etc"));
    }

    [Fact]
    public void Qr_code_is_a_png() =>
        Assert.Equal(new byte[] { 0x89, 0x50, 0x4E, 0x47 }, TraceabilityService.QrPng("https://example.com/trace/abc", 10)[..4]);
}
