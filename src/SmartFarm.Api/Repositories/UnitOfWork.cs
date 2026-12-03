using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Repositories;

/// <summary>
/// Cài đặt <see cref="IUnitOfWork"/> bằng EF Core. Các repository được tạo khi dùng lần đầu
/// và cùng chia sẻ một <see cref="AppDbContext"/> (vòng đời theo request).
/// </summary>
public class UnitOfWork(AppDbContext context) : IUnitOfWork
{
    private IUserRepository? _users;
    private IFarmRepository? _farms;
    private ISensorDataRepository? _sensorData;
    private IHarvestRecordRepository? _harvestRecords;
    private readonly Dictionary<Type, object> _repositories = [];

    public IUserRepository Users => _users ??= new UserRepository(context);
    public IFarmRepository Farms => _farms ??= new FarmRepository(context);
    public ISensorDataRepository SensorData => _sensorData ??= new SensorDataRepository(context);
    public IHarvestRecordRepository HarvestRecords => _harvestRecords ??= new HarvestRecordRepository(context);

    public IRepository<RefreshToken> RefreshTokens => Repo<RefreshToken>();
    public IRepository<PasswordResetToken> PasswordResetTokens => Repo<PasswordResetToken>();
    public IRepository<NotificationLog> NotificationLogs => Repo<NotificationLog>();
    public IRepository<PushDevice> PushDevices => Repo<PushDevice>();
    public IRepository<FarmMember> FarmMembers => Repo<FarmMember>();
    public IRepository<Zone> Zones => Repo<Zone>();
    public IRepository<Crop> Crops => Repo<Crop>();
    public IRepository<PlantingSeason> PlantingSeasons => Repo<PlantingSeason>();
    public IRepository<FarmActivity> FarmActivities => Repo<FarmActivity>();
    public IRepository<IotDevice> IotDevices => Repo<IotDevice>();
    public IRepository<Actuator> Actuators => Repo<Actuator>();
    public IRepository<ActuatorLog> ActuatorLogs => Repo<ActuatorLog>();
    public IRepository<AutomationRule> AutomationRules => Repo<AutomationRule>();
    public IRepository<IrrigationSchedule> IrrigationSchedules => Repo<IrrigationSchedule>();
    public IRepository<IrrigationLog> IrrigationLogs => Repo<IrrigationLog>();
    public IRepository<Alert> Alerts => Repo<Alert>();
    public IRepository<FileAttachment> FileAttachments => Repo<FileAttachment>();
    public IRepository<AuditLog> AuditLogs => Repo<AuditLog>();

    public Task<int> SaveChangesAsync(CancellationToken ct = default) => context.SaveChangesAsync(ct);

    public Task<bool> CanConnectAsync(CancellationToken ct = default) => context.Database.CanConnectAsync(ct);

    private IRepository<T> Repo<T>() where T : class
    {
        if (!_repositories.TryGetValue(typeof(T), out var repo))
            _repositories[typeof(T)] = repo = new Repository<T>(context);
        return (IRepository<T>)repo;
    }
}
