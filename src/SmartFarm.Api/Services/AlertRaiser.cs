using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

/// <summary>Tạo cảnh báo tự động có chống trùng lặp (không spam khi cảm biến gửi liên tục)</summary>
public interface IAlertRaiser
{
    /// <summary>Thêm cảnh báo vào DbContext (chưa lưu). Trả về null nếu đã có cảnh báo tương tự chưa xử lý.</summary>
    Task<Alert?> RaiseAsync(int zoneId, int? deviceId, AlertType type, AlertSeverity severity, string title,
        string message, DateTime utcNow, CancellationToken ct = default);
}

public class AlertRaiser(AppDbContext db, IOptions<SmartFarmOptions> options) : IAlertRaiser
{
    public async Task<Alert?> RaiseAsync(int zoneId, int? deviceId, AlertType type, AlertSeverity severity,
        string title, string message, DateTime utcNow, CancellationToken ct = default)
    {
        var since = utcNow.AddMinutes(-options.Value.AlertDeduplicationMinutes);

        // Cảnh báo cùng loại cùng khu vực (và cùng thiết bị nếu có) chưa xử lý gần đây => bỏ qua
        var duplicate = await db.Alerts.AnyAsync(a =>
            a.ZoneId == zoneId && a.AlertType == type && !a.IsResolved && a.CreatedAt >= since &&
            (deviceId == null || a.IotDeviceId == deviceId), ct)
            || db.Alerts.Local.Any(a => a.ZoneId == zoneId && a.AlertType == type && !a.IsResolved && a.Id == 0);

        if (duplicate) return null;

        var alert = new Alert
        {
            ZoneId = zoneId,
            IotDeviceId = deviceId,
            AlertType = type,
            Severity = severity,
            Title = title.Length > 100 ? title[..100] : title,
            Message = message.Length > 500 ? message[..500] : message,
            CreatedAt = utcNow
        };
        db.Alerts.Add(alert);
        return alert;
    }
}
