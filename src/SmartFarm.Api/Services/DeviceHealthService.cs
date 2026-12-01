using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IDeviceHealthService
{
    /// <summary>Đánh dấu Offline các thiết bị mất heartbeat và sinh cảnh báo. Trả về số thiết bị bị đánh dấu.</summary>
    Task<int> CheckOfflineDevicesAsync(DateTime utcNow, CancellationToken ct = default);
}

public class DeviceHealthService(
    IUnitOfWork uow,
    IAlertRaiser alertRaiser,
    IRealtimeNotifier notifier,
    INotificationQueue notificationQueue,
    IOptions<SmartFarmOptions> options,
    ILogger<DeviceHealthService> logger) : IDeviceHealthService
{
    public async Task<int> CheckOfflineDevicesAsync(DateTime utcNow, CancellationToken ct = default)
    {
        var threshold = utcNow.AddMinutes(-options.Value.DeviceOfflineAfterMinutes);

        var stale = await uow.IotDevices.Query()
            .Include(d => d.Zone)
            .Where(d => d.Status == DeviceStatus.Online && (d.LastPingAt == null || d.LastPingAt < threshold))
            .ToListAsync(ct);

        var alerts = new List<(int FarmId, Alert Alert)>();
        foreach (var d in stale)
        {
            d.Status = DeviceStatus.Offline;

            var lastSeen = d.LastPingAt.HasValue ? $"lần cuối {d.LastPingAt:yyyy-MM-dd HH:mm} UTC" : "chưa từng kết nối";
            var alert = await alertRaiser.RaiseAsync(d.ZoneId, d.Id, AlertType.DeviceOffline, AlertSeverity.Critical,
                $"Mất kết nối: {d.Name}",
                $"Thiết bị {d.DeviceCode} ({d.Name}) không gửi tín hiệu quá {options.Value.DeviceOfflineAfterMinutes} phút ({lastSeen}).",
                utcNow, ct);
            if (alert != null && d.Zone != null) alerts.Add((d.Zone.FarmId, alert));
        }

        if (stale.Count == 0) return 0;

        await uow.SaveChangesAsync(ct);
        logger.LogWarning("{Count} device(s) marked offline", stale.Count);

        foreach (var d in stale.Where(d => d.Zone != null))
            await notifier.PublishAsync(d.Zone!.FarmId, RealtimeEvents.DeviceStatusChanged,
                new { d.Id, d.DeviceCode, d.Status }, ct);
        foreach (var (farmId, alert) in alerts)
        {
            await notifier.PublishAsync(farmId, RealtimeEvents.AlertCreated, alert, ct);
            notificationQueue.Enqueue(alert.Id);
        }

        return stale.Count;
    }
}
