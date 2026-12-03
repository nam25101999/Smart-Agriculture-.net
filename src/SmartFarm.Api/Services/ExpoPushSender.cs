using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using SmartFarm.Api.Common;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

/// <summary>Một thông báo đẩy gửi tới điện thoại</summary>
public record PushMessage(string Title, string Body, IReadOnlyDictionary<string, object?>? Data = null, bool HighPriority = false);

/// <summary>Kết quả gửi tới một mã: thành công, lỗi, và có nên xoá mã (máy đã gỡ app / thu hồi quyền)</summary>
public record PushResult(string Token, bool Success, string? Error = null, bool TokenInvalid = false);

public interface IPushSender
{
    bool IsEnabled { get; }
    Task<IReadOnlyList<PushResult>> SendAsync(IReadOnlyList<string> tokens, PushMessage message, CancellationToken ct = default);
}

/// <summary>Gửi thông báo đẩy qua dịch vụ Expo Push (Expo chuyển tiếp sang FCM / APNs)</summary>
public class ExpoPushSender(HttpClient http, IOptions<ExpoPushOptions> options) : IPushSender
{
    /// <summary>Expo nhận tối đa 100 thông báo mỗi yêu cầu</summary>
    private const int BatchSize = 100;
    /// <summary>Kênh thông báo Android do app tạo sẵn (xem mobile/src/push.ts)</summary>
    public const string AndroidChannelId = "alerts";

    private readonly ExpoPushOptions _o = options.Value;
    public bool IsEnabled => _o.Enabled;

    public static bool IsExpoToken(string token) =>
        (token.StartsWith("ExponentPushToken[") || token.StartsWith("ExpoPushToken[")) && token.EndsWith(']');

    public async Task<IReadOnlyList<PushResult>> SendAsync(IReadOnlyList<string> tokens, PushMessage message, CancellationToken ct = default)
    {
        if (!IsEnabled) throw new InvalidOperationException("Thông báo đẩy đang tắt (ExpoPush:Enabled)");
        var results = new List<PushResult>(tokens.Count);
        foreach (var batch in tokens.Chunk(BatchSize))
        {
            var payload = batch.Select(t => new
            {
                to = t,
                title = message.Title,
                body = message.Body,
                data = message.Data,
                sound = "default",
                priority = message.HighPriority ? "high" : "default",
                channelId = AndroidChannelId,
            });
            using var request = new HttpRequestMessage(HttpMethod.Post, _o.SendUrl) { Content = JsonContent.Create(payload) };
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            if (!string.IsNullOrWhiteSpace(_o.AccessToken))
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _o.AccessToken);

            using var response = await http.SendAsync(request, ct);
            var body = await response.Content.ReadAsStringAsync(ct);
            if (!response.IsSuccessStatusCode)
                throw new HttpRequestException($"Expo Push {(int)response.StatusCode}: {Truncate(body)}");

            var parsed = JsonSerializer.Deserialize<ExpoResponse>(body);
            var tickets = parsed?.Data ?? [];
            for (var i = 0; i < batch.Length; i++)
            {
                var ticket = i < tickets.Count ? tickets[i] : null;
                if (ticket?.Status == "ok")
                    results.Add(new PushResult(batch[i], true));
                else
                {
                    var code = ticket?.Details?.Error;
                    results.Add(new PushResult(batch[i], false,
                        Truncate(ticket?.Message ?? code ?? "Expo không trả kết quả cho mã này"),
                        TokenInvalid: code == "DeviceNotRegistered"));
                }
            }
        }
        return results;
    }

    private static string Truncate(string s) => s.Length > 400 ? s[..400] : s;

    private sealed class ExpoResponse
    {
        [JsonPropertyName("data")] public List<ExpoTicket>? Data { get; set; }
    }

    private sealed class ExpoTicket
    {
        [JsonPropertyName("status")] public string? Status { get; set; }
        [JsonPropertyName("message")] public string? Message { get; set; }
        [JsonPropertyName("details")] public ExpoTicketDetails? Details { get; set; }
    }

    private sealed class ExpoTicketDetails
    {
        [JsonPropertyName("error")] public string? Error { get; set; }
    }
}
