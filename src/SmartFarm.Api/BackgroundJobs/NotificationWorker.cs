using SmartFarm.Api.Services;

namespace SmartFarm.Api.BackgroundJobs;

/// <summary>Đọc hàng đợi cảnh báo và gửi email / Telegram tới người liên quan</summary>
public class NotificationWorker(
    INotificationQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<NotificationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var alertId in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                await scope.ServiceProvider.GetRequiredService<INotificationDispatcher>()
                    .DispatchAlertAsync(alertId, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Failed to dispatch notifications for alert {AlertId}", alertId);
            }
        }
    }
}
