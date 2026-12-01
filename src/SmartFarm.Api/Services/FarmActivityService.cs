using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IFarmActivityService
{
    Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery query, CancellationToken ct = default);
    Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default);
    Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default);
    Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class FarmActivityService(IUnitOfWork uow, IAccessService access, IFileService files) : IFarmActivityService
{
    private IQueryable<FarmActivity> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return uow.FarmActivities.Query().Where(a => seasonIds.Contains(a.PlantingSeasonId));
    }

    public async Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery q, CancellationToken ct = default)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(a => a.PlantingSeasonId == q.PlantingSeasonId);
        if (q.ActivityType.HasValue) query = query.Where(a => a.ActivityType == q.ActivityType);
        if (q.From.HasValue) query = query.Where(a => a.PerformedAt >= q.From);
        if (q.To.HasValue) query = query.Where(a => a.PerformedAt <= q.To);
        return await query.OrderByDescending(a => a.PerformedAt).ThenByDescending(a => a.Id).ToPagedAsync(q, ct);
    }

    public async Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(a => a.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{id}");

    public async Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        var activity = new FarmActivity { PlantingSeasonId = season.Id, CreatedAt = DateTime.UtcNow };
        Map(dto, activity);
        uow.FarmActivities.Add(activity);
        await uow.SaveChangesAsync(ct);
        return activity;
    }

    public async Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var activity = await GetByIdAsync(id, ct);
        if (dto.PlantingSeasonId != activity.PlantingSeasonId)
            activity.PlantingSeasonId = (await access.GetSeasonAsync(dto.PlantingSeasonId, ct)).Id;
        Map(dto, activity);
        await uow.SaveChangesAsync(ct);
        return activity;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        uow.FarmActivities.Remove(await GetByIdAsync(id, ct));
        await uow.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.FarmActivity, [id], ct);
    }

    private static void Map(CreateFarmActivityDto dto, FarmActivity a)
    {
        a.ActivityType = dto.ActivityType;
        a.PerformedAt = dto.PerformedAt;
        a.Material = dto.Material;
        a.Quantity = dto.Quantity;
        a.Unit = dto.Unit;
        a.Cost = dto.Cost;
        a.PerformedBy = dto.PerformedBy;
        a.Notes = dto.Notes;
    }
}
