namespace DemoDotNet.Entities;

public enum ZoneType
{
    OpenField = 1,       // Đất ngoài trời
    Greenhouse = 2,      // Nhà kính / Nhà màng
    Hydroponic = 3,      // Thủy canh
    VerticalFarm = 4     // Nông nghiệp thẳng đứng
}

public enum DeviceType
{
    SensorStation = 1,      // Trạm đo cảm biến
    ActuatorController = 2, // Bộ điều khiển thiết bị chấp hành
    Gateway = 3             // Bộ chuyển tiếp dữ liệu
}

public enum DeviceStatus
{
    Offline = 0,
    Online = 1,
    Maintenance = 2,
    Error = 3
}

public enum ActuatorType
{
    WaterPump = 1,       // Máy bơm nước
    DripValve = 2,       // Van tưới nhỏ giọt
    VentilationFan = 3,  // Quạt thông gió
    ShadeCurtain = 4,    // Rèm che nắng
    GrowLight = 5,       // Đèn quang hợp LED
    Heater = 6,          // Máy sưởi
    Mister = 7           // Phun sương
}

public enum SeasonStatus
{
    Planned = 1,         // Lên kế hoạch
    Growing = 2,         // Đang sinh trưởng
    Harvesting = 3,      // Đang thu hoạch
    Completed = 4,       // Đã hoàn thành
    Failed = 5           // Thất bát / Hủy
}

public enum AlertSeverity
{
    Info = 1,            // Thông tin
    Warning = 2,         // Cảnh báo
    Critical = 3         // Khẩn cấp
}

public enum AlertType
{
    Manual = 0,
    HighTemperature = 1,
    LowTemperature = 2,
    HighHumidity = 3,
    LowHumidity = 4,
    HighSoilMoisture = 5,
    LowSoilMoisture = 6,
    SoilPhOutOfRange = 7,
    DeviceOffline = 8,
    AutomationTriggered = 9,
    IrrigationEvent = 10
}

/// <summary>Chỉ số cảm biến dùng cho luật tự động hóa</summary>
public enum SensorMetric
{
    Temperature = 1,
    Humidity = 2,
    SoilMoisture = 3,
    SoilPh = 4,
    LightLux = 5,
    Co2Ppm = 6
}

public enum ComparisonOperator
{
    GreaterThan = 1,
    GreaterThanOrEqual = 2,
    LessThan = 3,
    LessThanOrEqual = 4
}

/// <summary>Nguồn gốc lệnh điều khiển thiết bị chấp hành</summary>
public enum CommandSource
{
    Manual = 1,
    Schedule = 2,
    Automation = 3,
    AutoOff = 4,
    Device = 5
}

public enum ActivityType
{
    Fertilizing = 1,     // Bón phân
    PestControl = 2,     // Phun thuốc BVTV
    Pruning = 3,         // Tỉa cành
    Weeding = 4,         // Làm cỏ
    Seeding = 5,         // Gieo hạt / trồng cây con
    SoilPreparation = 6, // Làm đất
    Inspection = 7,      // Kiểm tra đồng ruộng
    Other = 99
}

public static class Roles
{
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Farmer = "Farmer";
    public const string AdminOrManager = Admin + "," + Manager;

    public static readonly string[] All = [Admin, Manager, Farmer];
}

/// <summary>Đối tượng mà ảnh được gắn vào</summary>
public enum ImageOwnerType
{
    Farm = 1,            // Ảnh nông trại
    Zone = 2,            // Ảnh khu vực canh tác
    Crop = 3,            // Ảnh minh họa giống cây
    PlantingSeason = 4,  // Ảnh theo dõi vụ mùa
    FarmActivity = 5,    // Ảnh minh chứng nhật ký canh tác
    HarvestRecord = 6,   // Ảnh thu hoạch
    User = 7             // Ảnh đại diện người dùng
}
