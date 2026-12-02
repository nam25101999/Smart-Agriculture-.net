using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

public interface IHarvestRecordService
{
    Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery query, CancellationToken ct = default, int maxPageSize = 500);
    Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default);
    Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default);
    Task<HarvestRecord> UpdateAsync(int id, UpdateHarvestRecordDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class HarvestRecordService(
    IUnitOfWork uow,
    IAccessService access,
    ICurrentUser currentUser,
    IFileService files) : IHarvestRecordService
{
    private IQueryable<HarvestRecord> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return uow.HarvestRecords.Query().Where(h => seasonIds.Contains(h.PlantingSeasonId));
    }

    private Task<HarvestRecord?> FindTrackedAsync(int id, CancellationToken ct) =>
        Scoped().FirstOrDefaultAsync(h => h.Id == id, ct);

    public async Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery q, CancellationToken ct = default, int maxPageSize = 500)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(h => h.PlantingSeasonId == q.PlantingSeasonId);
        if (q.FarmId.HasValue) query = query.Where(h => h.PlantingSeason!.Zone!.FarmId == q.FarmId);
        if (q.From.HasValue) query = query.Where(h => h.HarvestDate >= q.From);
        if (q.To.HasValue) query = query.Where(h => h.HarvestDate <= q.To);
        var page = await query.OrderByDescending(h => h.HarvestDate).ThenByDescending(h => h.Id).ToPagedAsync(q, ct, maxPageSize);

        if (page.Items.Count > 0 && !currentUser.CanAccessAllFarms)
        {
            var seasonIds = page.Items.Select(h => h.PlantingSeasonId).Distinct().ToList();
            var allowedSeasons = (await access.FinanceSeasons()
                .Where(s => seasonIds.Contains(s.Id))
                .Select(s => s.Id)
                .ToListAsync(ct)).ToHashSet();
            foreach (var h in page.Items)
            {
                if (!allowedSeasons.Contains(h.PlantingSeasonId)) h.UnitPrice = null;
            }
        }
        return page;
    }

    public async Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var record = await Scoped().AsNoTracking().FirstOrDefaultAsync(h => h.Id == id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký thu hoạch #{id}");
        if (!currentUser.CanAccessAllFarms &&
            !await access.FinanceSeasons().AnyAsync(s => s.Id == record.PlantingSeasonId, ct))
        {
            record.UnitPrice = null;
        }
        return record;
    }

    public async Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        var farmId = await uow.Zones.QueryNoTracking().Where(z => z.Id == season.ZoneId).Select(z => z.FarmId).FirstAsync(ct);
        await access.EnsureCanOperateFarmAsync(farmId, ct);

        if (season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
        {
            if (!currentUser.CanAccessAllFarms)
                throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền bổ sung dữ liệu thu hoạch");
            if (season.Status == SeasonStatus.Failed)
                throw new BadRequestException($"Không thể ghi nhận thu hoạch cho vụ mùa ở trạng thái {season.Status}");
        }
        else if (season.Status == SeasonStatus.Planned)
        {
            throw new BadRequestException($"Không thể ghi nhận thu hoạch cho vụ mùa ở trạng thái {season.Status}");
        }

        if (dto.HarvestDate < season.StartDate)
            throw new BadRequestException("Ngày thu hoạch không thể trước ngày bắt đầu vụ mùa");

        if (dto.UnitPrice is > 0 && !await access.CanViewFinanceAsync(farmId, ct))
            throw new ForbiddenException("Chỉ chủ nông trại hoặc quản lý mới được nhập đơn giá thu hoạch");

        // Lần thu hoạch đầu tiên tự chuyển vụ sang "Đang thu hoạch"
        if (season.Status == SeasonStatus.Growing) season.Status = SeasonStatus.Harvesting;

        var record = new HarvestRecord
        {
            PlantingSeasonId = season.Id,
            HarvestDate = dto.HarvestDate,
            QuantityKg = dto.QuantityKg,
            QualityGrade = dto.QualityGrade,
            UnitPrice = dto.UnitPrice,
            HarvestedBy = dto.HarvestedBy,
            Notes = dto.Notes,
            TraceCode = TraceabilityService.NewCode(),
            CreatedAt = DateTime.UtcNow
        };
        uow.HarvestRecords.Add(record);
        season.ActualYieldKg += record.QuantityKg;
        await uow.SaveChangesAsync(ct);
        return record;
    }

    public async Task<HarvestRecord> UpdateAsync(int id, UpdateHarvestRecordDto dto, CancellationToken ct = default)
    {
        var record = await FindTrackedAsync(id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký thu hoạch #{id}");
        var season = await uow.PlantingSeasons.Query().Include(s => s.Zone).FirstAsync(s => s.Id == record.PlantingSeasonId, ct);

        await access.EnsureCanManageFarmAsync(season.Zone!.FarmId, ct);
        if (!currentUser.CanAccessAllFarms && season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
            throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền chỉnh sửa dữ liệu thu hoạch");

        season.ActualYieldKg += dto.QuantityKg - record.QuantityKg;
        record.HarvestDate = dto.HarvestDate;
        record.QuantityKg = dto.QuantityKg;
        record.QualityGrade = dto.QualityGrade;
        record.UnitPrice = dto.UnitPrice;
        record.HarvestedBy = dto.HarvestedBy;
        record.Notes = dto.Notes;
        await uow.SaveChangesAsync(ct);
        return record;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var record = await FindTrackedAsync(id, ct)
            ?? throw new NotFoundException($"Không tìm thấy nhật ký thu hoạch #{id}");
        var season = await uow.PlantingSeasons.Query().Include(s => s.Zone).FirstAsync(s => s.Id == record.PlantingSeasonId, ct);

        await access.EnsureCanManageFarmAsync(season.Zone!.FarmId, ct);
        if (!currentUser.CanAccessAllFarms && season.Status is SeasonStatus.Completed or SeasonStatus.Failed)
            throw new ForbiddenException("Vụ mùa đã kết thúc, chỉ Admin hoặc Manager mới có quyền xóa dữ liệu thu hoạch");

        season.ActualYieldKg = Math.Max(0, season.ActualYieldKg - record.QuantityKg);
        uow.HarvestRecords.Remove(record);
        await uow.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.HarvestRecord, [id], ct);
    }
}
