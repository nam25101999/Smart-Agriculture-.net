using SmartFarm.Api.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace SmartFarm.Api.Services;

public interface IRealtimeNotifier
{
    Task PublishAsync(int farmId, string eventName, object payload, CancellationToken ct = default);
}

public static class RealtimeEvents
{
    public const string SensorData = "sensorData";
    public const string AlertCreated = "alertCreated";
    public const string ActuatorChanged = "actuatorChanged";
    public const string DeviceStatusChanged = "deviceStatusChanged";
    public const string IrrigationStarted = "irrigationStarted";
}

public class SignalRNotifier(IHubContext<FarmHub> hub, ILogger<SignalRNotifier> logger) : IRealtimeNotifier
{
    public async Task PublishAsync(int farmId, string eventName, object payload, CancellationToken ct = default)
    {
        try
        {
            await hub.Clients.Groups(FarmHub.FarmGroup(farmId), FarmHub.AllFarmsGroup)
                .SendAsync(eventName, payload, ct);
        }
        catch (Exception ex)
        {
            // Lỗi đẩy realtime không được làm hỏng nghiệp vụ chính
            logger.LogWarning(ex, "Failed to publish realtime event {Event}", eventName);
        }
    }
}

public class NullRealtimeNotifier : IRealtimeNotifier
{
    public Task PublishAsync(int farmId, string eventName, object payload, CancellationToken ct = default) => Task.CompletedTask;
}
