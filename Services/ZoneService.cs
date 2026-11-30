using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class ZoneService : IZoneService
{
    private readonly IRepository<Zone> _zoneRepository;

    public ZoneService(IRepository<Zone> zoneRepository)
    {
        _zoneRepository = zoneRepository;
    }

    public async Task<IEnumerable<Zone>> GetAllAsync()
    {
        return await _zoneRepository.GetAllAsync();
    }

    public async Task<Zone?> GetByIdAsync(int id)
    {
        return await _zoneRepository.GetByIdAsync(id);
    }

    public async Task<Zone> CreateAsync(CreateZoneDto dto)
    {
        var zone = new Zone
        {
            FarmId = dto.FarmId,
            Name = dto.Name,
            ZoneType = dto.ZoneType,
            AreaM2 = dto.AreaM2,
            SoilType = dto.SoilType,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        return await _zoneRepository.AddAsync(zone);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var zone = await _zoneRepository.GetByIdAsync(id);
        if (zone == null) return false;

        await _zoneRepository.DeleteAsync(zone);
        return true;
    }
}
