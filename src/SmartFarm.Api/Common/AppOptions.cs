namespace SmartFarm.Api.Common;

/// <summary>Bảo mật tài khoản (appsettings: "Security")</summary>
public class SecurityOptions
{
    public const string SectionName = "Security";

    /// <summary>Số lần đăng nhập sai liên tiếp trước khi tạm khóa</summary>
    public int MaxFailedLogins { get; set; } = 5;

    public int LockoutMinutes { get; set; } = 15;

    public int PasswordResetTokenMinutes { get; set; } = 10;

    public int PasswordResetMaxAttempts { get; set; } = 5;

    /// <summary>URL giao diện web</summary>
    public string FrontendUrl { get; set; } = "http://localhost:3000";
}

/// <summary>Client IDs cho Google Identity Services và các ứng dụng khách được phép.</summary>
public class GoogleAuthOptions
{
    public const string SectionName = "Google";
    public string[] ClientIds { get; set; } = [];
}

/// <summary>Tài khoản Admin đầu tiên được tạo khi CSDL chưa có Admin nào ("Bootstrap")</summary>
public class BootstrapOptions
{
    public const string SectionName = "Bootstrap";
    public string? AdminEmail { get; set; }
    public string? AdminPassword { get; set; }
    public string AdminName { get; set; } = "Quản trị hệ thống";
}

/// <summary>Máy chủ gửi email ("Smtp"). Để trống Host = tắt email.</summary>
public class SmtpOptions
{
    public const string SectionName = "Smtp";
    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;
    public string? UserName { get; set; }
    public string? Password { get; set; }
    public string From { get; set; } = "smartfarm@localhost";
    public string FromName { get; set; } = "Smart Farm";
    public bool Enabled => !string.IsNullOrWhiteSpace(Host);
}

/// <summary>Bot Telegram gửi cảnh báo ("Telegram"). Để trống BotToken = tắt.</summary>
public class TelegramOptions
{
    public const string SectionName = "Telegram";
    public string? BotToken { get; set; }
    public bool Enabled => !string.IsNullOrWhiteSpace(BotToken);
}

/// <summary>Thông báo đẩy lên điện thoại qua dịch vụ Expo Push ("ExpoPush")</summary>
public class ExpoPushOptions
{
    public const string SectionName = "ExpoPush";
    public bool Enabled { get; set; } = true;
    public string SendUrl { get; set; } = "https://exp.host/--/api/v2/push/send";
    /// <summary>Không bắt buộc: chỉ cần khi bật "Enhanced push security" trên tài khoản Expo</summary>
    public string? AccessToken { get; set; }
}

/// <summary>Tải file lên ("Uploads")</summary>
public class UploadOptions
{
    public const string SectionName = "Uploads";

    /// <summary>Thư mục lưu file (tương đối với thư mục chạy ứng dụng hoặc đường dẫn tuyệt đối)</summary>
    public string RootPath { get; set; } = "uploads";

    /// <summary>Đường dẫn URL công khai để tải file về</summary>
    public string RequestPath { get; set; } = "/uploads";

    /// <summary>Dung lượng tối đa mỗi ảnh (MB)</summary>
    public int MaxImageSizeMB { get; set; } = 5;

    /// <summary>Dung lượng tối đa mỗi tài liệu (MB)</summary>
    public int MaxDocumentSizeMB { get; set; } = 20;

    /// <summary>Số file tối đa cho mỗi đối tượng</summary>
    public int MaxFilesPerOwner { get; set; } = 50;

    public long MaxImageSizeBytes => MaxImageSizeMB * 1024L * 1024L;
    public long MaxDocumentSizeBytes => MaxDocumentSizeMB * 1024L * 1024L;
}

/// <summary>Truy xuất nguồn gốc ("Traceability")</summary>
public class TraceabilityOptions
{
    public const string SectionName = "Traceability";

    /// <summary>
    /// Địa chỉ công khai mà người mua truy cập khi quét QR, ví dụ https://nongtrai.vn.
    /// Để trống = dùng địa chỉ của request hiện tại.
    /// </summary>
    public string? PublicBaseUrl { get; set; }
}
