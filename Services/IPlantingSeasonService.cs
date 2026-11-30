using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IPlantingSeasonService
{
    Task<IEnumerable<PlantingSeason>> GetAllAsync();
    Task<PlantingSeason?> GetByIdAsync(int id);
    Task<PlantingSeason> CreateAsync(CreatePlantingSeasonDto dto);
    Task<bool> DeleteAsync(int id);
}
