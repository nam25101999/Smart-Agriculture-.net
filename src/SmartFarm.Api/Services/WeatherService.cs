using System.Globalization;
using System.Text.Json;
using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

public interface IWeatherService
{
    /// <summary>Dự báo thời tiết theo tọa độ (có lưu đệm)</summary>
    Task<WeatherForecastDto> GetForecastAsync(decimal latitude, decimal longitude, CancellationToken ct = default);

    /// <summary>Tổng lượng mưa (mm) đã rơi trong RainLookbackHours giờ qua + dự báo RainLookaheadHours giờ tới</summary>
    Task<decimal> GetRainAroundAsync(decimal latitude, decimal longitude, DateTime utcNow, CancellationToken ct = default);
}

/// <summary>Lấy dự báo từ Open-Meteo (https://open-meteo.com) – miễn phí, không cần API key</summary>
public class OpenMeteoWeatherService(
    HttpClient http,
    IMemoryCache cache,
    IOptions<WeatherOptions> options,
    ILogger<OpenMeteoWeatherService> logger) : IWeatherService
{
    private readonly WeatherOptions _options = options.Value;

    public async Task<WeatherForecastDto> GetForecastAsync(decimal latitude, decimal longitude, CancellationToken ct = default)
    {
        if (!_options.Enabled) throw new ExternalServiceException("Tính năng dự báo thời tiết đang tắt");

        var key = $"weather:{latitude:F2}:{longitude:F2}";
        if (cache.TryGetValue(key, out WeatherForecastDto? cached) && cached is not null) return cached;

        var inv = CultureInfo.InvariantCulture;
        var url = $"{_options.BaseUrl}?latitude={latitude.ToString(inv)}&longitude={longitude.ToString(inv)}" +
                  "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
                  "&hourly=temperature_2m,precipitation,precipitation_probability" +
                  "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max" +
                  $"&timezone=auto&past_hours={Math.Clamp(_options.RainLookbackHours, 0, 48)}&forecast_hours=48&forecast_days=7";

        string body;
        try
        {
            using var response = await http.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();
            body = await response.Content.ReadAsStringAsync(ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Không lấy được dự báo thời tiết cho {Lat},{Lon}", latitude, longitude);
            throw new ExternalServiceException("Không lấy được dự báo thời tiết, vui lòng thử lại sau");
        }

        WeatherForecastDto forecast;
        try
        {
            forecast = Parse(body, DateTime.UtcNow);
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or FormatException or InvalidOperationException)
        {
            logger.LogWarning(ex, "Dữ liệu thời tiết không hợp lệ cho {Lat},{Lon}", latitude, longitude);
            throw new ExternalServiceException("Dữ liệu dự báo thời tiết không hợp lệ, vui lòng thử lại sau");
        }
        cache.Set(key, forecast, TimeSpan.FromMinutes(Math.Max(1, _options.CacheMinutes)));
        return forecast;
    }

    public async Task<decimal> GetRainAroundAsync(decimal latitude, decimal longitude, DateTime utcNow, CancellationToken ct = default)
    {
        var forecast = await GetForecastAsync(latitude, longitude, ct);
        var from = utcNow.AddHours(-_options.RainLookbackHours);
        var to = utcNow.AddHours(_options.RainLookaheadHours);
        // Lượng mưa tại mốc giờ T là lượng mưa của 1 giờ trước đó
        return forecast.Hourly.Where(h => h.Time > from && h.Time <= to).Sum(h => h.PrecipitationMm ?? 0);
    }

    /// <summary>Đọc JSON của Open-Meteo (giờ địa phương + utc_offset_seconds) và chuyển mốc giờ sang UTC</summary>
    public static WeatherForecastDto Parse(string json, DateTime retrievedAtUtc)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        var offset = TimeSpan.FromSeconds(root.TryGetProperty("utc_offset_seconds", out var o) ? o.GetInt32() : 0);
        DateTime ToUtc(string local) =>
            DateTime.SpecifyKind(DateTime.Parse(local, CultureInfo.InvariantCulture) - offset, DateTimeKind.Utc);

        var result = new WeatherForecastDto
        {
            Latitude = root.GetProperty("latitude").GetDecimal(),
            Longitude = root.GetProperty("longitude").GetDecimal(),
            Timezone = root.TryGetProperty("timezone", out var tz) ? tz.GetString() : null,
            RetrievedAt = retrievedAtUtc
        };

        if (root.TryGetProperty("current", out var c))
        {
            var code = Int(c, "weather_code");
            result.Current = new CurrentWeatherDto
            {
                Time = ToUtc(c.GetProperty("time").GetString()!),
                TemperatureC = Dec(c, "temperature_2m"),
                HumidityPercent = Dec(c, "relative_humidity_2m"),
                PrecipitationMm = Dec(c, "precipitation"),
                WindSpeedKmh = Dec(c, "wind_speed_10m"),
                WeatherCode = code,
                Description = Describe(code)
            };
        }

        if (root.TryGetProperty("hourly", out var h))
        {
            var times = h.GetProperty("time");
            for (var i = 0; i < times.GetArrayLength(); i++)
                result.Hourly.Add(new HourlyWeatherDto
                {
                    Time = ToUtc(times[i].GetString()!),
                    TemperatureC = Dec(h, "temperature_2m", i),
                    PrecipitationMm = Dec(h, "precipitation", i),
                    PrecipitationProbability = Int(h, "precipitation_probability", i)
                });
        }

        if (root.TryGetProperty("daily", out var d))
        {
            var dates = d.GetProperty("time");
            for (var i = 0; i < dates.GetArrayLength(); i++)
            {
                var code = Int(d, "weather_code", i);
                result.Daily.Add(new DailyWeatherDto
                {
                    Date = DateOnly.Parse(dates[i].GetString()!, CultureInfo.InvariantCulture),
                    TemperatureMinC = Dec(d, "temperature_2m_min", i),
                    TemperatureMaxC = Dec(d, "temperature_2m_max", i),
                    PrecipitationMm = Dec(d, "precipitation_sum", i),
                    PrecipitationProbability = Int(d, "precipitation_probability_max", i),
                    WeatherCode = code,
                    Description = Describe(code)
                });
            }
        }

        var next24 = retrievedAtUtc.AddHours(24);
        result.RainNext24hMm = result.Hourly.Where(x => x.Time > retrievedAtUtc && x.Time <= next24)
            .Sum(x => x.PrecipitationMm ?? 0);
        return result;
    }

    private static JsonElement? Value(JsonElement obj, string name, int? index)
    {
        if (!obj.TryGetProperty(name, out var v)) return null;
        if (index.HasValue)
        {
            if (v.ValueKind != JsonValueKind.Array || index >= v.GetArrayLength()) return null;
            v = v[index.Value];
        }
        return v.ValueKind == JsonValueKind.Number ? v : null;
    }

    private static decimal? Dec(JsonElement obj, string name, int? index = null) => Value(obj, name, index)?.GetDecimal();

    private static int? Int(JsonElement obj, string name, int? index = null) =>
        Value(obj, name, index) is { } v ? (int)Math.Round(v.GetDecimal()) : null;

    /// <summary>Mã thời tiết WMO → mô tả tiếng Việt</summary>
    public static string? Describe(int? code) => code switch
    {
        null => null,
        0 => "Trời quang",
        1 => "Ít mây",
        2 => "Có mây",
        3 => "Nhiều mây",
        45 or 48 => "Sương mù",
        51 or 53 or 55 or 56 or 57 => "Mưa phùn",
        61 => "Mưa nhỏ",
        63 => "Mưa vừa",
        65 => "Mưa to",
        66 or 67 => "Mưa lạnh",
        71 or 73 or 75 or 77 => "Tuyết",
        80 => "Mưa rào nhẹ",
        81 => "Mưa rào",
        82 => "Mưa rào rất to",
        85 or 86 => "Mưa tuyết",
        95 => "Dông",
        96 or 99 => "Dông kèm mưa đá",
        _ => "Không xác định"
    };
}
