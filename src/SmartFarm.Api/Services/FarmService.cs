using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IFarmService
{
    Task<PagedResult<Farm>> GetPagedAsync(FarmQuery query, CancellationToken ct = default);
    Task<Farm> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Farm> CreateAsync(CreateFarmDto dto, CancellationToken ct = default);
    Task<Farm> UpdateAsync(int id, UpdateFarmDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<FarmSummaryDto> GetSummaryAsync(int id, CancellationToken ct = default);
    Task<WeatherForecastDto> GetWeatherAsync(int id, CancellationToken ct = default);
}

public class FarmService(IUnitOfWork uow, IAccessService access, ICurrentUser currentUser, IZoneService zoneService,
    IFileService files, IWeatherService weather)
    : IFarmService
{
    public async Task<PagedResult<Farm>> GetPagedAsync(FarmQuery q, CancellationToken ct = default)
    {
        var query = access.Farms().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(f => f.Name.Contains(q.Search) || f.Location.Contains(q.Search));
        if (q.UserId.HasValue) query = query.Where(f => f.UserId == q.UserId);
        var page = await query.OrderBy(f => f.Id).ToPagedAsync(q, ct);

        if (page.Items.Count > 0)
        {
            if (currentUser.CanAccessAllFarms)
            {
                foreach (var f in page.Items) f.MyRole = FarmRole.Owner;
            }
            else
            {
                var uid = currentUser.UserId ?? -1;
                var farmIds = page.Items.Select(f => f.Id).ToList();
                var roles = await uow.FarmMembers.QueryNoTracking()
                    .Where(m => farmIds.Contains(m.FarmId) && m.UserId == uid)
                    .ToDictionaryAsync(m => m.FarmId, m => m.Role, ct);
                foreach (var f in page.Items)
                    f.MyRole = f.UserId == uid ? FarmRole.Owner : roles.GetValueOrDefault(f.Id, FarmRole.Viewer);
            }
        }
        return page;
    }

    public async Task<Farm> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        farm.MyRole = await access.GetFarmRoleAsync(id, ct);
        return farm;
    }

    public async Task<Farm> CreateAsync(CreateFarmDto dto, CancellationToken ct = default)
    {
        var farm = new Farm
        {
            Name = dto.Name.Trim(),
            Location = dto.Location.Trim(),
            AreaM2 = dto.AreaM2,
            Latitude = dto.Latitude,
            Longitude = dto.Longitude,
            UserId = await ResolveOwnerAsync(dto.UserId, ct),
            CreatedAt = DateTime.UtcNow
        };
        uow.Farms.Add(farm);
        await uow.SaveChangesAsync(ct);
        farm.MyRole = FarmRole.Owner;
        return farm;
    }

    public async Task<Farm> UpdateAsync(int id, UpdateFarmDto dto, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        await access.EnsureCanManageFarmAsync(id, ct);
        farm.Name = dto.Name.Trim();
        farm.Location = dto.Location.Trim();
        farm.AreaM2 = dto.AreaM2;
        farm.Latitude = dto.Latitude;
        farm.Longitude = dto.Longitude;
        if (currentUser.CanAccessAllFarms && dto.UserId != farm.UserId)
        {
            farm.UserId = await ResolveOwnerAsync(dto.UserId, ct);
            if (farm.UserId.HasValue)
            {
                var dup = await uow.FarmMembers.Query()
                    .FirstOrDefaultAsync(m => m.FarmId == id && m.UserId == farm.UserId.Value, ct);
                if (dup != null) uow.FarmMembers.Remove(dup);
            }
        }
        farm.UpdatedAt = DateTime.UtcNow;
        await uow.SaveChangesAsync(ct);
        farm.MyRole = await access.GetFarmRoleAsync(id, ct);
        return farm;
    }

    public async Task<WeatherForecastDto> GetWeatherAsync(int id, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        if (farm.Latitude is not { } lat || farm.Longitude is not { } lon)
            throw new BadRequestException("Nông trại chưa có tọa độ (Latitude / Longitude) để lấy dự báo thời tiết");
        return await weather.GetForecastAsync(lat, lon, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        if (!currentUser.CanAccessAllFarms && farm.UserId != currentUser.UserId)
            throw new ForbiddenException("Chỉ chủ sở hữu gốc hoặc Admin/Manager mới được xóa nông trại");

        if (await uow.PlantingSeasons.AnyAsync(s => s.Zone!.FarmId == id, ct))
            throw new ConflictException("Nông trại còn dữ liệu vụ mùa. Hãy xóa các vụ mùa trước khi xóa nông trại.");

        // Dọn các bảng có FK NoAction (SQL Server không cho nhiều đường cascade)
        uow.Alerts.RemoveRange(await uow.Alerts.Query().Where(a => a.Zone!.FarmId == id).ToListAsync(ct));
        uow.AutomationRules.RemoveRange(await uow.AutomationRules.Query().Where(r => r.Zone!.FarmId == id).ToListAsync(ct));
        uow.IrrigationLogs.RemoveRange(await uow.IrrigationLogs.Query().Where(l => l.Zone!.FarmId == id).ToListAsync(ct));
        var zoneIds = await uow.Farms.GetZoneIdsAsync(id, ct);
        uow.Farms.Remove(farm);
        await uow.SaveChangesAsync(ct);

        await files.PurgeOwnersAsync(FileOwnerType.Farm, [id], ct);
        await files.PurgeOwnersAsync(FileOwnerType.Zone, zoneIds, ct);
    }

    public async Task<FarmSummaryDto> GetSummaryAsync(int id, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        var zones = await uow.Zones.QueryNoTracking().Where(z => z.FarmId == id).OrderBy(z => z.Id).ToListAsync(ct);

        var canViewFinance = await access.CanViewFinanceAsync(id, ct);
        var harvest = await uow.HarvestRecords.Query().Where(h => h.PlantingSeason!.Zone!.FarmId == id)
            .GroupBy(_ => 1)
            .Select(g => new { Kg = g.Sum(h => h.QuantityKg), Revenue = g.Sum(h => h.QuantityKg * (h.UnitPrice ?? 0)) })
            .FirstOrDefaultAsync(ct);

        return new FarmSummaryDto
        {
            FarmId = farm.Id,
            FarmName = farm.Name,
            AreaM2 = farm.AreaM2,
            ZoneCount = zones.Count,
            DeviceCount = await uow.IotDevices.CountAsync(d => d.Zone!.FarmId == id, ct),
            OnlineDeviceCount = await uow.IotDevices.CountAsync(d => d.Zone!.FarmId == id && d.Status == DeviceStatus.Online, ct),
            ActiveSeasonCount = await uow.PlantingSeasons.CountAsync(s => s.Zone!.FarmId == id &&
                (s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting), ct),
            UnresolvedAlertCount = await uow.Alerts.CountAsync(a => a.Zone!.FarmId == id && !a.IsResolved, ct),
            TotalHarvestKg = harvest?.Kg ?? 0,
            TotalRevenue = canViewFinance ? (harvest?.Revenue ?? 0) : 0,
            CanViewFinance = canViewFinance,
            Zones = await zoneService.BuildConditionsAsync(zones, ct)
        };
    }

    private async Task<int?> ResolveOwnerAsync(int? requestedOwner, CancellationToken ct)
    {
        // Farmer luôn tạo nông trại cho chính mình
        if (!currentUser.CanAccessAllFarms) return currentUser.RequireUserId();
        if (requestedOwner == null) return currentUser.UserId;
        if (!await uow.Users.AnyAsync(u => u.Id == requestedOwner, ct))
            throw new BadRequestException($"Người dùng #{requestedOwner} không tồn tại");
        return requestedOwner;
    }
}
