using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IZoneService
{
    Task<IEnumerable<Zone>> GetAllAsync();
    Task<Zone?> GetByIdAsync(int id);
    Task<Zone> CreateAsync(CreateZoneDto dto);
    Task<bool> DeleteAsync(int id);
}
