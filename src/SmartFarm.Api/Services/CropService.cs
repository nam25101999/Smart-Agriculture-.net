using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface ICropService
{
    Task<List<Crop>> GetAllAsync(string? search, string? category, CancellationToken ct = default);
    Task<Crop> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Crop> CreateAsync(CreateCropDto dto, CancellationToken ct = default);
    Task<Crop> UpdateAsync(int id, UpdateCropDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class CropService(IUnitOfWork uow, IFileService files) : ICropService
{
    public async Task<List<Crop>> GetAllAsync(string? search, string? category, CancellationToken ct = default)
    {
        var q = uow.Crops.QueryNoTracking();
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(c => c.Name.Contains(search));
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(c => c.Category == category);
        return await q.OrderBy(c => c.Name).ToListAsync(ct);
    }

    public async Task<Crop> GetByIdAsync(int id, CancellationToken ct = default) =>
        await uow.Crops.Query().FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new NotFoundException($"Không tìm thấy cây trồng #{id}");

    public async Task<Crop> CreateAsync(CreateCropDto dto, CancellationToken ct = default)
    {
        if (await uow.Crops.AnyAsync(c => c.Name == dto.Name.Trim(), ct))
            throw new ConflictException($"Giống cây \"{dto.Name}\" đã tồn tại");
        var crop = new Crop();
        Map(dto, crop);
        uow.Crops.Add(crop);
        await uow.SaveChangesAsync(ct);
        return crop;
    }

    public async Task<Crop> UpdateAsync(int id, UpdateCropDto dto, CancellationToken ct = default)
    {
        var crop = await GetByIdAsync(id, ct);
        Map(dto, crop);
        await uow.SaveChangesAsync(ct);
        return crop;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var crop = await GetByIdAsync(id, ct);
        if (await uow.PlantingSeasons.AnyAsync(s => s.CropId == id, ct))
            throw new ConflictException("Giống cây đang được dùng trong vụ mùa, không thể xóa");
        uow.Crops.Remove(crop);
        await uow.SaveChangesAsync(ct);
        await files.PurgeOwnersAsync(FileOwnerType.Crop, [id], ct);
    }

    private static void Map(CreateCropDto dto, Crop crop)
    {
        crop.Name = dto.Name.Trim();
        crop.Category = dto.Category;
        crop.OptimalTempMin = dto.OptimalTempMin;
        crop.OptimalTempMax = dto.OptimalTempMax;
        crop.OptimalHumidityMin = dto.OptimalHumidityMin;
        crop.OptimalHumidityMax = dto.OptimalHumidityMax;
        crop.OptimalSoilMoistureMin = dto.OptimalSoilMoistureMin;
        crop.OptimalSoilMoistureMax = dto.OptimalSoilMoistureMax;
        crop.OptimalPhMin = dto.OptimalPhMin;
        crop.OptimalPhMax = dto.OptimalPhMax;
        crop.GrowthDurationDays = dto.GrowthDurationDays;
        crop.Description = dto.Description;
    }
}
