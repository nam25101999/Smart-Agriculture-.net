using SmartFarm.Api.Repositories;
using SmartFarm.Api.Services;

namespace SmartFarm.Api.Common;

public static class ServiceRegistration
{
    /// <summary>Đăng ký toàn bộ service nghiệp vụ (dùng chung cho API và test)</summary>
    public static IServiceCollection AddSmartFarmServices(this IServiceCollection services)
    {
        // Truy cập dữ liệu: Repository + Unit of Work (một phiên CSDL cho mỗi request)
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        services.AddScoped<IAuditContext, AuditContext>();
        services.AddScoped<IAuditLogService, AuditLogService>();
        services.AddScoped<IAccessService, AccessService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IFarmService, FarmService>();
        services.AddScoped<IFarmMemberService, FarmMemberService>();
        services.AddScoped<IZoneService, ZoneService>();
        services.AddScoped<ICropService, CropService>();
        services.AddScoped<IPlantingSeasonService, PlantingSeasonService>();
        services.AddScoped<IHarvestRecordService, HarvestRecordService>();
        services.AddScoped<IFarmActivityService, FarmActivityService>();
        services.AddScoped<IIotDeviceService, IotDeviceService>();
        services.AddScoped<IActuatorService, ActuatorService>();
        services.AddScoped<IActuatorControlService, ActuatorControlService>();
        services.AddScoped<IAutomationRuleService, AutomationRuleService>();
        services.AddScoped<IIrrigationScheduleService, IrrigationScheduleService>();
        services.AddScoped<IIrrigationEngine, IrrigationEngine>();
        services.AddScoped<IAlertService, AlertService>();
        services.AddScoped<IAlertRaiser, AlertRaiser>();
        services.AddScoped<ISensorDataService, SensorDataService>();
        services.AddScoped<ISensorProcessingService, SensorProcessingService>();
        services.AddScoped<IDeviceHealthService, DeviceHealthService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<ITraceabilityService, TraceabilityService>();

        // Dự báo thời tiết (Open-Meteo)
        services.AddMemoryCache();
        services.AddHttpClient<IWeatherService, OpenMeteoWeatherService>(c => c.Timeout = TimeSpan.FromSeconds(10));

        // File tải lên (ảnh + tài liệu)
        services.AddSingleton<IFileStorage, LocalFileStorage>();
        services.AddScoped<IFileService, FileService>();

        // Thông báo
        services.AddSingleton<INotificationQueue, NotificationQueue>();
        services.AddScoped<INotificationDispatcher, NotificationDispatcher>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddHttpClient<ITelegramSender, TelegramSender>(c => c.Timeout = TimeSpan.FromSeconds(15));
        services.AddHttpClient<IPushSender, ExpoPushSender>(c => c.Timeout = TimeSpan.FromSeconds(15));
        services.AddScoped<IPushDeviceService, PushDeviceService>();
        return services;
    }
}
