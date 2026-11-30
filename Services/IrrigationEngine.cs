using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DemoDotNet.Services;

/// <summary>Bộ máy tưới: chạy lịch tưới đến hạn, tưới thủ công, tự tắt thiết bị hết giờ</summary>
public interface IIrrigationEngine
{
    /// <summary>Bật toàn bộ bơm/van của khu vực trong N phút và ghi nhật ký tưới (đã SaveChanges)</summary>
    Task<IrrigationLog> StartAsync(int zoneId, int durationMinutes, CommandSource source, int? scheduleId,
        decimal? waterVolumeLiters, string? triggeredBy, DateTime utcNow, CancellationToken ct = default);

    /// <summary>Chạy các lịch tưới đến hạn. Trả về số lịch đã xử lý.</summary>
    Task<int> RunDueSchedulesAsync(DateTime utcNow, CancellationToken ct = default);

    /// <summary>Tắt các thiết bị đã hết thời gian bật. Trả về số thiết bị đã tắt.</summary>
    Task<int> ProcessAutoOffAsync(DateTime utcNow, CancellationToken ct = default);
}

public class IrrigationEngine(
    AppDbContext db,
    IActuatorControlService actuatorControl,
    IRealtimeNotifier notifier,
    IOptions<SmartFarmOptions> options,
    ILogger<IrrigationEngine> logger) : IIrrigationEngine
{
    /// <summary>Lịch bị lỡ quá khoảng này (ví dụ server tắt) sẽ không chạy bù</summary>
    private static readonly TimeSpan GraceWindow = TimeSpan.FromMinutes(5);

    /// <summary>Chỉ dùng số đo độ ẩm đất trong khoảng này để quyết định bỏ qua lượt tưới</summary>
    private static readonly TimeSpan FreshReadingWindow = TimeSpan.FromHours(1);

    public async Task<IrrigationLog> StartAsync(int zoneId, int durationMinutes, CommandSource source, int? scheduleId,
        decimal? waterVolumeLiters, string? triggeredBy, DateTime utcNow, CancellationToken ct = default)
    {
        var actuators = await db.Actuators
            .Where(a => a.IotDevice!.ZoneId == zoneId &&
                        (a.ActuatorType == ActuatorType.WaterPump || a.ActuatorType == ActuatorType.DripValve) &&
                        a.IotDevice.Status != DeviceStatus.Maintenance)
            .ToListAsync(ct);

        if (actuators.Count == 0)
            throw new BadRequestException("Khu vực chưa có máy bơm / van tưới nào khả dụng");

        var reason = scheduleId.HasValue ? $"Lịch tưới #{scheduleId}" : "Tưới thủ công";
        foreach (var a in actuators)
            actuatorControl.Apply(a, true, source, triggeredBy, reason, durationMinutes, utcNow);

        var log = new IrrigationLog
        {
            ZoneId = zoneId,
            IrrigationScheduleId = scheduleId,
            Source = source,
            StartedAt = utcNow,
            DurationMinutes = durationMinutes,
            PlannedEndAt = utcNow.AddMinutes(durationMinutes),
            WaterVolumeLiters = waterVolumeLiters,
            ActuatorCount = actuators.Count
        };
        db.IrrigationLogs.Add(log);
        await db.SaveChangesAsync(ct);

        var farmId = await db.Zones.Where(z => z.Id == zoneId).Select(z => z.FarmId).FirstAsync(ct);
        await notifier.PublishAsync(farmId, RealtimeEvents.IrrigationStarted, log, ct);
        await actuatorControl.PublishAsync(actuators, ct);
        return log;
    }

    public async Task<int> RunDueSchedulesAsync(DateTime utcNow, CancellationToken ct = default)
    {
        var tz = options.Value.GetTimeZone();
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(utcNow, tz);

        var schedules = await db.IrrigationSchedules
            .Where(s => s.IsEnabled && s.IsAutomated && s.Zone!.IsActive)
            .ToListAsync(ct);

        var processed = 0;
        foreach (var s in schedules)
        {
            if (!s.RunsOn(localNow.DayOfWeek)) continue;

            var occurrenceLocal = localNow.Date + s.StartTime.ToTimeSpan();
            if (occurrenceLocal > localNow || localNow - occurrenceLocal > GraceWindow) continue;

            var occurrenceUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(occurrenceLocal, DateTimeKind.Unspecified), tz);
            if (s.LastRunAt.HasValue && s.LastRunAt.Value >= occurrenceUtc) continue; // đã chạy lượt này

            s.LastRunAt = utcNow;
            processed++;

            // Tưới thông minh: bỏ qua nếu đất đã đủ ẩm
            if (s.SkipIfSoilMoistureAbove.HasValue)
            {
                var freshSince = utcNow - FreshReadingWindow;
                var latestMoisture = await db.SensorData
                    .Where(d => d.ZoneId == s.ZoneId && d.RecordedAt >= freshSince)
                    .OrderByDescending(d => d.RecordedAt)
                    .Select(d => (decimal?)d.SoilMoisture)
                    .FirstOrDefaultAsync(ct);

                if (latestMoisture >= s.SkipIfSoilMoistureAbove)
                {
                    db.IrrigationLogs.Add(new IrrigationLog
                    {
                        ZoneId = s.ZoneId,
                        IrrigationScheduleId = s.Id,
                        Source = CommandSource.Schedule,
                        StartedAt = utcNow,
                        PlannedEndAt = utcNow,
                        DurationMinutes = 0,
                        ActuatorCount = 0,
                        Notes = $"Bỏ qua: độ ẩm đất {latestMoisture:0.##}% >= {s.SkipIfSoilMoistureAbove:0.##}%"
                    });
                    await db.SaveChangesAsync(ct);
                    logger.LogInformation("Skipped schedule {ScheduleId}: soil moisture {Moisture}", s.Id, latestMoisture);
                    continue;
                }
            }

            try
            {
                await StartAsync(s.ZoneId, s.DurationMinutes, CommandSource.Schedule, s.Id, s.WaterVolumeLiters,
                    "Bộ lập lịch", utcNow, ct);
                logger.LogInformation("Irrigation schedule {ScheduleId} started for zone {ZoneId}", s.Id, s.ZoneId);
            }
            catch (BadRequestException ex)
            {
                db.IrrigationLogs.Add(new IrrigationLog
                {
                    ZoneId = s.ZoneId, IrrigationScheduleId = s.Id, Source = CommandSource.Schedule,
                    StartedAt = utcNow, PlannedEndAt = utcNow, Notes = "Thất bại: " + ex.Message
                });
                await db.SaveChangesAsync(ct);
                logger.LogWarning("Irrigation schedule {ScheduleId} failed: {Message}", s.Id, ex.Message);
            }
        }

        await db.SaveChangesAsync(ct);
        return processed;
    }

    public async Task<int> ProcessAutoOffAsync(DateTime utcNow, CancellationToken ct = default)
    {
        var expired = await db.Actuators
            .Where(a => a.IsActive && a.AutoOffAt != null && a.AutoOffAt <= utcNow)
            .ToListAsync(ct);

        foreach (var a in expired)
            actuatorControl.Apply(a, false, CommandSource.AutoOff, "Hệ thống", "Hết thời gian hoạt động", null, utcNow);

        if (expired.Count > 0)
        {
            await db.SaveChangesAsync(ct);
            await actuatorControl.PublishAsync(expired, ct);
        }
        return expired.Count;
    }
}
