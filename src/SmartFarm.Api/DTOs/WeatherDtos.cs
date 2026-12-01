namespace SmartFarm.Api.DTOs;

public class WeatherForecastDto
{
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string? Timezone { get; set; }
    public DateTime RetrievedAt { get; set; }
    public CurrentWeatherDto? Current { get; set; }

    /// <summary>Tổng lượng mưa dự báo 24 giờ tới (mm)</summary>
    public decimal RainNext24hMm { get; set; }

    /// <summary>Theo giờ (giờ UTC), gồm vài giờ đã qua và 48 giờ tới</summary>
    public List<HourlyWeatherDto> Hourly { get; set; } = [];

    /// <summary>Theo ngày (ngày địa phương), 7 ngày tới</summary>
    public List<DailyWeatherDto> Daily { get; set; } = [];
}

public class CurrentWeatherDto
{
    public DateTime Time { get; set; }
    public decimal? TemperatureC { get; set; }
    public decimal? HumidityPercent { get; set; }
    public decimal? PrecipitationMm { get; set; }
    public decimal? WindSpeedKmh { get; set; }
    public int? WeatherCode { get; set; }
    public string? Description { get; set; }
}

public class HourlyWeatherDto
{
    public DateTime Time { get; set; }
    public decimal? TemperatureC { get; set; }
    public decimal? PrecipitationMm { get; set; }
    public int? PrecipitationProbability { get; set; }
}

public class DailyWeatherDto
{
    public DateOnly Date { get; set; }
    public decimal? TemperatureMinC { get; set; }
    public decimal? TemperatureMaxC { get; set; }
    public decimal? PrecipitationMm { get; set; }
    public int? PrecipitationProbability { get; set; }
    public int? WeatherCode { get; set; }
    public string? Description { get; set; }
}
