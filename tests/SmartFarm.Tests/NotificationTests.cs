using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Tests;

public class FakeEmail : IEmailSender
{
    public List<string> Sent { get; } = [];
    public bool IsEnabled => true;
    public Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken ct = default)
    {
        Sent.Add(toEmail);
        return Task.CompletedTask;
    }
}

public class FakeTelegram : ITelegramSender
{
    public List<string> Sent { get; } = [];
    public bool IsEnabled => true;
    public Task SendAsync(string chatId, string text, CancellationToken ct = default)
    {
        if (chatId == "fail") throw new HttpRequestException("boom");
        Sent.Add(chatId);
        return Task.CompletedTask;
    }
}

public class NotificationTests
{
    private static async Task<(TestHost host, Seed seed, User admin)> SetupAsync()
    {
        var host = new TestHost();
        var seed = await host.SeedAsync();
        var admin = new User { FullName = "Admin", Email = "admin@test.vn", Password = "x", Role = Roles.Admin, TelegramChatId = "999" };
        host.Db.Users.Add(admin);
        await host.Db.SaveChangesAsync();
        return (host, seed, admin);
    }

    private static NotificationDispatcher Dispatcher(TestHost host, FakeEmail email, FakeTelegram tg) =>
        new(host.Get<SmartFarm.Api.Repositories.IUnitOfWork>(), email, tg, new FakePush(), Microsoft.Extensions.Logging.Abstractions.NullLogger<NotificationDispatcher>.Instance);

    private static async Task<int> AlertAsync(TestHost host, Seed seed, AlertSeverity severity)
    {
        var alert = new Alert { ZoneId = seed.Zone.Id, Title = "T", Message = "M", Severity = severity };
        host.Db.Alerts.Add(alert);
        await host.Db.SaveChangesAsync();
        return alert.Id;
    }

    [Fact]
    public async Task Warning_goes_to_farm_owner_only()
    {
        var (host, seed, _) = await SetupAsync();
        using var _h = host;
        var email = new FakeEmail(); var tg = new FakeTelegram();

        await Dispatcher(host, email, tg).DispatchAlertAsync(await AlertAsync(host, seed, AlertSeverity.Warning));

        Assert.Equal(["f1@test.vn"], email.Sent);
        Assert.Empty(tg.Sent);
    }

    [Fact]
    public async Task Critical_also_goes_to_admins_and_respects_min_severity()
    {
        var (host, seed, _) = await SetupAsync();
        using var _h = host;
        var owner = await host.Db.Users.SingleAsync(u => u.Id == seed.Farmer1.Id);
        owner.NotifyMinSeverity = AlertSeverity.Critical;
        await host.Db.SaveChangesAsync();
        var email = new FakeEmail(); var tg = new FakeTelegram();

        await Dispatcher(host, email, tg).DispatchAlertAsync(await AlertAsync(host, seed, AlertSeverity.Warning));
        Assert.Empty(email.Sent); // chủ trại chỉ nhận Critical

        await Dispatcher(host, email, tg).DispatchAlertAsync(await AlertAsync(host, seed, AlertSeverity.Critical));
        Assert.Contains("f1@test.vn", email.Sent);
        Assert.Contains("admin@test.vn", email.Sent);
        Assert.Equal(["999"], tg.Sent);
        Assert.DoesNotContain("f2@test.vn", email.Sent); // nông dân khác không nhận
        Assert.True(await host.Db.NotificationLogs.AllAsync(l => l.Success));
    }

    [Fact]
    public async Task Failed_send_is_logged_and_does_not_throw()
    {
        var (host, seed, admin) = await SetupAsync();
        using var _h = host;
        admin.TelegramChatId = "fail";
        await host.Db.SaveChangesAsync();

        await Dispatcher(host, new FakeEmail(), new FakeTelegram())
            .DispatchAlertAsync(await AlertAsync(host, seed, AlertSeverity.Critical));

        var failed = await host.Db.NotificationLogs.SingleAsync(l => !l.Success);
        Assert.Equal(NotificationChannel.Telegram, failed.Channel);
        Assert.Equal("boom", failed.Error);
    }
}
