using DemoDotNet.DTOs;
using DemoDotNet.Entities;

namespace DemoDotNet.Services;

public interface IIrrigationScheduleService
{
    Task<IEnumerable<IrrigationSchedule>> GetAllAsync();
    Task<IrrigationSchedule?> GetByIdAsync(int id);
    Task<IrrigationSchedule> CreateAsync(CreateIrrigationScheduleDto dto);
    Task<bool> DeleteAsync(int id);
}
