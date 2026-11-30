namespace DemoDotNet.Common;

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
