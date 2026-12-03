using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IIotDeviceService
{
    Task<PagedResult<IotDevice>> GetPagedAsync(DeviceQuery query, CancellationToken ct = default);
    Task<IotDevice> GetByIdAsync(int id, CancellationToken ct = default);
    Task<DeviceCredentialsDto> CreateAsync(CreateIotDeviceDto dto, CancellationToken ct = default);
    Task<IotDevice> UpdateAsync(int id, UpdateIotDeviceDto dto, CancellationToken ct = default);
    Task<DeviceCredentialsDto> RegenerateKeyAsync(int id, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);

    /// <summary>Xoá số đo, cảnh báo, nhật ký bật/tắt và tưới của nông trại; tắt thiết bị chấp hành, đưa thiết bị về Offline</summary>
    Task<TelemetryResetResultDto> ResetTelemetryAsync(int farmId, CancellationToken ct = default);

    /// <summary>Xác thực thiết bị bằng mã + khóa API (dùng cho cổng IoT)</summary>
    Task<IotDevice?> AuthenticateAsync(string deviceCode, string apiKey, CancellationToken ct = default);
}

public class IotDeviceService(IUnitOfWork uow, IAccessService access) : IIotDeviceService
{
    public async Task<PagedResult<IotDevice>> GetPagedAsync(DeviceQuery q, CancellationToken ct = default)
    {
        var query = access.Devices().AsNoTracking();
        if (q.FarmId.HasValue) query = query.Where(d => d.Zone!.FarmId == q.FarmId);
        if (q.ZoneId.HasValue) query = query.Where(d => d.ZoneId == q.ZoneId);
        if (q.DeviceType.HasValue) query = query.Where(d => d.DeviceType == q.DeviceType);
        if (q.Status.HasValue) query = query.Where(d => d.Status == q.Status);
        return await query.OrderBy(d => d.Id).ToPagedAsync(q, ct);
    }

    public Task<IotDevice> GetByIdAsync(int id, CancellationToken ct = default) => access.GetDeviceAsync(id, ct);

    public async Task<DeviceCredentialsDto> CreateAsync(CreateIotDeviceDto dto, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(dto.ZoneId, ct);
        await access.EnsureCanManageFarmAsync(zone.FarmId, ct);
        var code = dto.DeviceCode.Trim().ToUpperInvariant();
        if (await uow.IotDevices.AnyAsync(d => d.DeviceCode == code, ct))
            throw new ConflictException($"Mã thiết bị {code} đã được đăng ký");

        var apiKey = SecurityHelper.GenerateToken();
        var device = new IotDevice
        {
            ZoneId = zone.Id,
            DeviceCode = code,
            Name = dto.Name.Trim(),
            DeviceType = dto.DeviceType,
            Status = DeviceStatus.Offline, // chuyển Online khi thiết bị gửi heartbeat đầu tiên
            IpAddress = dto.IpAddress,
            FirmwareVersion = dto.FirmwareVersion,
            ApiKeyHash = SecurityHelper.Sha256(apiKey),
            CreatedAt = DateTime.UtcNow
        };
        uow.IotDevices.Add(device);
        await uow.SaveChangesAsync(ct);
        return new DeviceCredentialsDto { Device = device, ApiKey = apiKey };
    }

    public async Task<IotDevice> UpdateAsync(int id, UpdateIotDeviceDto dto, CancellationToken ct = default)
    {
        var device = await access.GetDeviceAsync(id, ct);
        var currentFarmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == device.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(currentFarmId, ct);
        if (dto.ZoneId != device.ZoneId)
        {
            var targetZone = await access.GetZoneAsync(dto.ZoneId, ct);
            await access.EnsureCanManageFarmAsync(targetZone.FarmId, ct);
            // Luật tự động của khu vực cũ trỏ tới actuator của thiết bị này sẽ không còn đúng
            var actuatorIds = uow.Actuators.Query().Where(a => a.IotDeviceId == id).Select(a => a.Id);
            if (await uow.AutomationRules.AnyAsync(r => actuatorIds.Contains(r.ActuatorId), ct))
                throw new ConflictException("Thiết bị đang được dùng trong luật tự động hóa. Hãy xóa/sửa luật trước khi chuyển khu vực.");
            device.ZoneId = dto.ZoneId;
        }

        device.Name = dto.Name.Trim();
        device.DeviceType = dto.DeviceType;
        device.IpAddress = dto.IpAddress;
        device.FirmwareVersion = dto.FirmwareVersion;
        if (dto.Status.HasValue) device.Status = dto.Status.Value;
        await uow.SaveChangesAsync(ct);
        return device;
    }

