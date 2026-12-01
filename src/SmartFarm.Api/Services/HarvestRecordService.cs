using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface IHarvestRecordService
{
    Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery query, CancellationToken ct = default, int maxPageSize = 500);
    Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default);
    Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default);
    Task<HarvestRecord> UpdateAsync(int id, UpdateHarvestRecordDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class HarvestRecordService(IUnitOfWork uow, IAccessService access, IFileService files) : IHarvestRecordService
{
    private IQueryable<HarvestRecord> Scoped()
    {
        var seasonIds = access.Seasons().Select(s => s.Id);
        return uow.HarvestRecords.Query().Where(h => seasonIds.Contains(h.PlantingSeasonId));
    }

    public async Task<PagedResult<HarvestRecord>> GetPagedAsync(HarvestQuery q, CancellationToken ct = default, int maxPageSize = 500)
    {
        var query = Scoped().AsNoTracking();
        if (q.PlantingSeasonId.HasValue) query = query.Where(h => h.PlantingSeasonId == q.PlantingSeasonId);
        if (q.FarmId.HasValue) query = query.Where(h => h.PlantingSeason!.Zone!.FarmId == q.FarmId);
        if (q.From.HasValue) query = query.Where(h => h.HarvestDate >= q.From);
        if (q.To.HasValue) query = query.Where(h => h.HarvestDate <= q.To);
        return await query.OrderByDescending(h => h.HarvestDate).ThenByDescending(h => h.Id).ToPagedAsync(q, ct, maxPageSize);
    }

    public async Task<HarvestRecord> GetByIdAsync(int id, CancellationToken ct = default) =>
        await Scoped().FirstOrDefaultAsync(h => h.Id == id, ct)
        ?? throw new NotFoundException($"Không tìm thấy nhật ký thu hoạch #{id}");

    public async Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto, CancellationToken ct = default)
    {
        var season = await access.GetSeasonAsync(dto.PlantingSeasonId, ct);
        if (season.Status is SeasonStatus.Planned or SeasonStatus.Failed)
            throw new BadRequestException($"Không thể ghi nhận thu hoạch cho vụ mùa ở trạng thái {season.Status}");
        if (dto.HarvestDate < season.StartDate)
            throw new BadRequestException("Ngày thu hoạch không thể trước ngày bắt đầu vụ mùa");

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
        var record = await GetByIdAsync(id, ct);
        var season = await uow.PlantingSeasons.Query().FirstAsync(s => s.Id == record.PlantingSeasonId, ct);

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
        var record = await GetByIdAsync(id, ct);
        var season = await uow.PlantingSeasons.Query().FirstAsync(s => s.Id == record.PlantingSeasonId, ct);
        season.ActualYieldKg = Math.Max(0, season.ActualYieldKg - record.QuantityKg);
        uow.HarvestRecords.Remove(record);
        await uow.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.HarvestRecord, [id], ct);
    }
}
