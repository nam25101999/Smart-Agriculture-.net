using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class ActuatorService : IActuatorService
{
    private readonly IRepository<Actuator> _actuatorRepository;

    public ActuatorService(IRepository<Actuator> actuatorRepository)
    {
        _actuatorRepository = actuatorRepository;
    }

    public async Task<IEnumerable<Actuator>> GetAllAsync()
    {
        return await _actuatorRepository.GetAllAsync();
    }

    public async Task<Actuator?> GetByIdAsync(int id)
    {
        return await _actuatorRepository.GetByIdAsync(id);
    }

    public async Task<Actuator> CreateAsync(CreateActuatorDto dto)
    {
        var actuator = new Actuator
        {
            IotDeviceId = dto.IotDeviceId,
            Name = dto.Name,
            ActuatorType = dto.ActuatorType,
            ChannelPin = dto.ChannelPin,
            IsActive = dto.IsActive,
            Description = dto.Description,
            LastTriggeredAt = DateTime.UtcNow
        };

        return await _actuatorRepository.AddAsync(actuator);
    }

    public async Task<bool> ToggleStatusAsync(int id)
    {
        var actuator = await _actuatorRepository.GetByIdAsync(id);
        if (actuator == null) return false;

        actuator.IsActive = !actuator.IsActive;
        actuator.LastTriggeredAt = DateTime.UtcNow;

        await _actuatorRepository.UpdateAsync(actuator);
        return true;
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var actuator = await _actuatorRepository.GetByIdAsync(id);
        if (actuator == null) return false;

        await _actuatorRepository.DeleteAsync(actuator);
        return true;
    }
}
