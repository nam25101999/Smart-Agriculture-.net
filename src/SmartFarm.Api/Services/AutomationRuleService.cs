using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IAutomationRuleService
{
    Task<PagedResult<AutomationRule>> GetPagedAsync(AutomationRuleQuery query, CancellationToken ct = default);
    Task<AutomationRule> GetByIdAsync(int id, CancellationToken ct = default);
    Task<AutomationRule> CreateAsync(CreateAutomationRuleDto dto, CancellationToken ct = default);
    Task<AutomationRule> UpdateAsync(int id, CreateAutomationRuleDto dto, CancellationToken ct = default);
    Task<AutomationRule> SetEnabledAsync(int id, bool enabled, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class AutomationRuleService(IUnitOfWork uow, IAccessService access) : IAutomationRuleService
{
    private IQueryable<AutomationRule> Scoped()
    {
        var zoneIds = access.Zones().Select(z => z.Id);
        return uow.AutomationRules.Query().Where(r => zoneIds.Contains(r.ZoneId));
    }

    public async Task<PagedResult<AutomationRule>> GetPagedAsync(AutomationRuleQuery q, CancellationToken ct = default)
    {
        var query = Scoped().AsNoTracking();
        if (q.ZoneId.HasValue) query = query.Where(r => r.ZoneId == q.ZoneId);
        if (q.IsEnabled.HasValue) query = query.Where(r => r.IsEnabled == q.IsEnabled);
        return await query.OrderBy(r => r.Id).ToPagedAsync(q, ct);
    }

    public async Task<AutomationRule> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(r => r.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy luật tự động #{id}");

    public async Task<AutomationRule> CreateAsync(CreateAutomationRuleDto dto, CancellationToken ct = default)
    {
        await ValidateAsync(dto, ct);
        var rule = new AutomationRule { CreatedAt = DateTime.UtcNow };
        Map(dto, rule);
        uow.AutomationRules.Add(rule);
        await uow.SaveChangesAsync(ct);
        return rule;
    }

    public async Task<AutomationRule> UpdateAsync(int id, CreateAutomationRuleDto dto, CancellationToken ct = default)
    {
        var rule = await GetByIdAsync(id, ct);
        await ValidateAsync(dto, ct);
        Map(dto, rule);
        await uow.SaveChangesAsync(ct);
        return rule;
    }

    public async Task<AutomationRule> SetEnabledAsync(int id, bool enabled, CancellationToken ct = default)
    {
        var rule = await GetByIdAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == rule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);
        rule.IsEnabled = enabled;
        await uow.SaveChangesAsync(ct);
        return rule;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var rule = await GetByIdAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == rule.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);
        uow.AutomationRules.Remove(rule);
        await uow.SaveChangesAsync(ct);
    }

    private async Task ValidateAsync(CreateAutomationRuleDto dto, CancellationToken ct)
    {
        var zone = await access.GetZoneAsync(dto.ZoneId, ct);
        await access.EnsureCanOperateFarmAsync(zone.FarmId, ct);
        var actuator = await access.GetActuatorAsync(dto.ActuatorId, ct);
        var actuatorZone = await uow.IotDevices.Query().Where(d => d.Id == actuator.IotDeviceId).Select(d => d.ZoneId).FirstAsync(ct);
        if (actuatorZone != dto.ZoneId)
            throw new BadRequestException("Thiết bị chấp hành phải thuộc cùng khu vực với luật");

        var (min, max) = dto.Metric switch
        {
            SensorMetric.Temperature => (-50m, 100m),
            SensorMetric.Humidity or SensorMetric.SoilMoisture => (0m, 100m),
            SensorMetric.SoilPh => (0m, 14m),
            SensorMetric.LightLux => (0m, 200000m),
            SensorMetric.Co2Ppm => (0m, 50000m),
            _ => (decimal.MinValue, decimal.MaxValue)
        };
        if (dto.Threshold < min || dto.Threshold > max)
            throw new BadRequestException($"Ngưỡng cho {dto.Metric} phải trong khoảng {min}..{max}");
    }

    private static void Map(CreateAutomationRuleDto dto, AutomationRule r)
    {
        r.ZoneId = dto.ZoneId;
        r.Name = dto.Name.Trim();
        r.Metric = dto.Metric;
        r.Operator = dto.Operator;
        r.Threshold = dto.Threshold;
        r.ActuatorId = dto.ActuatorId;
        r.TurnOn = dto.TurnOn;
        r.DurationMinutes = dto.TurnOn ? dto.DurationMinutes : null;
        r.CooldownMinutes = dto.CooldownMinutes;
        r.IsEnabled = dto.IsEnabled;
    }
}
