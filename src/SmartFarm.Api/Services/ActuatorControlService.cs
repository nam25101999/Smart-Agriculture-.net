using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

/// <summary>
/// Điểm duy nhất thay đổi trạng thái thiết bị chấp hành: ghi nhật ký, đặt hẹn giờ tắt, đẩy realtime.
/// Dùng chung cho điều khiển tay, lịch tưới và luật tự động.
/// </summary>
public interface IActuatorControlService
{
    /// <summary>Đổi trạng thái (chưa SaveChanges). Trả về true nếu có thay đổi trạng thái.</summary>
    bool Apply(Actuator actuator, bool turnOn, CommandSource source, string? triggeredBy, string? reason,
        int? durationMinutes, DateTime utcNow);

    /// <summary>Đổi trạng thái, lưu DB và đẩy sự kiện realtime</summary>
    Task<bool> SetStateAsync(Actuator actuator, bool turnOn, CommandSource source, string? triggeredBy,
        string? reason, int? durationMinutes, CancellationToken ct = default);

    Task PublishAsync(IEnumerable<Actuator> actuators, CancellationToken ct = default);
}

public class ActuatorControlService(IUnitOfWork uow, IRealtimeNotifier notifier) : IActuatorControlService
{
    public bool Apply(Actuator actuator, bool turnOn, CommandSource source, string? triggeredBy, string? reason,
        int? durationMinutes, DateTime utcNow)
    {
        var changed = actuator.IsActive != turnOn;
        actuator.IsActive = turnOn;
        actuator.LastTriggeredAt = utcNow;
        actuator.AutoOffAt = turnOn && durationMinutes is > 0 ? utcNow.AddMinutes(durationMinutes.Value) : null;

        uow.ActuatorLogs.Add(new ActuatorLog
        {
            ActuatorId = actuator.Id,
            TurnedOn = turnOn,
            Source = source,
            TriggeredBy = Truncate(triggeredBy, 100),
            Reason = Truncate(reason, 255),
            CreatedAt = utcNow
        });
        return changed;
    }

    public async Task<bool> SetStateAsync(Actuator actuator, bool turnOn, CommandSource source, string? triggeredBy,
        string? reason, int? durationMinutes, CancellationToken ct = default)
    {
        var changed = Apply(actuator, turnOn, source, triggeredBy, reason, durationMinutes, DateTime.UtcNow);
        await uow.SaveChangesAsync(ct);
        await PublishAsync([actuator], ct);
        return changed;
    }

    public async Task PublishAsync(IEnumerable<Actuator> actuators, CancellationToken ct = default)
    {
        var list = actuators.ToList();
        if (list.Count == 0) return;
        var ids = list.Select(a => a.Id).ToList();
        var farmByActuator = await uow.Actuators.Query().Where(a => ids.Contains(a.Id))
            .Select(a => new { a.Id, a.IotDevice!.Zone!.FarmId })
            .ToDictionaryAsync(x => x.Id, x => x.FarmId, ct);

        foreach (var a in list)
        {
            if (farmByActuator.TryGetValue(a.Id, out var farmId))
                await notifier.PublishAsync(farmId, RealtimeEvents.ActuatorChanged,
                    new { a.Id, a.Name, a.IotDeviceId, a.IsActive, a.AutoOffAt, a.LastTriggeredAt }, ct);
        }
    }

    private static string? Truncate(string? s, int max) => s is null || s.Length <= max ? s : s[..max];
}
