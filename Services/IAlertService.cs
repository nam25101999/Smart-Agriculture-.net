using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IAlertService
{
    Task<IEnumerable<Alert>> GetAllAsync();
    Task<Alert?> GetByIdAsync(int id);
    Task<Alert> CreateAsync(CreateAlertDto dto);
    Task<bool> ResolveAlertAsync(int id, string resolvedBy);
    Task<bool> DeleteAsync(int id);
}
