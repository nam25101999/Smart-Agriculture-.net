using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Repositories;

/// <summary>
/// Unit of Work: gom tất cả repository dùng chung một phiên làm việc với CSDL.
/// Mọi thay đổi qua các repository được ghi xuống CSDL cùng lúc (một giao dịch) khi gọi <see cref="SaveChangesAsync"/>.
/// </summary>
public interface IUnitOfWork
{
    // Repository riêng (có truy vấn đặc thù)
    IUserRepository Users { get; }
    IFarmRepository Farms { get; }
    ISensorDataRepository SensorData { get; }
    IHarvestRecordRepository HarvestRecords { get; }

    // Repository chung
    IRepository<RefreshToken> RefreshTokens { get; }
    IRepository<PasswordResetToken> PasswordResetTokens { get; }
    IRepository<NotificationLog> NotificationLogs { get; }
    IRepository<PushDevice> PushDevices { get; }
    IRepository<FarmMember> FarmMembers { get; }
    IRepository<Zone> Zones { get; }
    IRepository<Crop> Crops { get; }
    IRepository<PlantingSeason> PlantingSeasons { get; }
    IRepository<FarmActivity> FarmActivities { get; }
    IRepository<IotDevice> IotDevices { get; }
    IRepository<Actuator> Actuators { get; }
    IRepository<ActuatorLog> ActuatorLogs { get; }
    IRepository<AutomationRule> AutomationRules { get; }
    IRepository<IrrigationSchedule> IrrigationSchedules { get; }
    IRepository<IrrigationLog> IrrigationLogs { get; }
    IRepository<Alert> Alerts { get; }
    IRepository<FileAttachment> FileAttachments { get; }
    IRepository<AuditLog> AuditLogs { get; }

    /// <summary>Lưu mọi thay đổi đang chờ; trả về số dòng bị ảnh hưởng</summary>
    Task<int> SaveChangesAsync(CancellationToken ct = default);

    /// <summary>Kiểm tra kết nối CSDL (health check)</summary>
    Task<bool> CanConnectAsync(CancellationToken ct = default);
}
