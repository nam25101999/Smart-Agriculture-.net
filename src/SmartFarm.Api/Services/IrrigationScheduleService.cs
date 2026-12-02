using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IIrrigationScheduleService
{
    Task<PagedResult<IrrigationSchedule>> GetPagedAsync(IrrigationScheduleQuery query, CancellationToken ct = default);
    Task<IrrigationSchedule> GetByIdAsync(int id, CancellationToken ct = default);
    Task<IrrigationSchedule> CreateAsync(CreateIrrigationScheduleDto dto, CancellationToken ct = default);
    Task<IrrigationSchedule> UpdateAsync(int id, UpdateIrrigationScheduleDto dto, CancellationToken ct = default);
    Task<IrrigationSchedule> SetEnabledAsync(int id, bool enabled, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<IrrigationLog> RunNowAsync(int id, RunIrrigationDto dto, CancellationToken ct = default);
    Task<IrrigationLog> RunZoneAsync(int zoneId, int durationMinutes, CancellationToken ct = default);
    Task<PagedResult<IrrigationLog>> GetLogsAsync(IrrigationLogQuery query, CancellationToken ct = default);
}

public class IrrigationScheduleService(
    IUnitOfWork uow,
    IAccessService access,
    IIrrigationEngine engine,
    ICurrentUser currentUser) : IIrrigationScheduleService
{
    private IQueryable<int> ZoneIds() => access.Zones().Select(z => z.Id);

    public async Task<PagedResult<IrrigationSchedule>> GetPagedAsync(IrrigationScheduleQuery q, CancellationToken ct = default)
    {
        var zoneIds = ZoneIds();
        var query = uow.IrrigationSchedules.QueryNoTracking().Where(s => zoneIds.Contains(s.ZoneId));
        if (q.ZoneId.HasValue) query = query.Where(s => s.ZoneId == q.ZoneId);
        if (q.IsEnabled.HasValue) query = query.Where(s => s.IsEnabled == q.IsEnabled);
        return await query.OrderBy(s => s.ZoneId).ThenBy(s => s.StartTime).ThenBy(s => s.Id).ToPagedAsync(q, ct);
    }

    public async Task<IrrigationSchedule> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var zoneIds = ZoneIds();
        return await uow.IrrigationSchedules.Query().FirstOrDefaultAsync(s => s.Id == id && zoneIds.Contains(s.ZoneId), ct)
               ?? throw new NotFoundException($"Không tìm thấy lịch tưới #{id}");
    }

    public async Task<IrrigationSchedule> CreateAsync(CreateIrrigationScheduleDto dto, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(dto.ZoneId, ct);
        await access.EnsureCanOperateFarmAsync(zone.FarmId, ct);
        var schedule = new IrrigationSchedule { IsEnabled = true, CreatedAt = DateTime.UtcNow };
        Map(dto, schedule);
        uow.IrrigationSchedules.Add(schedule);
        await uow.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task<IrrigationSchedule> UpdateAsync(int id, UpdateIrrigationScheduleDto dto, CancellationToken ct = default)
    {
        var schedule = await GetByIdAsync(id, ct);
        var currentFarmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == schedule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(currentFarmId, ct);
        if (dto.ZoneId != schedule.ZoneId)
        {
            var target = await access.GetZoneAsync(dto.ZoneId, ct);
            await access.EnsureCanOperateFarmAsync(target.FarmId, ct);
        }
        Map(dto, schedule);
        schedule.IsEnabled = dto.IsEnabled;
        await uow.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task<IrrigationSchedule> SetEnabledAsync(int id, bool enabled, CancellationToken ct = default)
    {
        var schedule = await GetByIdAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == schedule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);
        schedule.IsEnabled = enabled;
        await uow.SaveChangesAsync(ct);
        return schedule;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var schedule = await GetByIdAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == schedule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);
        var logs = await uow.IrrigationLogs.Query().Where(l => l.IrrigationScheduleId == id).ToListAsync(ct);
        foreach (var l in logs) l.IrrigationScheduleId = null; // giữ lịch sử tưới
        uow.IrrigationSchedules.Remove(schedule);
        await uow.SaveChangesAsync(ct);
    }

    public async Task<IrrigationLog> RunNowAsync(int id, RunIrrigationDto dto, CancellationToken ct = default)
    {
        var schedule = await GetByIdAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == schedule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);
        var duration = dto.DurationMinutes ?? schedule.DurationMinutes;
        return await engine.StartAsync(schedule.ZoneId, duration, CommandSource.Manual, schedule.Id,
            schedule.WaterVolumeLiters, currentUser.Name, DateTime.UtcNow, ct);
    }

    public async Task<IrrigationLog> RunZoneAsync(int zoneId, int durationMinutes, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(zoneId, ct);
        await access.EnsureCanOperateFarmAsync(zone.FarmId, ct);
        return await engine.StartAsync(zoneId, durationMinutes, CommandSource.Manual, null, null,
            currentUser.Name, DateTime.UtcNow, ct);
    }

    public async Task<PagedResult<IrrigationLog>> GetLogsAsync(IrrigationLogQuery q, CancellationToken ct = default)
    {
        var zoneIds = ZoneIds();
        var query = uow.IrrigationLogs.QueryNoTracking().Where(l => zoneIds.Contains(l.ZoneId));
        if (q.ZoneId.HasValue) query = query.Where(l => l.ZoneId == q.ZoneId);
        if (q.ScheduleId.HasValue) query = query.Where(l => l.IrrigationScheduleId == q.ScheduleId);
        if (q.From.HasValue) query = query.Where(l => l.StartedAt >= q.From);
        if (q.To.HasValue) query = query.Where(l => l.StartedAt <= q.To);
        return await query.OrderByDescending(l => l.StartedAt).ThenByDescending(l => l.Id).ToPagedAsync(q, ct);
    }

    private static void Map(CreateIrrigationScheduleDto dto, IrrigationSchedule s)
    {
        s.ZoneId = dto.ZoneId;
        s.Title = dto.Title.Trim();
        s.StartTime = dto.StartTime;
        s.DurationMinutes = dto.DurationMinutes;
        s.WaterVolumeLiters = dto.WaterVolumeLiters;
        s.DaysOfWeek = string.Join(',', dto.DaysOfWeek.Split(',').Select(int.Parse).Distinct().Order());
        s.SkipIfSoilMoistureAbove = dto.SkipIfSoilMoistureAbove;
        s.SkipIfRainMm = dto.SkipIfRainMm;
        s.IsAutomated = dto.IsAutomated;
    }
}
