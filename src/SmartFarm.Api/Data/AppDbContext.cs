using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Data;

public class AppDbContext : DbContext
{
    private readonly IAuditContext? _audit;
    private bool _writingAudit;

    /// <param name="options">Cấu hình EF Core</param>
    /// <param name="audit">Người thao tác hiện tại; null = không ghi nhật ký thao tác (ví dụ khi tạo migration)</param>
    public AppDbContext(DbContextOptions<AppDbContext> options, IAuditContext? audit = null) : base(options)
    {
        _audit = audit;
    }

    // ---------- Nhật ký thao tác tự động ----------

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        if (_audit is null || _writingAudit) return base.SaveChanges(acceptAllChangesOnSuccess);
        var pending = AuditTrail.Collect(ChangeTracker, _audit.UserId.HasValue);
        var result = base.SaveChanges(acceptAllChangesOnSuccess);
        if (AddAuditLogs(pending))
        {
            try { _writingAudit = true; base.SaveChanges(acceptAllChangesOnSuccess); }
            finally { _writingAudit = false; }
        }
        return result;
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        if (_audit is null || _writingAudit) return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        var pending = AuditTrail.Collect(ChangeTracker, _audit.UserId.HasValue);
        var result = await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        if (AddAuditLogs(pending))
        {
            try { _writingAudit = true; await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken); }
            finally { _writingAudit = false; }
        }
        return result;
    }

    private bool AddAuditLogs(List<AuditTrail.Pending> pending)
    {
        if (pending.Count == 0) return false;
        var now = DateTime.UtcNow;
        foreach (var p in pending)
        {
            p.Complete();
            AuditLogs.Add(AuditTrail.ToLog(p, _audit!, now));
        }
        return true;
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Farm> Farms => Set<Farm>();
    public DbSet<FarmMember> FarmMembers => Set<FarmMember>();
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<Crop> Crops => Set<Crop>();
    public DbSet<PlantingSeason> PlantingSeasons => Set<PlantingSeason>();
    public DbSet<FarmActivity> FarmActivities => Set<FarmActivity>();
    public DbSet<IotDevice> IotDevices => Set<IotDevice>();
    public DbSet<SensorData> SensorData => Set<SensorData>();
    public DbSet<Actuator> Actuators => Set<Actuator>();
    public DbSet<ActuatorLog> ActuatorLogs => Set<ActuatorLog>();
    public DbSet<AutomationRule> AutomationRules => Set<AutomationRule>();
    public DbSet<IrrigationSchedule> IrrigationSchedules => Set<IrrigationSchedule>();
    public DbSet<IrrigationLog> IrrigationLogs => Set<IrrigationLog>();
    public DbSet<Alert> Alerts => Set<Alert>();
    public DbSet<HarvestRecord> HarvestRecords => Set<HarvestRecord>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<NotificationLog> NotificationLogs => Set<NotificationLog>();
    public DbSet<PushDevice> PushDevices => Set<PushDevice>();
    public DbSet<FileAttachment> FileAttachments => Set<FileAttachment>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Mọi thời điểm lưu ở dạng UTC => đọc ra gắn Kind=Utc để JSON có hậu tố "Z"
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<DateTime?>().HaveConversion<NullableUtcDateTimeConverter>();
    }

    private sealed class UtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : v,
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private sealed class NullableUtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime?, DateTime?>(
        v => v.HasValue && v.Value.Kind == DateTimeKind.Local ? v.Value.ToUniversalTime() : v,
        v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ---------- Người dùng & xác thực ----------
        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.HasIndex(u => u.GoogleSubject).IsUnique().HasFilter("[GoogleSubject] IS NOT NULL");
        });

        modelBuilder.Entity<RefreshToken>(e =>
        {
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.HasOne(t => t.User).WithMany(u => u.RefreshTokens)
                .HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PasswordResetToken>(e =>
        {
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.HasOne(t => t.User).WithMany()
                .HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PushDevice>(e =>
        {
            e.HasIndex(d => d.Token).IsUnique();
            e.HasOne(d => d.User).WithMany(u => u.PushDevices)
                .HasForeignKey(d => d.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<NotificationLog>(e =>
        {
            e.HasIndex(n => n.SentAt);
            e.HasIndex(n => n.AlertId);
        });

        // ---------- Nhật ký thao tác ----------
        modelBuilder.Entity<AuditLog>(e =>
        {
            e.HasIndex(a => a.CreatedAt);
            e.HasIndex(a => new { a.EntityType, a.EntityId });
            e.HasIndex(a => a.UserId);
        });

        // ---------- File tải lên (ảnh + tài liệu) ----------
        modelBuilder.Entity<FileAttachment>(e =>
        {
            e.HasIndex(f => new { f.OwnerType, f.OwnerId, f.Kind });
            e.HasIndex(f => f.StorageKey).IsUnique();
        });

        // ---------- Nông trại / Khu vực ----------
        modelBuilder.Entity<Farm>()
            .HasOne(f => f.User).WithMany(u => u.Farms)
            .HasForeignKey(f => f.UserId).OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<FarmMember>(e =>
        {
            e.HasIndex(m => new { m.FarmId, m.UserId }).IsUnique();
            e.HasOne(m => m.Farm).WithMany(f => f.Members)
                .HasForeignKey(m => m.FarmId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(m => m.User).WithMany(u => u.FarmMemberships)
                .HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Zone>()
            .HasOne(z => z.Farm).WithMany(f => f.Zones)
            .HasForeignKey(z => z.FarmId).OnDelete(DeleteBehavior.Cascade);

        // ---------- Vụ mùa ----------
        modelBuilder.Entity<PlantingSeason>(e =>
        {
            e.HasIndex(ps => ps.SeasonCode).IsUnique();
            e.HasIndex(ps => new { ps.ZoneId, ps.Status });
            e.HasOne(ps => ps.Zone).WithMany(z => z.PlantingSeasons)
                .HasForeignKey(ps => ps.ZoneId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(ps => ps.Crop).WithMany(c => c.PlantingSeasons)
                .HasForeignKey(ps => ps.CropId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<FarmActivity>()
            .HasOne(a => a.PlantingSeason).WithMany(ps => ps.Activities)
            .HasForeignKey(a => a.PlantingSeasonId).OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<HarvestRecord>(e =>
        {
            e.HasIndex(h => h.TraceCode).IsUnique();
            e.HasOne(h => h.PlantingSeason).WithMany(ps => ps.HarvestRecords)
                .HasForeignKey(h => h.PlantingSeasonId).OnDelete(DeleteBehavior.Cascade);
        });

        // ---------- Thiết bị IoT ----------
        modelBuilder.Entity<IotDevice>(e =>
        {
            e.HasIndex(d => d.DeviceCode).IsUnique();
            e.HasOne(d => d.Zone).WithMany(z => z.IotDevices)
                .HasForeignKey(d => d.ZoneId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Actuator>()
            .HasOne(a => a.IotDevice).WithMany(d => d.Actuators)
            .HasForeignKey(a => a.IotDeviceId).OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ActuatorLog>(e =>
        {
            e.HasIndex(l => new { l.ActuatorId, l.CreatedAt });
            e.HasOne(l => l.Actuator).WithMany(a => a.Logs)
                .HasForeignKey(l => l.ActuatorId).OnDelete(DeleteBehavior.Cascade);
        });

        // ---------- Dữ liệu cảm biến ----------
        modelBuilder.Entity<SensorData>(e =>
        {
            e.HasIndex(s => new { s.DeviceCode, s.RecordedAt });
            e.HasIndex(s => new { s.ZoneId, s.RecordedAt });
            e.HasIndex(s => new { s.IotDeviceId, s.RecordedAt });
            e.HasIndex(s => new { s.RecordedAt, s.Id }); // phân trang theo con trỏ + dọn dữ liệu cũ
            e.HasOne(s => s.IotDevice).WithMany(d => d.SensorDataList)
                .HasForeignKey(s => s.IotDeviceId).OnDelete(DeleteBehavior.SetNull);
        });

        // ---------- Tự động hóa ----------
        // SQL Server không cho phép nhiều đường cascade => FK tới Actuator dùng NoAction, service tự dọn
        modelBuilder.Entity<AutomationRule>(e =>
        {
            e.HasOne(r => r.Zone).WithMany(z => z.AutomationRules)
                .HasForeignKey(r => r.ZoneId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(r => r.Actuator).WithMany()
                .HasForeignKey(r => r.ActuatorId).OnDelete(DeleteBehavior.NoAction);
        });

        // ---------- Tưới tiêu ----------
        modelBuilder.Entity<IrrigationSchedule>()
            .HasOne(s => s.Zone).WithMany(z => z.IrrigationSchedules)
            .HasForeignKey(s => s.ZoneId).OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<IrrigationLog>(e =>
        {
            e.HasIndex(l => new { l.ZoneId, l.StartedAt });
            e.HasOne(l => l.Zone).WithMany()
                .HasForeignKey(l => l.ZoneId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(l => l.IrrigationSchedule).WithMany()
                .HasForeignKey(l => l.IrrigationScheduleId).OnDelete(DeleteBehavior.NoAction);
        });

        // ---------- Cảnh báo ----------
        modelBuilder.Entity<Alert>(e =>
        {
            e.HasIndex(a => new { a.ZoneId, a.IsResolved, a.AlertType });
            e.HasIndex(a => a.CreatedAt);
            e.HasOne(a => a.Zone).WithMany(z => z.Alerts)
                .HasForeignKey(a => a.ZoneId).OnDelete(DeleteBehavior.NoAction);
            e.HasOne(a => a.IotDevice).WithMany(d => d.Alerts)
                .HasForeignKey(a => a.IotDeviceId).OnDelete(DeleteBehavior.NoAction);
        });
    }
}
