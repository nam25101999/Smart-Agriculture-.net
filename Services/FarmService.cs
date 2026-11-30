using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class FarmService : IFarmService
{
    private readonly IRepository<Farm> _farmRepository;

    public FarmService(IRepository<Farm> farmRepository)
    {
        _farmRepository = farmRepository;
    }

    public async Task<IEnumerable<Farm>> GetAllAsync()
    {
        return await _farmRepository.GetAllAsync();
    }

    public async Task<Farm?> GetByIdAsync(int id)
    {
        return await _farmRepository.GetByIdAsync(id);
    }

    public async Task<Farm> CreateAsync(CreateFarmDto dto)
    {
        var farm = new Farm
        {
            Name = dto.Name,
            Location = dto.Location,
            AreaM2 = dto.AreaM2,
            UserId = dto.UserId,
            CreatedAt = DateTime.UtcNow
        };

        return await _farmRepository.AddAsync(farm);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var farm = await _farmRepository.GetByIdAsync(id);
        if (farm == null) return false;

        await _farmRepository.DeleteAsync(farm);
        return true;
    }
}

