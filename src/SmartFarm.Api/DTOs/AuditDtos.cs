using SmartFarm.Api.Common;

namespace SmartFarm.Api.DTOs;

public class AuditLogQuery : PagedQuery
{
    public int? UserId { get; set; }

    /// <summary>Tên bảng / loại dữ liệu, ví dụ: Actuator, Farm, Crop, IrrigationSchedule</summary>
    public string? EntityType { get; set; }

    public string? EntityId { get; set; }

    /// <summary>Create / Update / Delete</summary>
    public string? Action { get; set; }

    /// <summary>Chỉ lấy thao tác của hệ thống (true) hoặc của người dùng (false)</summary>
    public bool? SystemOnly { get; set; }

    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}
