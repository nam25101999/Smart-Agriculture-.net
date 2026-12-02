using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface ISensorDataService
{
    Task<PagedResult<SensorData>> GetPagedAsync(SensorDataQuery query, CancellationToken ct = default, int maxPageSize = 500);

    /// <summary>Phân trang theo con trỏ (mới nhất trước), dùng cho cuộn vô hạn / đồng bộ dữ liệu lớn</summary>
    Task<CursorPage<SensorData>> GetPageByCursorAsync(SensorDataCursorQuery query, CancellationToken ct = default);
    Task<SensorData?> GetLatestAsync(int? zoneId, int? deviceId, CancellationToken ct = default);
    Task<List<SensorAggregateDto>> GetStatisticsAsync(SensorStatsQuery query, CancellationToken ct = default);

    /// <summary>Nhập số đo thủ công (người dùng đã đăng nhập) - chạy qua cùng pipeline với thiết bị</summary>
    Task<TelemetryResultDto> CreateManualAsync(CreateSensorDataDto dto, CancellationToken ct = default);
}

public class SensorDataService(IUnitOfWork uow, IAccessService access, ISensorProcessingService processing)
    : ISensorDataService
{
    private IQueryable<SensorData> Scoped()
    {
        var zoneIds = access.Zones().Select(z => z.Id);
        return uow.SensorData.Query().Where(s => s.ZoneId != null && zoneIds.Contains(s.ZoneId.Value));
    }

    public async Task<PagedResult<SensorData>> GetPagedAsync(SensorDataQuery q, CancellationToken ct = default, int maxPageSize = 500)
    {
        var query = Filter(Scoped().AsNoTracking(), q.ZoneId, q.DeviceId, q.From, q.To);
        if (q.FarmId.HasValue)
        {
            var farmZones = uow.Zones.Query().Where(z => z.FarmId == q.FarmId).Select(z => z.Id);
            query = query.Where(s => farmZones.Contains(s.ZoneId!.Value));
        }
        return await query.OrderByDescending(s => s.RecordedAt).ThenByDescending(s => s.Id).ToPagedAsync(q, ct, maxPageSize);
    }

    public async Task<CursorPage<SensorData>> GetPageByCursorAsync(SensorDataCursorQuery q, CancellationToken ct = default)
    {
        var query = Filter(Scoped().AsNoTracking(), q.ZoneId, q.DeviceId, q.From, q.To);
        if (q.FarmId.HasValue)
        {
            var farmZones = uow.Zones.Query().Where(z => z.FarmId == q.FarmId).Select(z => z.Id);
            query = query.Where(s => farmZones.Contains(s.ZoneId!.Value));
        }
        if (!string.IsNullOrEmpty(q.Cursor))
        {
            // Keyset: chỉ lấy các dòng "sau" con trỏ theo thứ tự (RecordedAt giảm dần, Id giảm dần) – dùng được index
            var (time, id) = Cursor.Decode(q.Cursor);
            query = query.Where(s => s.RecordedAt < time || (s.RecordedAt == time && s.Id < id));
        }

        var limit = Math.Clamp(q.Limit, 1, 1000);
        var rows = await query.OrderByDescending(s => s.RecordedAt).ThenByDescending(s => s.Id)
            .Take(limit + 1) // lấy dư 1 dòng để biết còn trang sau hay không
            .ToListAsync(ct);
        var hasMore = rows.Count > limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);
        return new CursorPage<SensorData>
        {
            Items = rows,
            NextCursor = hasMore ? Cursor.Encode(rows[^1].RecordedAt, rows[^1].Id) : null
        };
    }

    public async Task<SensorData?> GetLatestAsync(int? zoneId, int? deviceId, CancellationToken ct = default) =>
        await Filter(Scoped().AsNoTracking(), zoneId, deviceId, null, null)
            .OrderByDescending(s => s.RecordedAt).FirstOrDefaultAsync(ct);

    public async Task<List<SensorAggregateDto>> GetStatisticsAsync(SensorStatsQuery q, CancellationToken ct = default)
    {
        var to = q.To ?? DateTime.UtcNow;
        var from = q.From ?? to.AddHours(-24);
        if (from >= to) throw new BadRequestException("Thời gian bắt đầu phải trước thời gian kết thúc");
        if ((to - from).TotalDays > 366) throw new BadRequestException("Khoảng thời gian thống kê tối đa 366 ngày");

        var query = Filter(Scoped().AsNoTracking(), q.ZoneId, q.DeviceId, from, to);

        // Nhóm theo giờ hoặc theo ngày (Hour = -1 khi gom theo ngày)
        var byHour = q.Interval == AggregateInterval.Hour;
        var rows = await query
            .GroupBy(s => new
            {
                s.RecordedAt.Year,
                s.RecordedAt.Month,
                s.RecordedAt.Day,
                Hour = byHour ? s.RecordedAt.Hour : 0
            })
            .Select(g => new
            {
                g.Key,
                Count = g.Count(),
                AvgT = g.Average(x => x.Temperature), MinT = g.Min(x => x.Temperature), MaxT = g.Max(x => x.Temperature),
                AvgH = g.Average(x => x.Humidity), MinH = g.Min(x => x.Humidity), MaxH = g.Max(x => x.Humidity),
                AvgS = g.Average(x => x.SoilMoisture), MinS = g.Min(x => x.SoilMoisture), MaxS = g.Max(x => x.SoilMoisture),
                AvgPh = g.Average(x => x.SoilPh), AvgLux = g.Average(x => x.LightLux), AvgCo2 = g.Average(x => x.Co2Ppm)
            })
            .ToListAsync(ct);

        return rows
            .Select(r => new SensorAggregateDto
            {
                PeriodStart = new DateTime(r.Key.Year, r.Key.Month, r.Key.Day, r.Key.Hour, 0, 0, DateTimeKind.Utc),
                SampleCount = r.Count,
                AvgTemperature = Math.Round(r.AvgT, 2), MinTemperature = r.MinT, MaxTemperature = r.MaxT,
                AvgHumidity = Math.Round(r.AvgH, 2), MinHumidity = r.MinH, MaxHumidity = r.MaxH,
                AvgSoilMoisture = Math.Round(r.AvgS, 2), MinSoilMoisture = r.MinS, MaxSoilMoisture = r.MaxS,
                AvgSoilPh = r.AvgPh.HasValue ? Math.Round(r.AvgPh.Value, 2) : null,
                AvgLightLux = r.AvgLux.HasValue ? Math.Round(r.AvgLux.Value, 2) : null,
                AvgCo2Ppm = r.AvgCo2.HasValue ? Math.Round(r.AvgCo2.Value, 2) : null
            })
            .OrderBy(r => r.PeriodStart)
            .ToList();
    }

    public async Task<TelemetryResultDto> CreateManualAsync(CreateSensorDataDto dto, CancellationToken ct = default)
    {
        var code = dto.DeviceCode.Trim().ToUpperInvariant();
        var device = await access.Devices().Include(d => d.Zone).FirstOrDefaultAsync(d => d.DeviceCode == code, ct)
                     ?? throw new NotFoundException($"Không tìm thấy thiết bị {code}");
        await access.EnsureCanOperateFarmAsync(device.Zone!.FarmId, ct);

        return await processing.IngestAsync(device, new TelemetryDto
        {
            Temperature = dto.Temperature,
            Humidity = dto.Humidity,
            SoilMoisture = dto.SoilMoisture,
            SoilPh = dto.SoilPh,
            LightLux = dto.LightLux,
            Co2Ppm = dto.Co2Ppm,
            RecordedAt = dto.RecordedAt
        }, ct);
    }

    private static IQueryable<SensorData> Filter(IQueryable<SensorData> q, int? zoneId, int? deviceId, DateTime? from, DateTime? to)
    {
        if (zoneId.HasValue) q = q.Where(s => s.ZoneId == zoneId);
        if (deviceId.HasValue) q = q.Where(s => s.IotDeviceId == deviceId);
        if (from.HasValue) q = q.Where(s => s.RecordedAt >= from);
        if (to.HasValue) q = q.Where(s => s.RecordedAt <= to);
        return q;
    }
}
