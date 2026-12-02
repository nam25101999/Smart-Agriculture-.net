using Microsoft.EntityFrameworkCore;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Repositories;

/// <summary>Repository riêng: các truy vấn đặc thù ngoài thao tác chung của IRepository</summary>
public interface IFarmRepository : IRepository<Farm>
{
    /// <summary>Id các nông trại thuộc sở hữu của người dùng</summary>
    Task<List<int>> GetIdsOwnedByAsync(int userId, CancellationToken ct = default);

    Task<bool> IsOwnedByAsync(int farmId, int userId, CancellationToken ct = default);

    /// <summary>Id các khu vực của nông trại</summary>
    Task<List<int>> GetZoneIdsAsync(int farmId, CancellationToken ct = default);
}

public class FarmRepository(AppDbContext context) : Repository<Farm>(context), IFarmRepository
{
    public Task<List<int>> GetIdsOwnedByAsync(int userId, CancellationToken ct = default) =>
        Set.Where(f => f.UserId == userId || f.Members.Any(m => m.UserId == userId))
            .Select(f => f.Id).ToListAsync(ct);

    public Task<bool> IsOwnedByAsync(int farmId, int userId, CancellationToken ct = default) =>
        Set.AnyAsync(f => f.Id == farmId && (f.UserId == userId || f.Members.Any(m => m.UserId == userId)), ct);

    public Task<List<int>> GetZoneIdsAsync(int farmId, CancellationToken ct = default) =>
        Context.Zones.Where(z => z.FarmId == farmId).Select(z => z.Id).ToListAsync(ct);
}
