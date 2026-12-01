using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;

namespace SmartFarm.Tests;

public class PagingTests
{
    [Fact]
    public async Task Paging_rows_with_identical_sort_keys_never_repeats_or_skips()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var sameTime = DateTime.UtcNow.AddHours(-1);
        for (var i = 0; i < 30; i++)
            host.Db.Alerts.Add(new Alert { ZoneId = seed.Zone.Id, Title = $"A{i}", Message = "m", CreatedAt = sameTime });
        await host.Db.SaveChangesAsync();

        var alerts = host.Get<IAlertService>();
        var seen = new List<int>();
        PagedResult<Alert> page;
        var n = 1;
        do
        {
            page = await alerts.GetPagedAsync(new AlertQuery { Page = n++, PageSize = 7 });
            seen.AddRange(page.Items.Select(a => a.Id));
        } while (page.HasNextPage);

        Assert.Equal(30, seen.Count);
        Assert.Equal(30, seen.Distinct().Count());
        Assert.Equal(seen.OrderByDescending(x => x), seen); // cùng thời điểm => Id giảm dần
        Assert.False(page.HasNextPage);
        Assert.True(page.HasPreviousPage);
    }

    [Fact]
    public async Task Page_beyond_the_end_is_empty_not_an_error()
    {
        using var host = new TestHost();
        await host.SeedAsync();
        var page = await host.Get<IFarmService>().GetPagedAsync(new FarmQuery { Page = PagedQuery.MaxPage, PageSize = 500 });
        Assert.Empty(page.Items);
        Assert.Equal(2, page.TotalCount);
        Assert.False(page.HasNextPage);
    }

    [Fact]
    public async Task Sensor_feed_walks_all_rows_with_a_cursor()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        var t0 = DateTime.UtcNow.AddHours(-3);
        for (var i = 0; i < 25; i++)
            host.Db.SensorData.Add(new SensorData
            {
                ZoneId = seed.Zone.Id, IotDeviceId = seed.Sensor.Id, DeviceCode = "SENSOR-1", Temperature = 20 + i, Humidity = 60,
                RecordedAt = t0.AddMinutes(i / 3) // 3 dòng cùng thời điểm
            });
        await host.Db.SaveChangesAsync();

        var service = host.Get<ISensorDataService>();
        var seen = new List<SensorData>();
        string? cursor = null;
        var pages = 0;
        do
        {
            var page = await service.GetPageByCursorAsync(new SensorDataCursorQuery { ZoneId = seed.Zone.Id, Limit = 10, Cursor = cursor });
            seen.AddRange(page.Items);
            cursor = page.NextCursor;
            pages++;
        } while (cursor != null);

        Assert.Equal(3, pages);
        Assert.Equal(25, seen.Select(s => s.Id).Distinct().Count());
        Assert.Equal(seen.OrderByDescending(s => s.RecordedAt).ThenByDescending(s => s.Id).Select(s => s.Id), seen.Select(s => s.Id));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            service.GetPageByCursorAsync(new SensorDataCursorQuery { Cursor = "khong-hop-le!" }));
    }

    [Fact]
    public void Cursor_round_trips()
    {
        var time = new DateTime(2026, 12, 1, 8, 30, 15, 123, DateTimeKind.Utc);
        var (t, id) = Cursor.Decode(Cursor.Encode(time, 987654321));
        Assert.Equal(time, t);
        Assert.Equal(987654321, id);
    }
}
