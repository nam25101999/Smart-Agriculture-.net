using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IActuatorService
{
    Task<IEnumerable<Actuator>> GetAllAsync();
    Task<Actuator?> GetByIdAsync(int id);
    Task<Actuator> CreateAsync(CreateActuatorDto dto);
    Task<bool> ToggleStatusAsync(int id);
    Task<bool> DeleteAsync(int id);
}
