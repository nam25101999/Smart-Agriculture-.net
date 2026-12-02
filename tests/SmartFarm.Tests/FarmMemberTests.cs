using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Tests;

public class FarmMemberTests
{
    [Fact]
    public async Task Shared_worker_can_operate_but_cannot_view_or_edit_financial_data()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var season = await host.Db.PlantingSeasons.SingleAsync();

        // Farmer1 tạo sẵn 1 bản ghi thu hoạch có đơn giá và 1 công việc có chi phí
        host.User.UserId = seed.Farmer1.Id; host.User.Role = Roles.Farmer;
        var harvest = await host.Get<IHarvestRecordService>().CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 100, QualityGrade = "Loại 1", UnitPrice = 25000
        });
        var activity = await host.Get<IFarmActivityService>().CreateAsync(new CreateFarmActivityDto
        {
            PlantingSeasonId = season.Id, ActivityType = ActivityType.Fertilizing, PerformedAt = DateTime.UtcNow, Cost = 400000
        });

        // Mời Farmer2 làm nhân công (Worker) của Farm1
        var added = await host.Get<IFarmMemberService>().AddMemberAsync(seed.Farm1.Id, new AddFarmMemberDto
        {
            Email = seed.Farmer2.Email, Role = FarmRole.Worker
        });
        Assert.Equal(FarmRole.Worker, added.Role);

        // Chuyển sang Farmer2
        host.User.UserId = seed.Farmer2.Id; host.User.Role = Roles.Farmer;

        // Farmer2 thấy được Farm1 với MyRole = Worker
        var farm1 = await host.Get<IFarmService>().GetByIdAsync(seed.Farm1.Id);
        Assert.Equal(FarmRole.Worker, farm1.MyRole);

        // Farmer2 điều khiển được bơm, ghi sản lượng (không giá) và ghi công việc (không chi phí)
        var pump = await host.Get<IActuatorService>().ControlAsync(seed.Pump.Id, new ControlActuatorDto { TurnOn = true, DurationMinutes = 5 });
        Assert.True(pump.IsActive);

        var workerHarvest = await host.Get<IHarvestRecordService>().CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 20, QualityGrade = "Loại 2"
        });
        Assert.Equal(20, workerHarvest.QuantityKg);

        // Không được nhập đơn giá, không được nhập chi phí
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IHarvestRecordService>().CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 10, UnitPrice = 15000
        }));
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IFarmActivityService>().CreateAsync(new CreateFarmActivityDto
        {
            PlantingSeasonId = season.Id, ActivityType = ActivityType.Weeding, Cost = 50000
        }));

        // Không được sửa hoặc xóa bản ghi thu hoạch / canh tác
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IHarvestRecordService>().UpdateAsync(harvest.Id, new UpdateHarvestRecordDto
        {
            HarvestDate = harvest.HarvestDate, QuantityKg = 999, QualityGrade = "Loại 1", UnitPrice = 1
        }));
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IHarvestRecordService>().DeleteAsync(harvest.Id));
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IFarmActivityService>().UpdateAsync(activity.Id, new CreateFarmActivityDto
        {
            PlantingSeasonId = season.Id, ActivityType = ActivityType.Fertilizing, Cost = 1
        }));
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IFarmActivityService>().DeleteAsync(activity.Id));

        // Dữ liệu tài chính trả về bị ẩn
        var fetchedHarvest = await host.Get<IHarvestRecordService>().GetByIdAsync(harvest.Id);
        Assert.Null(fetchedHarvest.UnitPrice);
        var fetchedActivity = await host.Get<IFarmActivityService>().GetByIdAsync(activity.Id);
        Assert.Equal(0, fetchedActivity.Cost);

        var farmSum = await host.Get<IFarmService>().GetSummaryAsync(seed.Farm1.Id);
        Assert.False(farmSum.CanViewFinance);
        Assert.Equal(0, farmSum.TotalRevenue);
        Assert.Equal(120, farmSum.TotalHarvestKg);

        var seasonSum = await host.Get<IPlantingSeasonService>().GetSummaryAsync(season.Id);
        Assert.False(seasonSum.CanViewFinance);
        Assert.Equal(0, seasonSum.Revenue);
        Assert.Equal(0, seasonSum.TotalCost);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            host.Get<IReportService>().GetProductionReportAsync(new ProductionReportQuery { Year = DateTime.UtcNow.Year, FarmId = seed.Farm1.Id }));
    }

    [Fact]
    public async Task Viewer_cannot_control_devices_or_log_work_and_owner_cannot_edit_completed_season_finance()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var season = await host.Db.PlantingSeasons.SingleAsync();

        host.User.UserId = seed.Farmer1.Id; host.User.Role = Roles.Farmer;
        await host.Get<IFarmMemberService>().AddMemberAsync(seed.Farm1.Id, new AddFarmMemberDto
        {
            Email = seed.Farmer2.Email, Role = FarmRole.Viewer
        });

        // Viewer bị chặn khi điều khiển thiết bị hoặc ghi công việc
        host.User.UserId = seed.Farmer2.Id;
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            host.Get<IActuatorService>().ControlAsync(seed.Pump.Id, new ControlActuatorDto { TurnOn = true }));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            host.Get<IFarmActivityService>().CreateAsync(new CreateFarmActivityDto { PlantingSeasonId = season.Id, ActivityType = ActivityType.Weeding }));

        // Nâng Farmer2 lên đồng chủ trại (Owner): được sửa farm/thu nhập nhưng vẫn không được xóa farm gốc
        host.User.UserId = seed.Farmer1.Id;
        await host.Get<IFarmMemberService>().UpdateRoleAsync(seed.Farm1.Id, seed.Farmer2.Id, new UpdateFarmMemberDto { Role = FarmRole.Owner });
        var h = await host.Get<IHarvestRecordService>().CreateAsync(new CreateHarvestRecordDto
        {
            PlantingSeasonId = season.Id, HarvestDate = DateTime.UtcNow, QuantityKg = 50, UnitPrice = 20000
        });

        host.User.UserId = seed.Farmer2.Id;
        var sum = await host.Get<IPlantingSeasonService>().GetSummaryAsync(season.Id);
        Assert.True(sum.CanViewFinance);
        Assert.Equal(1_000_000, sum.Revenue);
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IFarmService>().DeleteAsync(seed.Farm1.Id));

        // Chốt vụ mùa => khóa sổ thu hoạch & chi phí đối với Farmer (kể cả chủ gốc)
        host.User.UserId = seed.Farmer1.Id;
        await host.Get<IPlantingSeasonService>().ChangeStatusAsync(season.Id, new UpdateSeasonStatusDto { Status = SeasonStatus.Completed });

        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IHarvestRecordService>().UpdateAsync(h.Id, new UpdateHarvestRecordDto
        {
            HarvestDate = h.HarvestDate, QuantityKg = 99, QualityGrade = "Loại 1", UnitPrice = 1000
        }));
        await Assert.ThrowsAsync<ForbiddenException>(() => host.Get<IFarmActivityService>().CreateAsync(new CreateFarmActivityDto
        {
            PlantingSeasonId = season.Id, ActivityType = ActivityType.Other, Cost = 10000
        }));

        // Admin vẫn chỉnh sửa được khi cần điều chỉnh sau chốt sổ
        host.User.Role = Roles.Admin;
        var updated = await host.Get<IHarvestRecordService>().UpdateAsync(h.Id, new UpdateHarvestRecordDto
        {
            HarvestDate = h.HarvestDate, QuantityKg = 55, QualityGrade = "Loại 1", UnitPrice = 20000
        });
        Assert.Equal(55, updated.QuantityKg);
    }

    [Fact]
    public async Task Farm_members_http_workflow_works_end_to_end()
    {
        using var factory = new ApiFactory();
        var ownerClient = factory.CreateClient();
        await ownerClient.PostAsJsonAsync("/api/auth/register", new { fullName = "Owner", email = "owner_m@test.vn", password = "Password123" });
        var ownerLogin = await (await ownerClient.PostAsJsonAsync("/api/auth/login", new { email = "owner_m@test.vn", password = "Password123" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        ownerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerLogin.GetProperty("token").GetString());

        var workerClient = factory.CreateClient();
        await workerClient.PostAsJsonAsync("/api/auth/register", new { fullName = "Worker", email = "worker_m@test.vn", password = "Password123" });
        var workerLogin = await (await workerClient.PostAsJsonAsync("/api/auth/login", new { email = "worker_m@test.vn", password = "Password123" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var workerId = workerLogin.GetProperty("user").GetProperty("id").GetInt32();
        workerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", workerLogin.GetProperty("token").GetString());

        var farm = await (await ownerClient.PostAsJsonAsync("/api/farms", new { name = "Shared Farm", location = "Đà Lạt", areaM2 = 500 }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var farmId = farm.GetProperty("id").GetInt32();

        // Trước khi chia sẻ: worker không thấy farm
        Assert.Equal(HttpStatusCode.NotFound, (await workerClient.GetAsync($"/api/farms/{farmId}")).StatusCode);

        // Owner mời worker
        var addRes = await ownerClient.PostAsJsonAsync($"/api/farms/{farmId}/members", new { email = "worker_m@test.vn", role = "Worker" });
        Assert.Equal(HttpStatusCode.OK, addRes.StatusCode);

        // Sau khi chia sẻ: worker thấy farm với myRole = Worker, xem danh sách thành viên được, nhưng không xem được báo cáo tài chính
        var getRes = await workerClient.GetAsync($"/api/farms/{farmId}");
        Assert.Equal(HttpStatusCode.OK, getRes.StatusCode);
        Assert.Equal("Worker", (await getRes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("myRole").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await workerClient.GetAsync($"/api/reports/production?year={DateTime.UtcNow.Year}&farmId={farmId}")).StatusCode);

        // Owner gỡ worker
        var delRes = await ownerClient.DeleteAsync($"/api/farms/{farmId}/members/{workerId}");
        Assert.Equal(HttpStatusCode.NoContent, delRes.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await workerClient.GetAsync($"/api/farms/{farmId}")).StatusCode);
    }
}
