using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class CropService : ICropService
{
    private readonly IRepository<Crop> _cropRepository;

    public CropService(IRepository<Crop> cropRepository)
    {
        _cropRepository = cropRepository;
    }

    public async Task<IEnumerable<Crop>> GetAllAsync()
    {
        return await _cropRepository.GetAllAsync();
    }

    public async Task<Crop> CreateAsync(CreateCropDto dto)
    {
        var crop = new Crop
        {
            Name = dto.Name,
            Category = dto.Category,
            OptimalTempMin = dto.OptimalTempMin,
            OptimalTempMax = dto.OptimalTempMax,
            OptimalHumidityMin = dto.OptimalHumidityMin,
            OptimalHumidityMax = dto.OptimalHumidityMax
        };

        return await _cropRepository.AddAsync(crop);
    }
}

