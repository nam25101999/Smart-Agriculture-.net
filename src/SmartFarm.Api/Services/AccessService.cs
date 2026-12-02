using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

/// <summary>
/// Phân quyền theo dữ liệu: Admin/Manager thấy toàn bộ, Farmer thấy nông trại mình sở hữu
/// hoặc được chia sẻ qua FarmMembers. Tài nguyên ngoài phạm vi trả về 404 để không lộ sự tồn tại.
/// </summary>
public interface IAccessService
{
    IQueryable<Farm> Farms();
    IQueryable<Zone> Zones();
    IQueryable<IotDevice> Devices();
    IQueryable<Actuator> Actuators();
    IQueryable<PlantingSeason> Seasons();

    /// <summary>Các nông trại mà người dùng hiện tại có quyền quản lý tài chính (Admin/Manager, chủ gốc hoặc FarmRole.Owner)</summary>
    IQueryable<Farm> FinanceFarms();
    IQueryable<PlantingSeason> FinanceSeasons();

    Task<Farm> GetFarmAsync(int id, CancellationToken ct = default);
    Task<Zone> GetZoneAsync(int id, CancellationToken ct = default);
    Task<IotDevice> GetDeviceAsync(int id, CancellationToken ct = default);
    Task<Actuator> GetActuatorAsync(int id, CancellationToken ct = default);
    Task<PlantingSeason> GetSeasonAsync(int id, CancellationToken ct = default);

    /// <summary>Vai trò hiệu lực của người dùng hiện tại trên nông trại</summary>
    Task<FarmRole> GetFarmRoleAsync(int farmId, CancellationToken ct = default);

    /// <summary>Kiểm tra có quyền xem/chỉnh sửa dữ liệu tài chính (đơn giá, chi phí, doanh thu) của nông trại</summary>
    Task<bool> CanViewFinanceAsync(int farmId, CancellationToken ct = default);

    /// <summary>Yêu cầu quyền quản lý nông trại (Admin/Manager, chủ gốc hoặc FarmRole.Owner)</summary>
    Task EnsureCanManageFarmAsync(int farmId, CancellationToken ct = default);

    /// <summary>Yêu cầu quyền vận hành (ít nhất FarmRole.Worker — chặn Viewer)</summary>
    Task EnsureCanOperateFarmAsync(int farmId, CancellationToken ct = default);
}

public class AccessService(IUnitOfWork uow, ICurrentUser currentUser) : IAccessService
{
    private bool All => currentUser.CanAccessAllFarms;
    private int Uid => currentUser.UserId ?? -1;

    public IQueryable<Farm> Farms()
    {
        var all = All; var uid = Uid;
        return uow.Farms.Query().Where(f => all || f.UserId == uid || f.Members.Any(m => m.UserId == uid));
    }

    public IQueryable<Zone> Zones()
    {
        var all = All; var uid = Uid;
        return uow.Zones.Query().Where(z => all || z.Farm!.UserId == uid || z.Farm!.Members.Any(m => m.UserId == uid));
    }

    public IQueryable<IotDevice> Devices()
    {
        var all = All; var uid = Uid;
        return uow.IotDevices.Query().Where(d => all || d.Zone!.Farm!.UserId == uid || d.Zone!.Farm!.Members.Any(m => m.UserId == uid));
    }

    public IQueryable<Actuator> Actuators()
    {
        var all = All; var uid = Uid;
        return uow.Actuators.Query().Where(a => all || a.IotDevice!.Zone!.Farm!.UserId == uid || a.IotDevice!.Zone!.Farm!.Members.Any(m => m.UserId == uid));
    }

    public IQueryable<PlantingSeason> Seasons()
    {
        var all = All; var uid = Uid;
        return uow.PlantingSeasons.Query().Where(s => all || s.Zone!.Farm!.UserId == uid || s.Zone!.Farm!.Members.Any(m => m.UserId == uid));
    }

    public IQueryable<Farm> FinanceFarms()
    {
        var all = All; var uid = Uid;
        return uow.Farms.Query().Where(f => all || f.UserId == uid || f.Members.Any(m => m.UserId == uid && m.Role == FarmRole.Owner));
    }

    public IQueryable<PlantingSeason> FinanceSeasons()
    {
        var all = All; var uid = Uid;
        return uow.PlantingSeasons.Query().Where(s =>
            all || s.Zone!.Farm!.UserId == uid || s.Zone!.Farm!.Members.Any(m => m.UserId == uid && m.Role == FarmRole.Owner));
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

    public async Task<FarmRole> GetFarmRoleAsync(int farmId, CancellationToken ct = default)
    {
        var farm = await GetFarmAsync(farmId, ct);
        if (All || farm.UserId == Uid) return FarmRole.Owner;
        var role = await uow.FarmMembers.QueryNoTracking()
            .Where(m => m.FarmId == farmId && m.UserId == Uid)
            .Select(m => (FarmRole?)m.Role)
            .FirstOrDefaultAsync(ct);
        return role ?? FarmRole.Viewer;
    }

    public async Task<bool> CanViewFinanceAsync(int farmId, CancellationToken ct = default) =>
        await GetFarmRoleAsync(farmId, ct) == FarmRole.Owner;

    public async Task EnsureCanManageFarmAsync(int farmId, CancellationToken ct = default)
    {
        if (await GetFarmRoleAsync(farmId, ct) != FarmRole.Owner)
            throw new ForbiddenException("Chỉ chủ nông trại hoặc quản lý mới có quyền thực hiện thao tác này");
    }

    public async Task EnsureCanOperateFarmAsync(int farmId, CancellationToken ct = default)
    {
        if (await GetFarmRoleAsync(farmId, ct) < FarmRole.Worker)
            throw new ForbiddenException("Tài khoản chỉ có quyền xem tại nông trại này");
    }
}
