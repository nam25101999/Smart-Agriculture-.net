using System.Net;
using System.Net.Mail;
using System.Text;
using System.Threading.Channels;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Services;

public interface INotificationDispatcher
{
    /// <summary>Gửi cảnh báo tới chủ nông trại (và Admin/Manager nếu Critical) theo tùy chọn từng người</summary>
    Task DispatchAlertAsync(int alertId, CancellationToken ct = default);

    /// <summary>Gửi tin thử tới chính người dùng để kiểm tra cấu hình</summary>
    Task<List<string>> SendTestAsync(int userId, CancellationToken ct = default);
}

public class NotificationDispatcher(
    IUnitOfWork uow,
    IEmailSender email,
    ITelegramSender telegram,
    ILogger<NotificationDispatcher> logger) : INotificationDispatcher
{
    public async Task DispatchAlertAsync(int alertId, CancellationToken ct = default)
    {
        var alert = await uow.Alerts.QueryNoTracking()
            .Include(a => a.Zone).ThenInclude(z => z!.Farm)
            .FirstOrDefaultAsync(a => a.Id == alertId, ct);
        if (alert?.Zone?.Farm == null || alert.IsResolved) return;

        var farm = alert.Zone.Farm;
        var memberIds = await uow.FarmMembers.QueryNoTracking()
            .Where(m => m.FarmId == farm.Id && m.Role >= FarmRole.Worker)
            .Select(m => m.UserId)
            .ToListAsync(ct);
        var recipients = await uow.Users.QueryNoTracking()
            .Where(u => u.IsActive && u.NotifyMinSeverity <= alert.Severity &&
                        (u.Id == farm.UserId || memberIds.Contains(u.Id) ||
                         (alert.Severity == AlertSeverity.Critical && (u.Role == Roles.Admin || u.Role == Roles.Manager))))
            .ToListAsync(ct);

        var subject = $"[{SeverityLabel(alert.Severity)}] {alert.Title}";
        var text = $"<b>{Escape(subject)}</b>\n{Escape(alert.Message)}\n\nNông trại: {Escape(farm.Name)}\nKhu vực: {Escape(alert.Zone.Name)}\nThời điểm: {alert.CreatedAt:dd/MM/yyyy HH:mm} UTC";
        var html = $"<h3>{Escape(subject)}</h3><p>{Escape(alert.Message)}</p>" +
                   $"<p>Nông trại: <b>{Escape(farm.Name)}</b><br/>Khu vực: <b>{Escape(alert.Zone.Name)}</b><br/>" +
                   $"Thời điểm: {alert.CreatedAt:dd/MM/yyyy HH:mm} UTC</p>";

        foreach (var u in recipients)
        {
            if (u.NotifyByEmail && email.IsEnabled)
                await TrySendAsync(alert.Id, u.Id, NotificationChannel.Email,
                    () => email.SendAsync(u.Email, u.FullName, subject, html, ct));
            if (!string.IsNullOrWhiteSpace(u.TelegramChatId) && telegram.IsEnabled)
                await TrySendAsync(alert.Id, u.Id, NotificationChannel.Telegram,
                    () => telegram.SendAsync(u.TelegramChatId!, text, ct));
        }
        await uow.SaveChangesAsync(ct);
    }

    public async Task<List<string>> SendTestAsync(int userId, CancellationToken ct = default)
    {
        var u = await uow.Users.QueryNoTracking().FirstAsync(x => x.Id == userId, ct);
        var results = new List<string>();

        if (!email.IsEnabled) results.Add("Email: máy chủ chưa cấu hình SMTP");
        else if (!u.NotifyByEmail) results.Add("Email: bạn đang tắt nhận email");
        else results.Add("Email: " + await TrySendAsync(null, u.Id, NotificationChannel.Email,
            () => email.SendAsync(u.Email, u.FullName, "Smart Farm - thử thông báo", "<p>Cấu hình email hoạt động tốt.</p>", ct)));

        if (!telegram.IsEnabled) results.Add("Telegram: máy chủ chưa cấu hình bot");
        else if (string.IsNullOrWhiteSpace(u.TelegramChatId)) results.Add("Telegram: bạn chưa nhập Chat ID");
        else results.Add("Telegram: " + await TrySendAsync(null, u.Id, NotificationChannel.Telegram,
            () => telegram.SendAsync(u.TelegramChatId!, "✅ Smart Farm: cấu hình Telegram hoạt động tốt.", ct)));

        await uow.SaveChangesAsync(ct);
        return results;
    }

    private async Task<string> TrySendAsync(int? alertId, int userId, NotificationChannel channel, Func<Task> send)
    {
        var log = new NotificationLog { AlertId = alertId, UserId = userId, Channel = channel, SentAt = DateTime.UtcNow };
        try
        {
            await send();
            log.Success = true;
        }
        catch (Exception ex)
        {
            log.Error = ex.Message.Length > 500 ? ex.Message[..500] : ex.Message;
            logger.LogWarning(ex, "Failed to send {Channel} notification to user {UserId}", channel, userId);
        }
        uow.NotificationLogs.Add(log);
        return log.Success ? "đã gửi" : "lỗi - " + log.Error;
    }

    private static string SeverityLabel(AlertSeverity s) => s switch
    {
        AlertSeverity.Critical => "KHẨN CẤP",
        AlertSeverity.Warning => "CẢNH BÁO",
        _ => "THÔNG TIN"
    };

    private static string Escape(string s) => WebUtility.HtmlEncode(s);
}
