using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;

namespace DemoDotNet.Services;

public interface ICropService
{
    Task<List<Crop>> GetAllAsync(string? search, string? category, CancellationToken ct = default);
    Task<Crop> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Crop> CreateAsync(CreateCropDto dto, CancellationToken ct = default);
    Task<Crop> UpdateAsync(int id, UpdateCropDto dto, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class CropService(AppDbContext db, IImageService images) : ICropService
{
    public async Task<List<Crop>> GetAllAsync(string? search, string? category, CancellationToken ct = default)
    {
        var q = db.Crops.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(c => c.Name.Contains(search));
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(c => c.Category == category);
        return await q.OrderBy(c => c.Name).ToListAsync(ct);
    }

    public async Task<Crop> GetByIdAsync(int id, CancellationToken ct = default) =>
        await db.Crops.FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new NotFoundException($"Không tìm thấy cây trồng #{id}");

    public async Task<Crop> CreateAsync(CreateCropDto dto, CancellationToken ct = default)
    {
        if (await db.Crops.AnyAsync(c => c.Name == dto.Name.Trim(), ct))
            throw new ConflictException($"Giống cây \"{dto.Name}\" đã tồn tại");
        var crop = new Crop();
        Map(dto, crop);
        db.Crops.Add(crop);
        await db.SaveChangesAsync(ct);
        return crop;
    }

    public async Task<Crop> UpdateAsync(int id, UpdateCropDto dto, CancellationToken ct = default)
    {
        var crop = await GetByIdAsync(id, ct);
        Map(dto, crop);
        await db.SaveChangesAsync(ct);
        return crop;
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var crop = await GetByIdAsync(id, ct);
        if (await db.PlantingSeasons.AnyAsync(s => s.CropId == id, ct))
            throw new ConflictException("Giống cây đang được dùng trong vụ mùa, không thể xóa");
        db.Crops.Remove(crop);
        await db.SaveChangesAsync(ct);
        await images.PurgeOwnersAsync(ImageOwnerType.Crop, [id], ct);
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
