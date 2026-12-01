using System.Reflection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;

namespace SmartFarm.Tests;

public class RepositoryTests
{
    [Fact]
    public async Task Generic_repository_adds_queries_counts_and_removes()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var uow = host.Get<IUnitOfWork>();

        var crop = new Crop { Name = "Dưa leo", OptimalTempMin = 20, OptimalTempMax = 30, OptimalHumidityMin = 60, OptimalHumidityMax = 80 };
        uow.Crops.Add(crop);
        await uow.SaveChangesAsync();

        Assert.NotEqual(0, crop.Id);
        Assert.Equal("Dưa leo", (await uow.Crops.GetByIdAsync(crop.Id))!.Name);
        Assert.Equal(2, await uow.Crops.CountAsync());
        Assert.True(await uow.Crops.AnyAsync(c => c.Name == "Cà chua"));
        Assert.Single(uow.Crops.QueryNoTracking().Where(c => c.Name.StartsWith("Dưa")));

        uow.Crops.Remove(crop);
        await uow.SaveChangesAsync();
        Assert.False(await uow.Crops.AnyAsync(c => c.Id == crop.Id));
        Assert.Equal(seed.Crop.Id, uow.Crops.QueryNoTracking().Single().Id);
    }

    [Fact]
    public async Task Unit_of_work_saves_changes_from_several_repositories_together()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var uow = host.Get<IUnitOfWork>();

        var farm = new Farm { Name = "Trại mới", Location = "Đức Trọng", AreaM2 = 100, UserId = seed.Farmer1.Id };
        uow.Farms.Add(farm);
        uow.Zones.Add(new Zone { Farm = farm, Name = "Luống 1", AreaM2 = 50 });
        var affected = await uow.SaveChangesAsync();

        Assert.True(affected >= 2);
        Assert.Equal(farm.Id, uow.Zones.QueryNoTracking().Single(z => z.Name == "Luống 1").FarmId);
        Assert.Same(uow.Farms, uow.Farms); // repository được tạo một lần mỗi phiên
    }

    [Fact]
    public async Task Specific_repositories_expose_domain_queries()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var uow = host.Get<IUnitOfWork>();

        Assert.Equal(seed.Farmer1.Id, (await uow.Users.GetByEmailAsync("f1@test.vn"))!.Id);
        Assert.True(await uow.Users.EmailExistsAsync("f2@test.vn"));
        Assert.False(await uow.Users.EmailExistsAsync("khong-co@test.vn"));

        Assert.Equal([seed.Farm1.Id], await uow.Farms.GetIdsOwnedByAsync(seed.Farmer1.Id));
        Assert.True(await uow.Farms.IsOwnedByAsync(seed.Farm1.Id, seed.Farmer1.Id));
        Assert.False(await uow.Farms.IsOwnedByAsync(seed.Farm2.Id, seed.Farmer1.Id));
        Assert.Equal([seed.Zone.Id], await uow.Farms.GetZoneIdsAsync(seed.Farm1.Id));

        uow.SensorData.AddRange([
            new SensorData { ZoneId = seed.Zone.Id, DeviceCode = "S", Temperature = 20, Humidity = 60, RecordedAt = DateTime.UtcNow.AddHours(-2) },
            new SensorData { ZoneId = seed.Zone.Id, DeviceCode = "S", Temperature = 25, Humidity = 60, RecordedAt = DateTime.UtcNow }
        ]);
        await uow.SaveChangesAsync();
        Assert.Equal(25, (await uow.SensorData.GetLatestForZoneAsync(seed.Zone.Id))!.Temperature);

        uow.HarvestRecords.Add(new HarvestRecord
        {
            PlantingSeasonId = host.Db.PlantingSeasons.Single().Id, HarvestDate = DateTime.UtcNow, QuantityKg = 5, QualityGrade = "Loại 1", TraceCode = "abcdefghjk"
        });
        await uow.SaveChangesAsync();
        Assert.Equal(5, (await uow.HarvestRecords.GetByTraceCodeAsync("abcdefghjk"))!.QuantityKg);
    }

    /// <summary>
    /// Kiến trúc: tầng nghiệp vụ và tầng giao tiếp (service, controller, hub, job nền) chỉ truy cập dữ liệu
    /// qua IUnitOfWork / repository, không được nhận AppDbContext trực tiếp.
    /// </summary>
    [Fact]
    public void Services_controllers_hubs_and_jobs_do_not_depend_on_DbContext()
    {
        var assembly = typeof(IUnitOfWork).Assembly;
        var layers = new[] { "SmartFarm.Api.Services", "SmartFarm.Api.Controllers", "SmartFarm.Api.Hubs", "SmartFarm.Api.BackgroundJobs", "SmartFarm.Api.Common" };
        var offenders = assembly.GetTypes()
            .Where(t => t.IsClass && layers.Contains(t.Namespace))
            .Where(t => t.GetConstructors(BindingFlags.Public | BindingFlags.Instance)
                .Any(c => c.GetParameters().Any(p => typeof(AppDbContext).IsAssignableFrom(p.ParameterType))))
            .Select(t => t.FullName)
            .ToList();

        Assert.Empty(offenders);
        // Bảo đảm phép kiểm tra thực sự quét được các lớp cần quét
        Assert.Contains(assembly.GetTypes(), t => t.Namespace == "SmartFarm.Api.Controllers" && typeof(ControllerBase).IsAssignableFrom(t));
        Assert.Contains(assembly.GetTypes(), t => t.Namespace == "SmartFarm.Api.Hubs" && typeof(Hub).IsAssignableFrom(t));
    }
}
