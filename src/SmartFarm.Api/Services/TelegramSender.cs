using System.Net;
using System.Net.Mail;
using System.Text;
using System.Threading.Channels;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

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
