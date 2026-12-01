namespace SmartFarm.Api.Common;

/// <summary>Cấu hình nghiệp vụ nông trại (appsettings: "SmartFarm")</summary>
public class SmartFarmOptions
{
    public const string SectionName = "SmartFarm";

    /// <summary>Múi giờ dùng để chạy lịch tưới (IANA hoặc Windows id)</summary>
    public string TimeZoneId { get; set; } = "Asia/Ho_Chi_Minh";

    /// <summary>Thiết bị không gửi heartbeat quá N phút sẽ bị đánh dấu Offline</summary>
    public int DeviceOfflineAfterMinutes { get; set; } = 10;

    /// <summary>Không tạo lại cùng loại cảnh báo cho 1 khu vực trong N phút nếu cảnh báo cũ chưa xử lý</summary>
    public int AlertDeduplicationMinutes { get; set; } = 60;

    /// <summary>Xóa dữ liệu cảm biến cũ hơn N ngày (0 = không xóa)</summary>
    public int SensorDataRetentionDays { get; set; } = 365;

    /// <summary>Chu kỳ quét của bộ lập lịch (giây)</summary>
    public int SchedulerIntervalSeconds { get; set; } = 30;

    /// <summary>Thời hạn refresh token (ngày)</summary>
    public int RefreshTokenDays { get; set; } = 14;

    public TimeZoneInfo GetTimeZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId); }
        catch { return TimeZoneInfo.CreateCustomTimeZone("UTC+7", TimeSpan.FromHours(7), "UTC+7", "UTC+7"); }
    }
}

/// <summary>Dự báo thời tiết ("Weather"), mặc định dùng Open-Meteo (miễn phí, không cần API key)</summary>
public class WeatherOptions
{
    public const string SectionName = "Weather";

    public bool Enabled { get; set; } = true;

    public string BaseUrl { get; set; } = "https://api.open-meteo.com/v1/forecast";

    /// <summary>Lưu đệm kết quả dự báo cho mỗi tọa độ (phút)</summary>
    public int CacheMinutes { get; set; } = 30;

    /// <summary>Tính lượng mưa đã rơi trong N giờ trước lượt tưới</summary>
    public int RainLookbackHours { get; set; } = 3;

    /// <summary>Tính lượng mưa dự báo trong N giờ sau lượt tưới</summary>
    public int RainLookaheadHours { get; set; } = 6;
}
