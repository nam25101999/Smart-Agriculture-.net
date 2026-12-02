using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

public interface IFarmActivityService
{
    Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery query, CancellationToken ct = default);
    Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default);
    Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default);
    Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class FarmActivityService(
    IUnitOfWork uow,
    IAccessService access,
    ICurrentUser currentUser,
    IFileService files) : IFarmActivityService
{
    private IQueryable<FarmActivity> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return uow.FarmActivities.Query().Where(a => seasonIds.Contains(a.PlantingSeasonId));
    }

    private Task<FarmActivity?> FindTrackedAsync(int id, CancellationToken ct) =>
        Scoped().FirstOrDefaultAsync(a => a.Id == id, ct);

    public async Task<PagedResult<FarmActivity>> GetPagedAsync(ActivityQuery q, CancellationToken ct = default)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(a => a.PlantingSeasonId == q.PlantingSeasonId);
        if (q.ActivityType.HasValue) query = query.Where(a => a.ActivityType == q.ActivityType);
        if (q.From.HasValue) query = query.Where(a => a.PerformedAt >= q.From);
        if (q.To.HasValue) query = query.Where(a => a.PerformedAt <= q.To);
        var page = await query.OrderByDescending(a => a.PerformedAt).ThenByDescending(a => a.Id).ToPagedAsync(q, ct);

        if (page.Items.Count > 0 && !currentUser.CanAccessAllFarms)
        {
            var seasonIds = page.Items.Select(a => a.PlantingSeasonId).Distinct().ToList();
            var allowedSeasons = (await access.FinanceSeasons()
                .Where(s => seasonIds.Contains(s.Id))
                .Select(s => s.Id)
                .ToListAsync(ct)).ToHashSet();
            foreach (var a in page.Items)
            {
                if (!allowedSeasons.Contains(a.PlantingSeasonId)) a.Cost = 0;
            }
        }
        return page;
    }

    public async Task<FarmActivity> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var activity = await Scoped().AsNoTracking().FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{id}");
        if (!currentUser.CanAccessAllFarms &&
            !await access.FinanceSeasons().AnyAsync(s => s.Id == activity.PlantingSeasonId, ct))
        {
            activity.Cost = 0;
        }
        return activity;
    }

    public async Task<FarmActivity> CreateAsync(CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);

        if (!currentUser.CanAccessAllFarms && season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
            throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền bổ sung nhật ký canh tác");

        if (dto.Cost > 0 && !await access.CanViewFinanceAsync(farmId, ct))
            throw new ForbiddenException("Chỉ chủ nông trại hoặc quản lý mới được nhập chi phí canh tác");

        var activity = new FarmActivity { PlantingSeasonId = season.Id, CreatedAt = DateTime.UtcNow };
        Map(dto, activity);
        uow.FarmActivities.Add(activity);
        await uow.SaveChangesAsync(ct);
        return activity;
    }

    public async Task<FarmActivity> UpdateAsync(int id, CreateFarmActivityDto dto, CancellationToken ct = default)
    {
        var activity = await FindTrackedAsync(id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{id}");
        var season = await uow.PlantingSeasons.QueryNoTracking().Include(s => s.Zone).FirstAsync(s => s.Id == activity.PlantingSeasonId, ct);

        await access.EnsureCanManageFarmAsync(season.Zone!.FarmId, ct);
        if (!currentUser.CanAccessAllFarms && season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
            throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền chỉnh sửa nhật ký canh tác");

        if (dto.PlantingSeasonId != activity.PlantingSeasonId)
        {
            var targetSeason = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
            var targetFarmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == targetSeason.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
            await access.EnsureCanManageFarmAsync(targetFarmId, ct);
            if (!currentUser.CanAccessAllFarms && targetSeason.Status is SeasonStatus.Completed or SeasonStatus.Failed)
                throw new ForbiddenException("Vụ mùa đích đã kết thúc, không thể chuyển nhật ký sang vụ này");
            activity.PlantingSeasonId = targetSeason.Id;
        }
        Map(dto, activity);
        await uow.SaveChangesAsync(ct);
        return activity;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var activity = await FindTrackedAsync(id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký canh tác #{id}");
        var season = await uow.PlantingSeasons.QueryNoTracking().Include(s => s.Zone).FirstAsync(s => s.Id == activity.PlantingSeasonId, ct);

        await access.EnsureCanManageFarmAsync(season.Zone!.FarmId, ct);
        if (!currentUser.CanAccessAllFarms && season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
            throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền xóa nhật ký canh tác");

        uow.FarmActivities.Remove(activity);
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
