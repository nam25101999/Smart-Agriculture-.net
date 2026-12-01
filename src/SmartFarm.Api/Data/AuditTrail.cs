using System.Text.Json;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace SmartFarm.Api.Data;

/// <summary>
/// Thu thập thay đổi từ ChangeTracker để ghi AuditLog.
/// Bỏ qua dữ liệu sinh liên tục (cảm biến, nhật ký thiết bị...) và các trường kỹ thuật cập nhật thường xuyên.
/// </summary>
internal static class AuditTrail
{
    /// <summary>Không ghi nhật ký cho các bảng có khối lượng lớn hoặc tự sinh</summary>
    private static readonly HashSet<Type> IgnoredTypes =
    [
        typeof(AuditLog), typeof(SensorData), typeof(ActuatorLog), typeof(IrrigationLog),
        typeof(NotificationLog), typeof(RefreshToken), typeof(PasswordResetToken)
    ];

    /// <summary>Chỉ ghi khi có người dùng thao tác (bỏ qua bản ghi do hệ thống tự tạo)</summary>
    private static readonly HashSet<Type> UserOnlyTypes = [typeof(Alert)];

    /// <summary>Trường kỹ thuật thay đổi liên tục: thay đổi chỉ gồm các trường này thì không ghi</summary>
    private static readonly HashSet<string> NoiseProperties =
    [
        "UpdatedAt", "LastPingAt", "LastLoginAt", "LastRunAt", "LastTriggeredAt", "AutoOffAt",
        "FailedLoginCount", "LockoutEndAt", "IpAddress", "FirmwareVersion"
    ];

    /// <summary>Không bao giờ ghi giá trị của các trường bí mật</summary>
    private static readonly HashSet<string> SecretProperties = ["Password", "ApiKeyHash", "TokenHash"];

    private static readonly JsonSerializerOptions Json = new() { WriteIndented = false };

    public sealed class Pending(EntityEntry entry, string action, Dictionary<string, object?>? changes)
    {
        public EntityEntry Entry { get; } = entry;
        public string Action { get; } = action;
        public Dictionary<string, object?>? Changes { get; private set; } = changes;
        public string? EntityId { get; private set; } = action == "Create" ? null : KeyOf(entry);

        /// <summary>Bản ghi mới: lấy khóa và giá trị sau khi lưu (để có Id do CSDL sinh)</summary>
        public void Complete()
        {
            if (Action != "Create") return;
            EntityId = KeyOf(Entry);
            Changes = Snapshot(Entry, current: true);
        }
    }

    public static List<Pending> Collect(ChangeTracker tracker, bool hasUser)
    {
        var result = new List<Pending>();
        foreach (var entry in tracker.Entries())
        {
            var type = entry.Metadata.ClrType;
            if (IgnoredTypes.Contains(type) || entry.Metadata.IsOwned()) continue;
            if (!hasUser && UserOnlyTypes.Contains(type)) continue;

            switch (entry.State)
            {
                case EntityState.Added:
                    result.Add(new Pending(entry, "Create", null));
                    break;
                case EntityState.Deleted:
                    result.Add(new Pending(entry, "Delete", Snapshot(entry, current: false)));
                    break;
                case EntityState.Modified:
                    var diff = Diff(entry);
                    if (diff.Count > 0) result.Add(new Pending(entry, "Update", diff));
                    break;
            }
        }
        return result;
    }

    public static AuditLog ToLog(Pending p, IAuditContext ctx, DateTime utcNow) => new()
    {
        UserId = ctx.UserId,
        UserName = Truncate(ctx.UserName, 150),
        Action = p.Action,
        EntityType = p.Entry.Metadata.ClrType.Name,
        EntityId = Truncate(p.EntityId, 50),
        Changes = p.Changes is { Count: > 0 } ? JsonSerializer.Serialize(p.Changes, Json) : null,
        IpAddress = Truncate(ctx.IpAddress, 45),
        CreatedAt = utcNow
    };

    private static Dictionary<string, object?> Diff(EntityEntry entry)
    {
        var diff = new Dictionary<string, object?>();
        var meaningful = false;
        foreach (var prop in entry.Properties)
        {
            if (!prop.IsModified || prop.Metadata.IsPrimaryKey()) continue;
            if (Equals(prop.OriginalValue, prop.CurrentValue)) continue;
            var name = prop.Metadata.Name;
            if (!NoiseProperties.Contains(name)) meaningful = true;
            diff[name] = SecretProperties.Contains(name)
                ? new { old = "***", @new = "***" }
                : new { old = prop.OriginalValue, @new = prop.CurrentValue };
        }
        return meaningful ? diff : [];
    }

    private static Dictionary<string, object?> Snapshot(EntityEntry entry, bool current)
    {
        var values = new Dictionary<string, object?>();
        foreach (var prop in entry.Properties)
        {
            var name = prop.Metadata.Name;
            if (NoiseProperties.Contains(name)) continue;
            var value = current ? prop.CurrentValue : prop.OriginalValue;
            if (value is null) continue;
            values[name] = SecretProperties.Contains(name) ? "***" : value;
        }
        return values;
    }

    private static string? KeyOf(EntityEntry entry)
    {
        var key = entry.Metadata.FindPrimaryKey();
        if (key is null) return null;
        return string.Join(",", key.Properties.Select(p => entry.Property(p.Name).CurrentValue?.ToString()));
    }

    private static string? Truncate(string? s, int max) => s is null || s.Length <= max ? s : s[..max];
}
