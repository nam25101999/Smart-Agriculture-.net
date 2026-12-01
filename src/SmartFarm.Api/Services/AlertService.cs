using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IAlertService
{
    Task<PagedResult<Alert>> GetPagedAsync(AlertQuery query, CancellationToken ct = default);
    Task<Alert> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Alert> CreateAsync(CreateAlertDto dto, CancellationToken ct = default);
    Task<Alert> ResolveAsync(int id, CancellationToken ct = default);
    Task<int> ResolveManyAsync(int? zoneId, CancellationToken ct = default);
    Task<AlertCountDto> CountUnresolvedAsync(int? farmId, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class AlertService(
    IUnitOfWork uow,
    IAccessService access,
    ICurrentUser currentUser,
    IRealtimeNotifier notifier,
    INotificationQueue notificationQueue) : IAlertService
{
    private IQueryable<Alert> Scoped()
    {
        var zoneIds = access.Zones().Select(z => z.Id);
        return uow.Alerts.Query().Where(a => zoneIds.Contains(a.ZoneId));
    }

    public async Task<PagedResult<Alert>> GetPagedAsync(AlertQuery q, CancellationToken ct = default)
    {
        var query = Scoped().AsNoTracking();
        if (q.FarmId.HasValue) query = query.Where(a => a.Zone!.FarmId == q.FarmId);
        if (q.ZoneId.HasValue) query = query.Where(a => a.ZoneId == q.ZoneId);
        if (q.Severity.HasValue) query = query.Where(a => a.Severity == q.Severity);
        if (q.AlertType.HasValue) query = query.Where(a => a.AlertType == q.AlertType);
        if (q.IsResolved.HasValue) query = query.Where(a => a.IsResolved == q.IsResolved);
        if (q.From.HasValue) query = query.Where(a => a.CreatedAt >= q.From);
        if (q.To.HasValue) query = query.Where(a => a.CreatedAt <= q.To);
        return await query.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).ToPagedAsync(q, ct);
    }

    public async Task<Alert> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(a => a.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy cảnh báo #{id}");

    public async Task<Alert> CreateAsync(CreateAlertDto dto, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(dto.ZoneId, ct);
        if (dto.IotDeviceId.HasValue && !await uow.IotDevices.AnyAsync(d => d.Id == dto.IotDeviceId && d.ZoneId == zone.Id, ct))
            throw new BadRequestException("Thiết bị không thuộc khu vực đã chọn");

        var alert = new Alert
        {
            ZoneId = zone.Id,
            IotDeviceId = dto.IotDeviceId,
            AlertType = AlertType.Manual,
            Title = dto.Title,
            Message = dto.Message,
            Severity = dto.Severity,
            CreatedAt = DateTime.UtcNow
        };
        uow.Alerts.Add(alert);
        await uow.SaveChangesAsync(ct);
        await notifier.PublishAsync(zone.FarmId, RealtimeEvents.AlertCreated, alert, ct);
        notificationQueue.Enqueue(alert.Id);
        return alert;
    }

    public async Task<Alert> ResolveAsync(int id, CancellationToken ct = default)
    {
        var alert = await GetByIdAsync(id, ct);
        if (!alert.IsResolved)
        {
            alert.IsResolved = true;
            alert.ResolvedAt = DateTime.UtcNow;
            alert.ResolvedBy = currentUser.Name;
            await uow.SaveChangesAsync(ct);
        }
        return alert;
    }

    public async Task<int> ResolveManyAsync(int? zoneId, CancellationToken ct = default)
    {
        var query = Scoped().Where(a => !a.IsResolved);
        if (zoneId.HasValue) query = query.Where(a => a.ZoneId == zoneId);
        var alerts = await query.ToListAsync(ct);
        var now = DateTime.UtcNow;
        foreach (var a in alerts)
        {
            a.IsResolved = true;
            a.ResolvedAt = now;
            a.ResolvedBy = currentUser.Name;
        }
        await uow.SaveChangesAsync(ct);
        return alerts.Count;
    }

    public async Task<AlertCountDto> CountUnresolvedAsync(int? farmId, CancellationToken ct = default)
    {
        var query = Scoped().Where(a => !a.IsResolved);
        if (farmId.HasValue) query = query.Where(a => a.Zone!.FarmId == farmId);
        var groups = await query.GroupBy(a => a.Severity)
            .Select(g => new { Severity = g.Key, Count = g.Count() }).ToListAsync(ct);
        int Get(AlertSeverity s) => groups.FirstOrDefault(g => g.Severity == s)?.Count ?? 0;
        return new AlertCountDto
        {
            Info = Get(AlertSeverity.Info),
            Warning = Get(AlertSeverity.Warning),
            Critical = Get(AlertSeverity.Critical),
            Total = groups.Sum(g => g.Count)
        };
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        uow.Alerts.Remove(await GetByIdAsync(id, ct));
        await uow.SaveChangesAsync(ct);
    }
}
