namespace SmartFarm.Api.Entities;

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

/// <summary>Vai trò của thành viên khi được chia sẻ quyền quản lý chung một nông trại</summary>
public enum FarmRole
{
    Viewer = 1, // Chỉ xem vận hành (không điều khiển thiết bị, không xem/sửa thu nhập & chi phí)
    Worker = 2, // Nhân công / kỹ thuật: điều khiển thiết bị, ghi sản lượng & công việc; không nhập/sửa giá & chi phí
    Owner = 3   // Đồng chủ trại: toàn quyền quản lý nông trại, thành viên và số liệu thu nhập/chi phí
}

/// <summary>Đối tượng mà file (ảnh / tài liệu) được gắn vào</summary>
public enum FileOwnerType
{
    Farm = 1,            // Nông trại
    Zone = 2,            // Khu vực canh tác
    Crop = 3,            // Giống cây
    PlantingSeason = 4,  // Vụ mùa
    FarmActivity = 5,    // Nhật ký canh tác (hóa đơn, ảnh minh chứng)
    HarvestRecord = 6,   // Thu hoạch
    User = 7             // Người dùng (ảnh đại diện, giấy tờ)
}

/// <summary>Nhóm file: ảnh (hiển thị được) hoặc tài liệu (tải về)</summary>
public enum FileKind
{
    Image = 1,
    Document = 2
}
