using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace SmartFarm.Tests;

public class FakePush : IPushSender
{
    public List<(string Token, PushMessage Message)> Sent { get; } = [];
    public HashSet<string> Unregistered { get; } = [];
    public bool IsEnabled => true;

    public Task<IReadOnlyList<PushResult>> SendAsync(IReadOnlyList<string> tokens, PushMessage message, CancellationToken ct = default)
    {
        var results = new List<PushResult>();
        foreach (var t in tokens)
        {
            if (Unregistered.Contains(t))
            {
                results.Add(new PushResult(t, false, "DeviceNotRegistered", TokenInvalid: true));
                continue;
            }
            Sent.Add((t, message));
            results.Add(new PushResult(t, true));
        }
        return Task.FromResult<IReadOnlyList<PushResult>>(results);
    }
}

public class PushNotificationTests
{
    private const string OwnerPhone = "ExponentPushToken[owner-phone]";
    private const string OldPhone = "ExponentPushToken[old-phone]";

    private static async Task<(TestHost host, Seed seed)> SetupAsync()
    {
        var host = new TestHost();
        var seed = await host.SeedAsync();
        return (host, seed);
    }

    private static NotificationDispatcher Dispatcher(TestHost host, FakePush push) =>
        new(host.Get<IUnitOfWork>(), new FakeEmail(), new FakeTelegram(), push, NullLogger<NotificationDispatcher>.Instance);

    private static async Task<int> AlertAsync(TestHost host, Seed seed, AlertSeverity severity)
    {
        var alert = new Alert { ZoneId = seed.Zone.Id, Title = "Nhiệt độ cao", Message = "35°C", Severity = severity };
        host.Db.Alerts.Add(alert);
        await host.Db.SaveChangesAsync();
        return alert.Id;
    }

    [Fact]
    public async Task Alert_is_pushed_to_registered_phones_and_dead_tokens_are_removed()
    {
        var (host, seed) = await SetupAsync();
        using var _h = host;
        host.Db.PushDevices.AddRange(
            new PushDevice { UserId = seed.Farmer1.Id, Token = OwnerPhone, Platform = "android" },
            new PushDevice { UserId = seed.Farmer1.Id, Token = OldPhone, Platform = "ios" },
            new PushDevice { UserId = seed.Farmer2.Id, Token = "ExponentPushToken[other-farmer]" });
        await host.Db.SaveChangesAsync();
        var push = new FakePush();
        push.Unregistered.Add(OldPhone);

        var alertId = await AlertAsync(host, seed, AlertSeverity.Critical);
        await Dispatcher(host, push).DispatchAlertAsync(alertId);

        // Chỉ máy của chủ trại nhận, nông dân trại khác thì không
        var (token, message) = Assert.Single(push.Sent);
        Assert.Equal(OwnerPhone, token);
        Assert.Contains("Nhiệt độ cao", message.Title);
        Assert.Equal("35°C", message.Body);
        Assert.True(message.HighPriority);
        Assert.Equal(alertId, message.Data!["alertId"]);

        // Máy đã gỡ app bị xoá; máy còn lại vẫn nhận nên lần gửi được tính là thành công
        Assert.False(await host.Db.PushDevices.AnyAsync(d => d.Token == OldPhone));
        Assert.True(await host.Db.NotificationLogs.AnyAsync(l => l.Channel == NotificationChannel.Push && l.Success));
    }

    [Fact]
    public async Task Push_respects_min_severity()
    {
        var (host, seed) = await SetupAsync();
        using var _h = host;
        var owner = await host.Db.Users.SingleAsync(u => u.Id == seed.Farmer1.Id);
        owner.NotifyMinSeverity = AlertSeverity.Critical;
        host.Db.PushDevices.Add(new PushDevice { UserId = owner.Id, Token = OwnerPhone });
        await host.Db.SaveChangesAsync();
        var push = new FakePush();

        await Dispatcher(host, push).DispatchAlertAsync(await AlertAsync(host, seed, AlertSeverity.Warning));

        Assert.Empty(push.Sent);
    }

