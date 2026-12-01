using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

/// <summary>
/// Phân quyền theo dữ liệu: Admin/Manager thấy toàn bộ, Farmer chỉ thấy nông trại của mình.
/// Tài nguyên ngoài phạm vi được trả về 404 để không lộ sự tồn tại.
/// </summary>
public interface IAccessService
{
    IQueryable<Farm> Farms();
    IQueryable<Zone> Zones();
    IQueryable<IotDevice> Devices();
    IQueryable<Actuator> Actuators();
    IQueryable<PlantingSeason> Seasons();

    Task<Farm> GetFarmAsync(int id, CancellationToken ct = default);
    Task<Zone> GetZoneAsync(int id, CancellationToken ct = default);
    Task<IotDevice> GetDeviceAsync(int id, CancellationToken ct = default);
    Task<Actuator> GetActuatorAsync(int id, CancellationToken ct = default);
    Task<PlantingSeason> GetSeasonAsync(int id, CancellationToken ct = default);
}

public class AccessService(IUnitOfWork uow, ICurrentUser currentUser) : IAccessService
{
    private bool All => currentUser.CanAccessAllFarms;
    private int Uid => currentUser.UserId ?? -1;

    public IQueryable<Farm> Farms()
    {
        var all = All; var uid = Uid;
        return uow.Farms.Query().Where(f => all || f.UserId == uid);
    }

    public IQueryable<Zone> Zones()
    {
        var all = All; var uid = Uid;
        return uow.Zones.Query().Where(z => all || z.Farm!.UserId == uid);
    }

    public IQueryable<IotDevice> Devices()
    {
        var all = All; var uid = Uid;
        return uow.IotDevices.Query().Where(d => all || d.Zone!.Farm!.UserId == uid);
    }

    public IQueryable<Actuator> Actuators()
    {
        var all = All; var uid = Uid;
        return uow.Actuators.Query().Where(a => all || a.IotDevice!.Zone!.Farm!.UserId == uid);
    }

    public IQueryable<PlantingSeason> Seasons()
    {
        var all = All; var uid = Uid;
        return uow.PlantingSeasons.Query().Where(s => all || s.Zone!.Farm!.UserId == uid);
    }

    public async Task<Farm> GetFarmAsync(int id, CancellationToken ct = default) =>
        await Farms().FirstOrDefaultAsync(f => f.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy nông trại #{id}");

    public async Task<Zone> GetZoneAsync(int id, CancellationToken ct = default) =>
        await Zones().FirstOrDefaultAsync(z => z.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy khu vực #{id}");

    public async Task<IotDevice> GetDeviceAsync(int id, CancellationToken ct = default) =>
        await Devices().FirstOrDefaultAsync(d => d.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy thiết bị IoT #{id}");

    public async Task<Actuator> GetActuatorAsync(int id, CancellationToken ct = default) =>
        await Actuators().FirstOrDefaultAsync(a => a.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy thiết bị chấp hành #{id}");

    public async Task<PlantingSeason> GetSeasonAsync(int id, CancellationToken ct = default) =>
        await Seasons().FirstOrDefaultAsync(s => s.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy vụ mùa #{id}");
}
