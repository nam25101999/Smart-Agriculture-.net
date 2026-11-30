using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IHarvestRecordService
{
    Task<IEnumerable<HarvestRecord>> GetAllAsync();
    Task<HarvestRecord?> GetByIdAsync(int id);
    Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto);
    Task<bool> DeleteAsync(int id);
}
