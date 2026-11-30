using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface ISensorDataService
{
    Task<IEnumerable<SensorData>> GetLatestAsync();
    Task<SensorData> CreateAsync(CreateSensorDataDto dto);
}

