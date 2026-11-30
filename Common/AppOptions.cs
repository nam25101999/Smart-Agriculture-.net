namespace DemoDotNet.Common;

/// <summary>Bảo mật tài khoản (appsettings: "Security")</summary>
public class SecurityOptions
{
    public const string SectionName = "Security";

    /// <summary>Số lần đăng nhập sai liên tiếp trước khi tạm khóa</summary>
    public int MaxFailedLogins { get; set; } = 5;

    public int LockoutMinutes { get; set; } = 15;

    public int PasswordResetTokenMinutes { get; set; } = 30;

    /// <summary>URL giao diện web, dùng để tạo link đặt lại mật khẩu trong email</summary>
    public string FrontendUrl { get; set; } = "http://localhost:3000";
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
