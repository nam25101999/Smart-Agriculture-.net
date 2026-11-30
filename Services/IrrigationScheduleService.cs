using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class IrrigationScheduleService : IIrrigationScheduleService
{
    private readonly IRepository<IrrigationSchedule> _scheduleRepository;

    public IrrigationScheduleService(IRepository<IrrigationSchedule> scheduleRepository)
    {
        _scheduleRepository = scheduleRepository;
    }

    public async Task<IEnumerable<IrrigationSchedule>> GetAllAsync()
    {
        return await _scheduleRepository.GetAllAsync();
    }

    public async Task<IrrigationSchedule?> GetByIdAsync(int id)
    {
        return await _scheduleRepository.GetByIdAsync(id);
    }

    public async Task<IrrigationSchedule> CreateAsync(CreateIrrigationScheduleDto dto)
    {
        var schedule = new IrrigationSchedule
        {
            ZoneId = dto.ZoneId,
            Title = dto.Title,
            StartTime = dto.StartTime,
            DurationMinutes = dto.DurationMinutes,
            WaterVolumeLiters = dto.WaterVolumeLiters,
            DaysOfWeek = dto.DaysOfWeek,
            IsAutomated = dto.IsAutomated,
            IsEnabled = true,
            CreatedAt = DateTime.UtcNow
        };

        return await _scheduleRepository.AddAsync(schedule);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var schedule = await _scheduleRepository.GetByIdAsync(id);
        if (schedule == null) return false;

        await _scheduleRepository.DeleteAsync(schedule);
        return true;
    }
}
