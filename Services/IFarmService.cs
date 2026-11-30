using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IFarmService
{
    Task<IEnumerable<Farm>> GetAllAsync();
    Task<Farm?> GetByIdAsync(int id);
    Task<Farm> CreateAsync(CreateFarmDto dto);
    Task<bool> DeleteAsync(int id);
}

