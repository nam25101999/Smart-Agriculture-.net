using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IIotDeviceService
{
    Task<IEnumerable<IotDevice>> GetAllAsync();
    Task<IotDevice?> GetByIdAsync(int id);
    Task<IotDevice> CreateAsync(CreateIotDeviceDto dto);
    Task<bool> DeleteAsync(int id);
}
