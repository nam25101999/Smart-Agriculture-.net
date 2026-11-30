using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class HarvestRecordService : IHarvestRecordService
{
    private readonly IRepository<HarvestRecord> _harvestRepository;

    public HarvestRecordService(IRepository<HarvestRecord> harvestRepository)
    {
        _harvestRepository = harvestRepository;
    }

    public async Task<IEnumerable<HarvestRecord>> GetAllAsync()
    {
        return await _harvestRepository.GetAllAsync();
    }

    public async Task<HarvestRecord?> GetByIdAsync(int id)
    {
        return await _harvestRepository.GetByIdAsync(id);
    }

    public async Task<HarvestRecord> CreateAsync(CreateHarvestRecordDto dto)
    {
        var record = new HarvestRecord
        {
            PlantingSeasonId = dto.PlantingSeasonId,
            HarvestDate = dto.HarvestDate,
            QuantityKg = dto.QuantityKg,
            QualityGrade = dto.QualityGrade,
            UnitPrice = dto.UnitPrice,
            HarvestedBy = dto.HarvestedBy,
            Notes = dto.Notes,
            CreatedAt = DateTime.UtcNow
        };

        return await _harvestRepository.AddAsync(record);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var record = await _harvestRepository.GetByIdAsync(id);
        if (record == null) return false;

        await _harvestRepository.DeleteAsync(record);
        return true;
    }
}
