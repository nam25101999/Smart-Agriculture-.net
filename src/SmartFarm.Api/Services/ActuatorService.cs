using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IActuatorService
{
    Task<PagedResult<Actuator>> GetPagedAsync(ActuatorQuery query, CancellationToken ct = default);
    Task<Actuator> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Actuator> CreateAsync(CreateActuatorDto dto, CancellationToken ct = default);
    Task<Actuator> UpdateAsync(int id, UpdateActuatorDto dto, CancellationToken ct = default);
    Task<Actuator> ControlAsync(int id, ControlActuatorDto dto, CancellationToken ct = default);
    Task<Actuator> ToggleAsync(int id, CancellationToken ct = default);
    Task<PagedResult<ActuatorLog>> GetLogsAsync(int id, PagedQuery paging, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class ActuatorService(
    IUnitOfWork uow,
    IAccessService access,
    IActuatorControlService control,
    ICurrentUser currentUser) : IActuatorService
{
    public async Task<PagedResult<Actuator>> GetPagedAsync(ActuatorQuery q, CancellationToken ct = default)
    {
        var query = access.Actuators().AsNoTracking();
        if (q.ZoneId.HasValue) query = query.Where(a => a.IotDevice!.ZoneId == q.ZoneId);
        if (q.DeviceId.HasValue) query = query.Where(a => a.IotDeviceId == q.DeviceId);
        if (q.ActuatorType.HasValue) query = query.Where(a => a.ActuatorType == q.ActuatorType);
        if (q.IsActive.HasValue) query = query.Where(a => a.IsActive == q.IsActive);
        return await query.OrderBy(a => a.Id).ToPagedAsync(q, ct);
    }

    public Task<Actuator> GetByIdAsync(int id, CancellationToken ct = default) => access.GetActuatorAsync(id, ct);

    public async Task<Actuator> CreateAsync(CreateActuatorDto dto, CancellationToken ct = default)
    {
        var device = await access.GetDeviceAsync(dto.IotDeviceId, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == device.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        if (device.DeviceType == DeviceType.SensorStation)
            throw new BadRequestException("Thiết bị chấp hành phải gắn vào bộ điều khiển (ActuatorController) hoặc Gateway");
        await EnsurePinFreeAsync(device.Id, dto.ChannelPin, null, ct);

        var actuator = new Actuator
        {
            IotDeviceId = device.Id,
            Name = dto.Name.Trim(),
            ActuatorType = dto.ActuatorType,
            ChannelPin = dto.ChannelPin,
            IsActive = false,
            Description = dto.Description
        };
        uow.Actuators.Add(actuator);
        await uow.SaveChangesAsync(ct);
        return actuator;
    }

    public async Task<Actuator> UpdateAsync(int id, UpdateActuatorDto dto, CancellationToken ct = default)
    {
        var actuator = await access.GetActuatorAsync(id, ct);
        var farmId = await uow.IotDevices.QueryNoTracking().Where(d => d.Id == actuator.IotDeviceId).Select(d => d.Zone!.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        await EnsurePinFreeAsync(actuator.IotDeviceId, dto.ChannelPin, id, ct);
        actuator.Name = dto.Name.Trim();
        actuator.ActuatorType = dto.ActuatorType;
        actuator.ChannelPin = dto.ChannelPin;
        actuator.Description = dto.Description;
        await uow.SaveChangesAsync(ct);
        return actuator;
    }

    public async Task<Actuator> ControlAsync(int id, ControlActuatorDto dto, CancellationToken ct = default)
    {
        var actuator = await access.GetActuatorAsync(id, ct);
        var info = await uow.IotDevices.QueryNoTracking().Where(d => d.Id == actuator.IotDeviceId)
            .Select(d => new { d.Status, d.Zone!.FarmId }).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(info.FarmId, ct);
        if (dto.TurnOn && info.Status == DeviceStatus.Maintenance)
            throw new BadRequestException("Bộ điều khiển đang bảo trì, không thể bật thiết bị");

        await control.SetStateAsync(actuator, dto.TurnOn, CommandSource.Manual, currentUser.Name,
            dto.Reason ?? "Điều khiển thủ công", dto.TurnOn ? dto.DurationMinutes : null, ct);
        return actuator;
    }

    public async Task<Actuator> ToggleAsync(int id, CancellationToken ct = default)
    {
        var actuator = await access.GetActuatorAsync(id, ct);
        return await ControlAsync(id, new ControlActuatorDto { TurnOn = !actuator.IsActive }, ct);
    }

    public async Task<PagedResult<ActuatorLog>> GetLogsAsync(int id, PagedQuery paging, CancellationToken ct = default)
    {
        await access.GetActuatorAsync(id, ct);
        return await uow.ActuatorLogs.QueryNoTracking().Where(l => l.ActuatorId == id)
            .OrderByDescending(l => l.CreatedAt).ThenByDescending(l => l.Id).ToPagedAsync(paging, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var actuator = await access.GetActuatorAsync(id, ct);
        var farmId = await uow.IotDevices.QueryNoTracking().Where(d => d.Id == actuator.IotDeviceId).Select(d => d.Zone!.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        uow.AutomationRules.RemoveRange(await uow.AutomationRules.Query().Where(r => r.ActuatorId == id).ToListAsync(ct));
        uow.Actuators.Remove(actuator);
        await uow.SaveChangesAsync(ct);
    }

    private async Task EnsurePinFreeAsync(int deviceId, int pin, int? excludeId, CancellationToken ct)
    {
        if (await uow.Actuators.AnyAsync(a => a.IotDeviceId == deviceId && a.ChannelPin == pin && a.Id != excludeId, ct))
            throw new ConflictException($"Kênh/chân {pin} của bộ điều khiển đã được sử dụng");
    }
}