    [Fact]
    public async Task Register_moves_phone_to_new_account_and_unregister_only_touches_own_phone()
    {
        var (host, seed) = await SetupAsync();
        using var _h = host;
        var service = host.Get<IPushDeviceService>();

        host.User.UserId = seed.Farmer1.Id;
        await service.RegisterAsync(new PushTokenDto { Token = OwnerPhone, Platform = "android" });
        await service.RegisterAsync(new PushTokenDto { Token = OwnerPhone, Platform = "android" });
        Assert.Equal(seed.Farmer1.Id, (await host.Db.PushDevices.SingleAsync()).UserId);

        await Assert.ThrowsAsync<BadRequestException>(() => service.RegisterAsync(new PushTokenDto { Token = "not-a-token" }));

        host.User.UserId = seed.Farmer2.Id;
        await service.UnregisterAsync(OwnerPhone); // không phải máy của mình => không xoá
        Assert.True(await host.Db.PushDevices.AnyAsync());

        // Đăng nhập tài khoản khác trên cùng điện thoại => mã chuyển sang tài khoản đó
        await service.RegisterAsync(new PushTokenDto { Token = OwnerPhone, Platform = "android" });
        Assert.Equal(seed.Farmer2.Id, (await host.Db.PushDevices.AsNoTracking().SingleAsync()).UserId);

        await service.UnregisterAsync(OwnerPhone);
        Assert.False(await host.Db.PushDevices.AnyAsync());
    }

    [Fact]
    public async Task Test_notification_reports_phone_status()
    {
        var (host, seed) = await SetupAsync();
        using var _h = host;
        var push = new FakePush();

        var before = await Dispatcher(host, push).SendTestAsync(seed.Farmer1.Id);
        Assert.Contains(before, r => r.StartsWith("Điện thoại: chưa có máy"));

        host.Db.PushDevices.Add(new PushDevice { UserId = seed.Farmer1.Id, Token = OwnerPhone });
        await host.Db.SaveChangesAsync();
        var after = await Dispatcher(host, push).SendTestAsync(seed.Farmer1.Id);

        Assert.Contains("Điện thoại (1 máy): đã gửi", after);
        Assert.Single(push.Sent);
    }

    [Fact]
    public async Task Expo_sender_posts_batch_and_flags_unregistered_devices()
    {
        const string response =
            """{"data":[{"status":"ok","id":"a"},{"status":"error","message":"not registered","details":{"error":"DeviceNotRegistered"}}]}""";
        var handler = new StubHandler(response);
        var sender = new ExpoPushSender(new HttpClient(handler),
            Options.Create(new ExpoPushOptions { AccessToken = "secret" }));

        var results = await sender.SendAsync([OwnerPhone, OldPhone],
            new PushMessage("Tiêu đề", "Nội dung", new Dictionary<string, object?> { ["alertId"] = 7 }, HighPriority: true));

        Assert.True(results[0].Success);
        Assert.False(results[1].Success);
        Assert.True(results[1].TokenInvalid);
        Assert.Equal("https://exp.host/--/api/v2/push/send", handler.Uri!.ToString());
        Assert.Equal("Bearer secret", handler.Authorization);

        using var body = System.Text.Json.JsonDocument.Parse(handler.Body!);
        Assert.Equal(2, body.RootElement.GetArrayLength());
        var first = body.RootElement[0];
        Assert.Equal(OwnerPhone, first.GetProperty("to").GetString());
        Assert.Equal("Tiêu đề", first.GetProperty("title").GetString());
        Assert.Equal("high", first.GetProperty("priority").GetString());
        Assert.Equal("alerts", first.GetProperty("channelId").GetString());
        Assert.Equal(7, first.GetProperty("data").GetProperty("alertId").GetInt32());
    }

    private sealed class StubHandler(string response) : HttpMessageHandler
    {
        public Uri? Uri { get; private set; }
        public string? Body { get; private set; }
        public string? Authorization { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Uri = request.RequestUri;
            Authorization = request.Headers.Authorization?.ToString();
            Body = await request.Content!.ReadAsStringAsync(ct);
            return new HttpResponseMessage(System.Net.HttpStatusCode.OK)
            {
                Content = new StringContent(response, System.Text.Encoding.UTF8, "application/json")
            };
        }
    }
}
