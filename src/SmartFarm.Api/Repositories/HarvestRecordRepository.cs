using Microsoft.EntityFrameworkCore;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Repositories;

/// <summary>Repository riêng: các truy vấn đặc thù ngoài thao tác chung của IRepository</summary>
public interface IHarvestRecordRepository : IRepository<HarvestRecord>
{
    Task<HarvestRecord?> GetByTraceCodeAsync(string traceCode, CancellationToken ct = default);
}

public class HarvestRecordRepository(AppDbContext context) : Repository<HarvestRecord>(context), IHarvestRecordRepository
{
    public Task<HarvestRecord?> GetByTraceCodeAsync(string traceCode, CancellationToken ct = default) =>
        Set.AsNoTracking().FirstOrDefaultAsync(h => h.TraceCode == traceCode, ct);
}
