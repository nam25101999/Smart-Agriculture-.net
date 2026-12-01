using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

public interface IZoneService
{
    Task<PagedResult<Zone>> GetPagedAsync(ZoneQuery query, CancellationToken ct = default);
    Task<Zone> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Zone> CreateAsync(CreateZoneDto dto, CancellationToken ct = default);
    Task<Zone> UpdateAsync(int id, UpdateZoneDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<ZoneConditionsDto> GetConditionsAsync(int id, CancellationToken ct = default);
    Task<List<ZoneConditionsDto>> BuildConditionsAsync(IReadOnlyList<Zone> zones, CancellationToken ct = default);
}

public class ZoneService(AppDbContext db, IAccessService access, IFileService files) : IZoneService
{
    public async Task<PagedResult<Zone>> GetPagedAsync(ZoneQuery q, CancellationToken ct = default)
    {
        var query = access.Zones().AsNoTracking();
        if (q.FarmId.HasValue) query = query.Where(z => z.FarmId == q.FarmId);
        if (q.ZoneType.HasValue) query = query.Where(z => z.ZoneType == q.ZoneType);
        if (q.IsActive.HasValue) query = query.Where(z => z.IsActive == q.IsActive);
        return await query.OrderBy(z => z.Id).ToPagedAsync(q, ct);
    }

    public Task<Zone> GetByIdAsync(int id, CancellationToken ct = default) => access.GetZoneAsync(id, ct);

    public async Task<Zone> CreateAsync(CreateZoneDto dto, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(dto.FarmId, ct);
        await EnsureAreaFitsAsync(farm, dto.AreaM2, null, ct);

        var zone = new Zone
        {
            FarmId = farm.Id,
            Name = dto.Name.Trim(),
            ZoneType = dto.ZoneType,
            AreaM2 = dto.AreaM2,
            SoilType = dto.SoilType,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        db.Zones.Add(zone);
        await db.SaveChangesAsync(ct);
        return zone;
    }

    public async Task<Zone> UpdateAsync(int id, UpdateZoneDto dto, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(id, ct);
        var farm = await db.Farms.FirstAsync(f => f.Id == zone.FarmId, ct);
        await EnsureAreaFitsAsync(farm, dto.AreaM2, zone.Id, ct);

        zone.Name = dto.Name.Trim();
        zone.ZoneType = dto.ZoneType;
        zone.AreaM2 = dto.AreaM2;
        zone.SoilType = dto.SoilType;
        zone.IsActive = dto.IsActive;
        await db.SaveChangesAsync(ct);
        return zone;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(id, ct);
        if (await db.PlantingSeasons.AnyAsync(s => s.ZoneId == id, ct))
            throw new ConflictException("Khu vực còn dữ liệu vụ mùa. Hãy xóa vụ mùa hoặc chuyển khu vực sang không hoạt động.");

        db.Alerts.RemoveRange(await db.Alerts.Where(a => a.ZoneId == id).ToListAsync(ct));
        db.AutomationRules.RemoveRange(await db.AutomationRules.Where(r => r.ZoneId == id).ToListAsync(ct));
        db.IrrigationLogs.RemoveRange(await db.IrrigationLogs.Where(l => l.ZoneId == id).ToListAsync(ct));
        db.Zones.Remove(zone);
        await db.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.Zone, [id], ct);
    }

    public async Task<ZoneConditionsDto> GetConditionsAsync(int id, CancellationToken ct = default)
    {
        var zone = await access.GetZoneAsync(id, ct);
        return (await BuildConditionsAsync([zone], ct))[0];
    }

    public async Task<List<ZoneConditionsDto>> BuildConditionsAsync(IReadOnlyList<Zone> zones, CancellationToken ct = default)
    {
        var result = new List<ZoneConditionsDto>();
        foreach (var zone in zones)
        {
            var latest = await db.SensorData.AsNoTracking()
                .Where(s => s.ZoneId == zone.Id)
                .OrderByDescending(s => s.RecordedAt)
                .FirstOrDefaultAsync(ct);

            var season = await db.PlantingSeasons.AsNoTracking().Include(s => s.Crop)
                .Where(s => s.ZoneId == zone.Id && (s.Status == SeasonStatus.Growing || s.Status == SeasonStatus.Harvesting))
                .OrderByDescending(s => s.StartDate)
                .FirstOrDefaultAsync(ct);
            var crop = season?.Crop;

            result.Add(new ZoneConditionsDto
            {
                ZoneId = zone.Id,
                ZoneName = zone.Name,
                CurrentCrop = crop?.Name,
                ActiveSeasonCode = season?.SeasonCode,
                LatestReading = latest,
                ActiveActuators = await db.Actuators.CountAsync(a => a.IotDevice!.ZoneId == zone.Id && a.IsActive, ct),
                UnresolvedAlerts = await db.Alerts.CountAsync(a => a.ZoneId == zone.Id && !a.IsResolved, ct),
                Metrics =
                [
                    Metric("Temperature", latest?.Temperature, crop?.OptimalTempMin, crop?.OptimalTempMax),
                    Metric("Humidity", latest?.Humidity, crop?.OptimalHumidityMin, crop?.OptimalHumidityMax),
                    Metric("SoilMoisture", latest?.SoilMoisture, crop?.OptimalSoilMoistureMin, crop?.OptimalSoilMoistureMax),
                    Metric("SoilPh", latest?.SoilPh, crop?.OptimalPhMin, crop?.OptimalPhMax),
                    Metric("LightLux", latest?.LightLux, null, null),
                    Metric("Co2Ppm", latest?.Co2Ppm, null, null)
                ]
            });
        }
        return result;
    }

    private static MetricStatusDto Metric(string name, decimal? value, decimal? min, decimal? max) => new()
    {
        Metric = name,
        Value = value,
        OptimalMin = min,
        OptimalMax = max,
        Status = ThresholdEvaluator.Classify(value, min, max)
    };

    private async Task EnsureAreaFitsAsync(Farm farm, decimal area, int? excludeZoneId, CancellationToken ct)
    {
        var used = await db.Zones.Where(z => z.FarmId == farm.Id && z.Id != excludeZoneId)
            .SumAsync(z => (decimal?)z.AreaM2, ct) ?? 0;
        if (used + area > farm.AreaM2)
            throw new BadRequestException(
                $"Tổng diện tích khu vực ({used + area:0.##} m²) vượt diện tích nông trại ({farm.AreaM2:0.##} m²)");
    }
}
