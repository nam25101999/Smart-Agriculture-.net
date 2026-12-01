using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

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

public class FarmService(AppDbContext db, IAccessService access, ICurrentUser currentUser, IZoneService zoneService,
    IFileService files, IWeatherService weather)
    : IFarmService
{
    public async Task<PagedResult<Farm>> GetPagedAsync(FarmQuery q, CancellationToken ct = default)
    {
        var query = access.Farms().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(f => f.Name.Contains(q.Search) || f.Location.Contains(q.Search));
        if (q.UserId.HasValue) query = query.Where(f => f.UserId == q.UserId);
        return await query.OrderBy(f => f.Id).ToPagedAsync(q, ct);
    }

    public Task<Farm> GetByIdAsync(int id, CancellationToken ct = default) => access.GetFarmAsync(id, ct);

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
        db.Farms.Add(farm);
        await db.SaveChangesAsync(ct);
        return farm;
    }

    public async Task<Farm> UpdateAsync(int id, UpdateFarmDto dto, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        farm.Name = dto.Name.Trim();
        farm.Location = dto.Location.Trim();
        farm.AreaM2 = dto.AreaM2;
        farm.Latitude = dto.Latitude;
        farm.Longitude = dto.Longitude;
        if (currentUser.CanAccessAllFarms && dto.UserId != farm.UserId)
            farm.UserId = await ResolveOwnerAsync(dto.UserId, ct);
        farm.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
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

        if (await db.PlantingSeasons.AnyAsync(s => s.Zone!.FarmId == id, ct))
            throw new ConflictException("Nông trại còn dữ liệu vụ mùa. Hãy xóa các vụ mùa trước khi xóa nông trại.");

        // Dọn các bảng có FK NoAction (SQL Server không cho nhiều đường cascade)
        db.Alerts.RemoveRange(await db.Alerts.Where(a => a.Zone!.FarmId == id).ToListAsync(ct));
        db.AutomationRules.RemoveRange(await db.AutomationRules.Where(r => r.Zone!.FarmId == id).ToListAsync(ct));
        db.IrrigationLogs.RemoveRange(await db.IrrigationLogs.Where(l => l.Zone!.FarmId == id).ToListAsync(ct));
        var zoneIds = await db.Zones.Where(z => z.FarmId == id).Select(z => z.Id).ToListAsync(ct);
        db.Farms.Remove(farm);
        await db.SaveChangesAsync(ct);

        await files.PurgeOwnersAsync(FileOwnerType.Farm, [id], ct);
        await files.PurgeOwnersAsync(FileOwnerType.Zone, zoneIds, ct);
    }

    public async Task<FarmSummaryDto> GetSummaryAsync(int id, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(id, ct);
        var zones = await db.Zones.AsNoTracking().Where(z => z.FarmId == id).OrderBy(z => z.Id).ToListAsync(ct);

        var harvest = await db.HarvestRecords.Where(h => h.PlantingSeason!.Zone!.FarmId == id)
            .GroupBy(_ => 1)
            .Select(g => new { Kg = g.Sum(h => h.QuantityKg), Revenue = g.Sum(h => h.QuantityKg * (h.UnitPrice ?? 0)) })
            .FirstOrDefaultAsync(ct);

        return new FarmSummaryDto
        {
            FarmId = farm.Id,
            FarmName = farm.Name,
            AreaM2 = farm.AreaM2,
            ZoneCount = zones.Count,
            DeviceCount = await db.IotDevices.CountAsync(d => d.Zone!.FarmId == id, ct),
            OnlineDeviceCount = await db.IotDevices.CountAsync(d => d.Zone!.FarmId == id && d.Status == DeviceStatus.Online, ct),
            ActiveSeasonCount = await db.PlantingSeasons.CountAsync(s => s.Zone!.FarmId == id &&
                (s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting), ct),
            UnresolvedAlertCount = await db.Alerts.CountAsync(a => a.Zone!.FarmId == id && !a.IsResolved, ct),
            TotalHarvestKg = harvest?.Kg ?? 0,
            TotalRevenue = harvest?.Revenue ?? 0,
            Zones = await zoneService.BuildConditionsAsync(zones, ct)
        };
    }

    private async Task<int?> ResolveOwnerAsync(int? requestedOwner, CancellationToken ct)
    {
        // Farmer luôn tạo nông trại cho chính mình
        if (!currentUser.CanAccessAllFarms) return currentUser.RequireUserId();
        if (requestedOwner == null) return currentUser.UserId;
        if (!await db.Users.AnyAsync(u => u.Id == requestedOwner, ct))
            throw new BadRequestException($"Người dùng #{requestedOwner} không tồn tại");
        return requestedOwner;
    }
}
