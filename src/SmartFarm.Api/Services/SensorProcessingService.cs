using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

/// <summary>
/// Pipeline xử lý dữ liệu cảm biến:
/// lưu số đo → cập nhật trạng thái thiết bị → so ngưỡng cây trồng → sinh cảnh báo → chạy luật tự động → đẩy realtime.
/// </summary>
public interface ISensorProcessingService
{
    Task<TelemetryResultDto> IngestAsync(IotDevice device, TelemetryDto telemetry, CancellationToken ct = default);
}

public class SensorProcessingService(
    IUnitOfWork uow,
    IAlertRaiser alertRaiser,
    IActuatorControlService actuatorControl,
    IRealtimeNotifier notifier,
    INotificationQueue notificationQueue,
    ILogger<SensorProcessingService> logger) : ISensorProcessingService
{
    private static readonly ActuatorType[] IrrigationActuators = [ActuatorType.WaterPump, ActuatorType.DripValve];

    public async Task<TelemetryResultDto> IngestAsync(IotDevice device, TelemetryDto t, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var zone = device.Zone ?? await uow.Zones.Query().FirstAsync(z => z.Id == device.ZoneId, ct);

        // 1. Lưu số đo
        var reading = new SensorData
        {
            IotDeviceId = device.Id,
            ZoneId = device.ZoneId,
            DeviceCode = device.DeviceCode,
            Temperature = t.Temperature,
            Humidity = t.Humidity,
            SoilMoisture = t.SoilMoisture,
            SoilPh = t.SoilPh,
            LightLux = t.LightLux,
            Co2Ppm = t.Co2Ppm,
            RecordedAt = t.RecordedAt is { } r && r <= now.AddMinutes(5) ? DateTime.SpecifyKind(r, DateTimeKind.Utc) : now
        };
        uow.SensorData.Add(reading);

        // 2. Thiết bị còn sống
        var wasOffline = device.Status is DeviceStatus.Offline or DeviceStatus.Error;
        device.LastPingAt = now;
        if (wasOffline) device.Status = DeviceStatus.Online;
        if (wasOffline) await ResolveOfflineAlertsAsync(device.Id, now, ct);

        // 3 + 4. So ngưỡng cây trồng đang canh tác trong khu vực
        var createdAlerts = new List<Alert>();
        var crop = await uow.PlantingSeasons.Query()
            .Where(s => s.ZoneId == device.ZoneId &&
                        (s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting))
            .OrderByDescending(s => s.StartDate)
            .Select(s => s.Crop)
            .FirstOrDefaultAsync(ct);

        if (crop != null)
        {
            foreach (var v in ThresholdEvaluator.Evaluate(reading, crop, zone.Name))
            {
                var alert = await alertRaiser.RaiseAsync(device.ZoneId, device.Id, v.Type, v.Severity, v.Title, v.Message, now, ct);
                if (alert != null) createdAlerts.Add(alert);
            }
        }

        // 5. Luật tự động hóa của khu vực
        var changedActuators = new List<Actuator>();
        var rulesTriggered = 0;
        var rules = await uow.AutomationRules.Query()
            .Include(r => r.Actuator)
            .Where(r => r.ZoneId == device.ZoneId && r.IsEnabled)
            .ToListAsync(ct);

        foreach (var rule in rules)
        {
            var value = reading.GetMetric(rule.Metric);
            if (value is null || rule.Actuator is null || !rule.IsSatisfiedBy(value.Value)) continue;
            if (rule.LastTriggeredAt.HasValue && rule.LastTriggeredAt.Value.AddMinutes(rule.CooldownMinutes) > now) continue;
            if (rule.Actuator.IsActive == rule.TurnOn) continue; // đã ở trạng thái mong muốn

            var reason = $"Luật \"{rule.Name}\": {rule.Metric} = {value:0.##} {OpSymbol(rule.Operator)} {rule.Threshold:0.##}";
            actuatorControl.Apply(rule.Actuator, rule.TurnOn, CommandSource.Automation, $"Rule #{rule.Id}", reason,
                rule.DurationMinutes, now);
            rule.LastTriggeredAt = now;
            changedActuators.Add(rule.Actuator);
            rulesTriggered++;

            if (rule.TurnOn && IrrigationActuators.Contains(rule.Actuator.ActuatorType))
            {
                uow.IrrigationLogs.Add(new IrrigationLog
                {
                    ZoneId = device.ZoneId,
                    Source = CommandSource.Automation,
                    StartedAt = now,
                    DurationMinutes = rule.DurationMinutes ?? 0,
                    PlannedEndAt = now.AddMinutes(rule.DurationMinutes ?? 0),
                    ActuatorCount = 1,
                    Notes = reason.Length > 255 ? reason[..255] : reason
                });
            }

            logger.LogInformation("Automation rule {RuleId} triggered actuator {ActuatorId} => {State}",
                rule.Id, rule.Actuator.Id, rule.TurnOn ? "ON" : "OFF");
        }

        await uow.SaveChangesAsync(ct);

        // 6. Realtime
        await notifier.PublishAsync(zone.FarmId, RealtimeEvents.SensorData, reading, ct);
        foreach (var a in createdAlerts)
        {
            await notifier.PublishAsync(zone.FarmId, RealtimeEvents.AlertCreated, a, ct);
            notificationQueue.Enqueue(a.Id);
        }
        if (wasOffline)
            await notifier.PublishAsync(zone.FarmId, RealtimeEvents.DeviceStatusChanged,
                new { device.Id, device.DeviceCode, device.Status }, ct);
        await actuatorControl.PublishAsync(changedActuators, ct);

        return new TelemetryResultDto
        {
            SensorDataId = reading.Id,
            AlertsCreated = createdAlerts.Count,
            RulesTriggered = rulesTriggered,
            Commands = await GetCommandsAsync(device.Id, ct)
        };
    }

    private async Task<List<ActuatorCommandDto>> GetCommandsAsync(int deviceId, CancellationToken ct) =>
        await uow.Actuators.Query().Where(a => a.IotDeviceId == deviceId)
            .OrderBy(a => a.ChannelPin)
            .Select(a => new ActuatorCommandDto
            {
                ActuatorId = a.Id,
                ChannelPin = a.ChannelPin,
                ActuatorType = a.ActuatorType,
                IsActive = a.IsActive,
                AutoOffAt = a.AutoOffAt
            }).ToListAsync(ct);

    private async Task ResolveOfflineAlertsAsync(int deviceId, DateTime now, CancellationToken ct)
    {
        var open = await uow.Alerts.Query()
            .Where(a => a.IotDeviceId == deviceId && a.AlertType == AlertType.DeviceOffline && !a.IsResolved)
            .ToListAsync(ct);
        foreach (var a in open)
        {
            a.IsResolved = true;
            a.ResolvedAt = now;
            a.ResolvedBy = "Hệ thống (thiết bị đã kết nối lại)";
        }
    }

    private static string OpSymbol(ComparisonOperator op) => op switch
    {
        ComparisonOperator.GreaterThan => ">",
        ComparisonOperator.GreaterThanOrEqual => ">=",
        ComparisonOperator.LessThan => "<",
        ComparisonOperator.LessThanOrEqual => "<=",
        _ => "?"
    };
}
