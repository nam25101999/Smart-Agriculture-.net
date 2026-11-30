using System.Net;
using System.Net.Mail;
using System.Text;
using System.Threading.Channels;
using DemoDotNet.Common;
using DemoDotNet.Data;
using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DemoDotNet.Services;

// ======================= Kênh gửi =======================

public interface IEmailSender
{
    bool IsEnabled { get; }
    Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken ct = default);
}

public class SmtpEmailSender(IOptions<SmtpOptions> options) : IEmailSender
{
    private readonly SmtpOptions _o = options.Value;
    public bool IsEnabled => _o.Enabled;

    public async Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (!IsEnabled) throw new InvalidOperationException("SMTP chưa được cấu hình");

        using var client = new SmtpClient(_o.Host, _o.Port) { EnableSsl = _o.EnableSsl };
        if (!string.IsNullOrEmpty(_o.UserName))
            client.Credentials = new NetworkCredential(_o.UserName, _o.Password);

        using var message = new MailMessage
        {
            From = new MailAddress(_o.From, _o.FromName, Encoding.UTF8),
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = htmlBody,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = true
        };
        message.To.Add(new MailAddress(toEmail, toName, Encoding.UTF8));
        await client.SendMailAsync(message, ct);
    }
}

public interface ITelegramSender
{
    bool IsEnabled { get; }
    Task SendAsync(string chatId, string text, CancellationToken ct = default);
}

public class TelegramSender(HttpClient http, IOptions<TelegramOptions> options) : ITelegramSender
{
    private readonly TelegramOptions _o = options.Value;
    public bool IsEnabled => _o.Enabled;

    public async Task SendAsync(string chatId, string text, CancellationToken ct = default)
    {
        if (!IsEnabled) throw new InvalidOperationException("Telegram bot chưa được cấu hình");
        var response = await http.PostAsJsonAsync($"https://api.telegram.org/bot{_o.BotToken}/sendMessage",
            new { chat_id = chatId, text, parse_mode = "HTML", disable_web_page_preview = true }, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            throw new HttpRequestException($"Telegram {(int)response.StatusCode}: {body}");
        }
    }
}

// ======================= Hàng đợi =======================

/// <summary>Hàng đợi cảnh báo cần gửi thông báo. Gửi ngoài luồng request để không làm chậm thiết bị IoT.</summary>
public interface INotificationQueue
{
    void Enqueue(int alertId);
    ChannelReader<int> Reader { get; }
}

public class NotificationQueue : INotificationQueue
{
    private readonly Channel<int> _channel = Channel.CreateBounded<int>(
        new BoundedChannelOptions(5000) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true });

    public void Enqueue(int alertId) => _channel.Writer.TryWrite(alertId);
    public ChannelReader<int> Reader => _channel.Reader;
}

// ======================= Điều phối =======================

public interface INotificationDispatcher
{
    /// <summary>Gửi cảnh báo tới chủ nông trại (và Admin/Manager nếu Critical) theo tùy chọn từng người</summary>
    Task DispatchAlertAsync(int alertId, CancellationToken ct = default);

    /// <summary>Gửi tin thử tới chính người dùng để kiểm tra cấu hình</summary>
    Task<List<string>> SendTestAsync(int userId, CancellationToken ct = default);
}

public class NotificationDispatcher(
    AppDbContext db,
    IEmailSender email,
    ITelegramSender telegram,
    ILogger<NotificationDispatcher> logger) : INotificationDispatcher
{
    public async Task DispatchAlertAsync(int alertId, CancellationToken ct = default)
    {
        var alert = await db.Alerts.AsNoTracking()
            .Include(a => a.Zone).ThenInclude(z => z!.Farm)
            .FirstOrDefaultAsync(a => a.Id == alertId, ct);
        if (alert?.Zone?.Farm == null || alert.IsResolved) return;

        var farm = alert.Zone.Farm;
        var recipients = await db.Users.AsNoTracking()
            .Where(u => u.IsActive && u.NotifyMinSeverity <= alert.Severity &&
                        (u.Id == farm.UserId ||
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
        await db.SaveChangesAsync(ct);
    }

    public async Task<List<string>> SendTestAsync(int userId, CancellationToken ct = default)
    {
        var u = await db.Users.AsNoTracking().FirstAsync(x => x.Id == userId, ct);
        var results = new List<string>();

        if (!email.IsEnabled) results.Add("Email: máy chủ chưa cấu hình SMTP");
        else if (!u.NotifyByEmail) results.Add("Email: bạn đang tắt nhận email");
        else results.Add("Email: " + await TrySendAsync(null, u.Id, NotificationChannel.Email,
            () => email.SendAsync(u.Email, u.FullName, "Smart Farm - thử thông báo", "<p>Cấu hình email hoạt động tốt.</p>", ct)));

        if (!telegram.IsEnabled) results.Add("Telegram: máy chủ chưa cấu hình bot");
        else if (string.IsNullOrWhiteSpace(u.TelegramChatId)) results.Add("Telegram: bạn chưa nhập Chat ID");
        else results.Add("Telegram: " + await TrySendAsync(null, u.Id, NotificationChannel.Telegram,
            () => telegram.SendAsync(u.TelegramChatId!, "✅ Smart Farm: cấu hình Telegram hoạt động tốt.", ct)));

        await db.SaveChangesAsync(ct);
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
        db.NotificationLogs.Add(log);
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
