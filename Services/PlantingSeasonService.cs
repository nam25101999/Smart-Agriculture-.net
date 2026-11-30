using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class PlantingSeasonService : IPlantingSeasonService
{
    private readonly IRepository<PlantingSeason> _seasonRepository;

    public PlantingSeasonService(IRepository<PlantingSeason> seasonRepository)
    {
        _seasonRepository = seasonRepository;
    }

    public async Task<IEnumerable<PlantingSeason>> GetAllAsync()
    {
        return await _seasonRepository.GetAllAsync();
    }

    public async Task<PlantingSeason?> GetByIdAsync(int id)
    {
        return await _seasonRepository.GetByIdAsync(id);
    }

    public async Task<PlantingSeason> CreateAsync(CreatePlantingSeasonDto dto)
    {
        var season = new PlantingSeason
        {
            ZoneId = dto.ZoneId,
            CropId = dto.CropId,
            SeasonCode = dto.SeasonCode,
            StartDate = dto.StartDate,
            ExpectedHarvestDate = dto.ExpectedHarvestDate,
            Status = dto.Status,
            EstimatedYieldKg = dto.EstimatedYieldKg,
            CreatedAt = DateTime.UtcNow
        };

        return await _seasonRepository.AddAsync(season);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var season = await _seasonRepository.GetByIdAsync(id);
        if (season == null) return false;

        await _seasonRepository.DeleteAsync(season);
        return true;
    }
}