    public async Task<DeviceCredentialsDto> RegenerateKeyAsync(int id, CancellationToken ct = default)
    {
        var device = await access.GetDeviceAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == device.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        var apiKey = SecurityHelper.GenerateToken();
        device.ApiKeyHash = SecurityHelper.Sha256(apiKey);
        await uow.SaveChangesAsync(ct);
        return new DeviceCredentialsDto { Device = device, ApiKey = apiKey };
    }

    public async Task<TelemetryResetResultDto> ResetTelemetryAsync(int farmId, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(farmId, ct);
        await access.EnsureCanManageFarmAsync(farm.Id, ct);

        var zoneIds = await uow.Zones.QueryNoTracking().Where(z => z.FarmId == farm.Id).Select(z => z.Id).ToListAsync(ct);
        var devices = await uow.IotDevices.Query().Where(d => zoneIds.Contains(d.ZoneId)).ToListAsync(ct);
        var deviceIds = devices.Select(d => d.Id).ToList();
        var actuators = await uow.Actuators.Query().Where(a => deviceIds.Contains(a.IotDeviceId)).ToListAsync(ct);
        var actuatorIds = actuators.Select(a => a.Id).ToList();

        var sensorData = await uow.SensorData.Query()
            .Where(s => (s.ZoneId != null && zoneIds.Contains(s.ZoneId.Value)) || (s.IotDeviceId != null && deviceIds.Contains(s.IotDeviceId.Value)))
            .ToListAsync(ct);
        var alerts = await uow.Alerts.Query().Where(a => zoneIds.Contains(a.ZoneId)).ToListAsync(ct);
        var actuatorLogs = await uow.ActuatorLogs.Query().Where(l => actuatorIds.Contains(l.ActuatorId)).ToListAsync(ct);
        var irrigationLogs = await uow.IrrigationLogs.Query().Where(l => zoneIds.Contains(l.ZoneId)).ToListAsync(ct);

        uow.SensorData.RemoveRange(sensorData);
        uow.Alerts.RemoveRange(alerts);
        uow.ActuatorLogs.RemoveRange(actuatorLogs);
        uow.IrrigationLogs.RemoveRange(irrigationLogs);

        foreach (var a in actuators) { a.IsActive = false; a.AutoOffAt = null; a.LastTriggeredAt = null; }
        foreach (var d in devices)
        {
            if (d.Status != DeviceStatus.Maintenance) d.Status = DeviceStatus.Offline;
            d.LastPingAt = null;
        }
        // Đặt lại thời gian chờ để luật tự động chạy được ngay với dữ liệu thật
        var rules = await uow.AutomationRules.Query().Where(r => zoneIds.Contains(r.ZoneId)).ToListAsync(ct);
        foreach (var r in rules) r.LastTriggeredAt = null;

        await uow.SaveChangesAsync(ct);
        return new TelemetryResetResultDto
        {
            SensorDataDeleted = sensorData.Count,
            AlertsDeleted = alerts.Count,
            ActuatorLogsDeleted = actuatorLogs.Count,
            IrrigationLogsDeleted = irrigationLogs.Count,
            DevicesReset = devices.Count,
        };
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var device = await access.GetDeviceAsync(id, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == device.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);
        var actuatorIds = uow.Actuators.Query().Where(a => a.IotDeviceId == id).Select(a => a.Id);

        uow.AutomationRules.RemoveRange(await uow.AutomationRules.Query().Where(r => actuatorIds.Contains(r.ActuatorId)).ToListAsync(ct));
        var alerts = await uow.Alerts.Query().Where(a => a.IotDeviceId == id).ToListAsync(ct);
        foreach (var a in alerts) a.IotDeviceId = null; // giữ lịch sử cảnh báo
        uow.IotDevices.Remove(device);
        await uow.SaveChangesAsync(ct);
    }

    public async Task<IotDevice?> AuthenticateAsync(string deviceCode, string apiKey, CancellationToken ct = default)
    {
        var code = deviceCode.Trim().ToUpperInvariant();
        var device = await uow.IotDevices.Query().Include(d => d.Zone).FirstOrDefaultAsync(d => d.DeviceCode == code, ct);
        if (device == null || !SecurityHelper.HashEquals(device.ApiKeyHash, apiKey)) return null;
        return device;
    }
}
