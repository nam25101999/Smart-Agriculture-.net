using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface ICropService
{
    Task<IEnumerable<Crop>> GetAllAsync();
    Task<Crop> CreateAsync(CreateCropDto dto);
}

