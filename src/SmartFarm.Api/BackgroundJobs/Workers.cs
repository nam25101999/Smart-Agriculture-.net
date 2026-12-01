using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.BackgroundJobs;

/// <summary>Chạy lịch tưới đến hạn và tự tắt thiết bị hết giờ</summary>
public class IrrigationSchedulerWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<SmartFarmOptions> options,
    ILogger<IrrigationSchedulerWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(Math.Max(5, options.Value.SchedulerIntervalSeconds));
        using var timer = new PeriodicTimer(interval);
        do
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var engine = scope.ServiceProvider.GetRequiredService<IIrrigationEngine>();
                var now = DateTime.UtcNow;
                await engine.ProcessAutoOffAsync(now, stoppingToken);
                await engine.RunDueSchedulesAsync(now, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Irrigation scheduler iteration failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

/// <summary>Giám sát thiết bị mất kết nối + dọn dữ liệu cảm biến cũ mỗi ngày</summary>
public class DeviceMonitorWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<SmartFarmOptions> options,
    ILogger<DeviceMonitorWorker> logger) : BackgroundService
{
    private DateTime _lastCleanup = DateTime.MinValue;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                await scope.ServiceProvider.GetRequiredService<IDeviceHealthService>()
                    .CheckOfflineDevicesAsync(DateTime.UtcNow, stoppingToken);

                if (options.Value.SensorDataRetentionDays > 0 && DateTime.UtcNow - _lastCleanup > TimeSpan.FromDays(1))
                {
                    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                    var cutoff = DateTime.UtcNow.AddDays(-options.Value.SensorDataRetentionDays);
                    var deleted = await db.SensorData.Where(s => s.RecordedAt < cutoff).ExecuteDeleteAsync(stoppingToken);
                    if (deleted > 0) logger.LogInformation("Retention: deleted {Count} sensor rows older than {Cutoff}", deleted, cutoff);

                    // Dọn token hết hạn / đã thu hồi quá 30 ngày và nhật ký thông báo cũ
                    var tokenCutoff = DateTime.UtcNow.AddDays(-30);
                    await db.RefreshTokens.Where(t => t.ExpiresAt < tokenCutoff || t.RevokedAt < tokenCutoff).ExecuteDeleteAsync(stoppingToken);
                    await db.PasswordResetTokens.Where(t => t.ExpiresAt < tokenCutoff).ExecuteDeleteAsync(stoppingToken);
                    await db.NotificationLogs.Where(n => n.SentAt < cutoff).ExecuteDeleteAsync(stoppingToken);
                    _lastCleanup = DateTime.UtcNow;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Device monitor iteration failed");
            }
        }
    }
}
