using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Repositories;

namespace DemoDotNet.Services;

public class AlertService : IAlertService
{
    private readonly IRepository<Alert> _alertRepository;

    public AlertService(IRepository<Alert> alertRepository)
    {
        _alertRepository = alertRepository;
    }

    public async Task<IEnumerable<Alert>> GetAllAsync()
    {
        return await _alertRepository.GetAllAsync();
    }

    public async Task<Alert?> GetByIdAsync(int id)
    {
        return await _alertRepository.GetByIdAsync(id);
    }

    public async Task<Alert> CreateAsync(CreateAlertDto dto)
    {
        var alert = new Alert
        {
            ZoneId = dto.ZoneId,
            IotDeviceId = dto.IotDeviceId,
            Title = dto.Title,
            Message = dto.Message,
            Severity = dto.Severity,
            IsResolved = false,
            CreatedAt = DateTime.UtcNow
        };

        return await _alertRepository.AddAsync(alert);
    }

    public async Task<bool> ResolveAlertAsync(int id, string resolvedBy)
    {
        var alert = await _alertRepository.GetByIdAsync(id);
        if (alert == null) return false;

        alert.IsResolved = true;
        alert.ResolvedAt = DateTime.UtcNow;
        alert.ResolvedBy = resolvedBy;

        await _alertRepository.UpdateAsync(alert);
        return true;
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var alert = await _alertRepository.GetByIdAsync(id);
        if (alert == null) return false;

        await _alertRepository.DeleteAsync(alert);
        return true;
    }
}
