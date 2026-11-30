using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class SensorDataService : ISensorDataService
{
    private readonly IRepository<SensorData> _sensorDataRepository;

    public SensorDataService(IRepository<SensorData> sensorDataRepository)
    {
        _sensorDataRepository = sensorDataRepository;
    }

    public async Task<IEnumerable<SensorData>> GetLatestAsync()
    {
        var all = await _sensorDataRepository.GetAllAsync();
        return all.OrderByDescending(s => s.RecordedAt).Take(50);
    }

    public async Task<SensorData> CreateAsync(CreateSensorDataDto dto)
    {
        var data = new SensorData
        {
            DeviceCode = dto.DeviceCode,
            Temperature = dto.Temperature,
            Humidity = dto.Humidity,
            SoilMoisture = dto.SoilMoisture,
            SoilPh = dto.SoilPh,
            RecordedAt = DateTime.UtcNow
        };

        return await _sensorDataRepository.AddAsync(data);
    }
}

