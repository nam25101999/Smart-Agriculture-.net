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
    GrowLight = 5        // Đèn quang hợp LED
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
