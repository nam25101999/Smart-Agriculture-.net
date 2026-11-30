using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class IotDeviceService : IIotDeviceService
{
    private readonly IRepository<IotDevice> _deviceRepository;

    public IotDeviceService(IRepository<IotDevice> deviceRepository)
    {
        _deviceRepository = deviceRepository;
    }

    public async Task<IEnumerable<IotDevice>> GetAllAsync()
    {
        return await _deviceRepository.GetAllAsync();
    }

    public async Task<IotDevice?> GetByIdAsync(int id)
    {
        return await _deviceRepository.GetByIdAsync(id);
    }

    public async Task<IotDevice> CreateAsync(CreateIotDeviceDto dto)
    {
        var device = new IotDevice
        {
            ZoneId = dto.ZoneId,
            DeviceCode = dto.DeviceCode,
            Name = dto.Name,
            DeviceType = dto.DeviceType,
            Status = dto.Status,
            IpAddress = dto.IpAddress,
            FirmwareVersion = dto.FirmwareVersion,
            CreatedAt = DateTime.UtcNow
        };

        return await _deviceRepository.AddAsync(device);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var device = await _deviceRepository.GetByIdAsync(id);
        if (device == null) return false;

        await _deviceRepository.DeleteAsync(device);
        return true;
    }
}
