using DemoDotNet.Entities;
using Microsoft.EntityFrameworkCore;

namespace DemoDotNet.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    // Khai báo toàn bộ 11 bảng Entity cho hệ thống Nông nghiệp thông minh
    public DbSet<User> Users => Set<User>();
    public DbSet<Farm> Farms => Set<Farm>();
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<Crop> Crops => Set<Crop>();
    public DbSet<PlantingSeason> PlantingSeasons => Set<PlantingSeason>();
    public DbSet<IotDevice> IotDevices => Set<IotDevice>();
    public DbSet<SensorData> SensorData => Set<SensorData>();
    public DbSet<Actuator> Actuators => Set<Actuator>();
    public DbSet<IrrigationSchedule> IrrigationSchedules => Set<IrrigationSchedule>();
    public DbSet<Alert> Alerts => Set<Alert>();
    public DbSet<HarvestRecord> HarvestRecords => Set<HarvestRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // 1. User: Email là duy nhất (Unique Index)
        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        // 2. Farm: Liên kết với User
        modelBuilder.Entity<Farm>()
            .HasOne(f => f.User)
            .WithMany(u => u.Farms)
            .HasForeignKey(f => f.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        // 3. Zone: Thuộc về 1 Nông trại
        modelBuilder.Entity<Zone>()
            .HasOne(z => z.Farm)
            .WithMany(f => f.Zones)
            .HasForeignKey(z => z.FarmId)
            .OnDelete(DeleteBehavior.Cascade);

        // 4. PlantingSeason: Vụ mùa liên kết với Zone và Crop
        modelBuilder.Entity<PlantingSeason>()
            .HasOne(ps => ps.Zone)
            .WithMany(z => z.PlantingSeasons)
            .HasForeignKey(ps => ps.ZoneId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<PlantingSeason>()
            .HasOne(ps => ps.Crop)
            .WithMany(c => c.PlantingSeasons)
            .HasForeignKey(ps => ps.CropId)
            .OnDelete(DeleteBehavior.Restrict);

        // 5. IotDevice: Mã thiết bị là duy nhất, thuộc về 1 Zone
        modelBuilder.Entity<IotDevice>()
            .HasIndex(d => d.DeviceCode)
            .IsUnique();

        modelBuilder.Entity<IotDevice>()
            .HasOne(d => d.Zone)
            .WithMany(z => z.IotDevices)
            .HasForeignKey(d => d.ZoneId)
            .OnDelete(DeleteBehavior.Cascade);

        // 6. Actuator: Thuộc về 1 thiết bị IoT
        modelBuilder.Entity<Actuator>()
            .HasOne(a => a.IotDevice)
            .WithMany(d => d.Actuators)
            .HasForeignKey(a => a.IotDeviceId)
            .OnDelete(DeleteBehavior.Cascade);

        // 7. SensorData: Liên kết thiết bị IoT, Index theo mã thiết bị và thời gian đo
        modelBuilder.Entity<SensorData>()
            .HasIndex(s => new { s.DeviceCode, s.RecordedAt });

        modelBuilder.Entity<SensorData>()
            .HasOne(s => s.IotDevice)
            .WithMany(d => d.SensorDataList)
            .HasForeignKey(s => s.IotDeviceId)
            .OnDelete(DeleteBehavior.SetNull);

        // 8. IrrigationSchedule: Lịch tưới theo Zone
        modelBuilder.Entity<IrrigationSchedule>()
            .HasOne(s => s.Zone)
            .WithMany(z => z.IrrigationSchedules)
            .HasForeignKey(s => s.ZoneId)
            .OnDelete(DeleteBehavior.Cascade);

        // 9. Alert: Cảnh báo liên kết với Zone và IotDevice (dùng NoAction tránh Multiple Cascade Paths trong SQL Server)
        modelBuilder.Entity<Alert>()
            .HasOne(a => a.Zone)
            .WithMany(z => z.Alerts)
            .HasForeignKey(a => a.ZoneId)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<Alert>()
            .HasOne(a => a.IotDevice)
            .WithMany(d => d.Alerts)
            .HasForeignKey(a => a.IotDeviceId)
            .OnDelete(DeleteBehavior.NoAction);

        // 10. HarvestRecord: Thu hoạch gắn với vụ mùa
        modelBuilder.Entity<HarvestRecord>()
            .HasOne(h => h.PlantingSeason)
            .WithMany(ps => ps.HarvestRecords)
            .HasForeignKey(h => h.PlantingSeasonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
