using Microsoft.EntityFrameworkCore;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Repositories;

/// <summary>Repository riêng: các truy vấn đặc thù ngoài thao tác chung của IRepository</summary>
public interface ISensorDataRepository : IRepository<SensorData>
{
    /// <summary>Số đo mới nhất của một khu vực</summary>
    Task<SensorData?> GetLatestForZoneAsync(int zoneId, CancellationToken ct = default);

    /// <summary>Xóa dữ liệu cũ hơn thời điểm cho trước (dọn dẹp định kỳ)</summary>
    Task<int> DeleteOlderThanAsync(DateTime cutoffUtc, CancellationToken ct = default);
}

public class SensorDataRepository(AppDbContext context) : Repository<SensorData>(context), ISensorDataRepository
{
    public Task<SensorData?> GetLatestForZoneAsync(int zoneId, CancellationToken ct = default) =>
        Set.AsNoTracking().Where(s => s.ZoneId == zoneId)
            .OrderByDescending(s => s.RecordedAt).ThenByDescending(s => s.Id)
            .FirstOrDefaultAsync(ct);

    public Task<int> DeleteOlderThanAsync(DateTime cutoffUtc, CancellationToken ct = default) =>
        Set.Where(s => s.RecordedAt < cutoffUtc).ExecuteDeleteAsync(ct);
}
