using System.ComponentModel.DataAnnotations;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.DTOs;

public class CreateFarmDto
{
    [Required(ErrorMessage = "Tên nông trại không được để trống")]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Địa chỉ nông trại không được để trống")]
    [MaxLength(255)]
    public string Location { get; set; } = string.Empty;

    [Range(0.01, 100000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; }

    /// <summary>Chủ sở hữu. Farmer tạo thì luôn là chính mình; Admin/Manager có thể chỉ định.</summary>
    public int? UserId { get; set; }

    /// <summary>Vĩ độ, ví dụ Đà Lạt: 11.9404 (cần để lấy dự báo thời tiết)</summary>
    [Range(-90.0, 90.0)]
    public decimal? Latitude { get; set; }

    /// <summary>Kinh độ, ví dụ Đà Lạt: 108.4583</summary>
    [Range(-180.0, 180.0)]
    public decimal? Longitude { get; set; }
}

public class UpdateFarmDto : CreateFarmDto;

public class FarmQuery : PagedQuery
{
    public string? Search { get; set; }
    public int? UserId { get; set; }
}

public class CreateZoneDto
{
    [Required]
    public int FarmId { get; set; }

    [Required(ErrorMessage = "Tên khu vực không được để trống")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ZoneType ZoneType { get; set; } = ZoneType.Greenhouse;

    [Range(0.01, 10000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; }

    [MaxLength(100)]
    public string? SoilType { get; set; }
}

public class UpdateZoneDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public ZoneType ZoneType { get; set; } = ZoneType.Greenhouse;

    [Range(0.01, 10000000)]
    public decimal AreaM2 { get; set; }

    [MaxLength(100)]
    public string? SoilType { get; set; }

    public bool IsActive { get; set; } = true;
}

public class ZoneQuery : PagedQuery
{
    public int? FarmId { get; set; }
    public ZoneType? ZoneType { get; set; }
    public bool? IsActive { get; set; }
}

public class FarmSummaryDto
{
    public int FarmId { get; set; }
    public string FarmName { get; set; } = string.Empty;
    public decimal AreaM2 { get; set; }
    public int ZoneCount { get; set; }
    public int DeviceCount { get; set; }
    public int OnlineDeviceCount { get; set; }
    public int ActiveSeasonCount { get; set; }
    public int UnresolvedAlertCount { get; set; }
    public decimal TotalHarvestKg { get; set; }
    public decimal TotalRevenue { get; set; }
    public bool CanViewFinance { get; set; } = true;
    public List<ZoneConditionsDto> Zones { get; set; } = [];
}

/// <summary>Thông tin thành viên được chia sẻ quyền quản lý / vận hành nông trại</summary>
public class FarmMemberDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string SystemRole { get; set; } = string.Empty;
    public FarmRole Role { get; set; }
    public bool IsPrimaryOwner { get; set; }
    public DateTime AddedAt { get; set; }
}

/// <summary>Thêm thành viên vào nông trại (theo Email hoặc UserId)</summary>
public class AddFarmMemberDto : IValidatableObject
{
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    [MaxLength(150)]
    public string? Email { get; set; }

    public int? UserId { get; set; }

    public FarmRole Role { get; set; } = FarmRole.Worker;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Email) && !UserId.HasValue)
            yield return new ValidationResult("Vui lòng nhập email hoặc chọn người dùng", [nameof(Email)]);
    }
}

/// <summary>Cập nhật vai trò thành viên trong nông trại</summary>
public class UpdateFarmMemberDto
{
    public FarmRole Role { get; set; }
}

/// <summary>Điều kiện môi trường hiện tại của khu vực so với ngưỡng tối ưu của cây trồng</summary>
public class ZoneConditionsDto
{
    public int ZoneId { get; set; }
    public string ZoneName { get; set; } = string.Empty;
    public string? CurrentCrop { get; set; }
    public string? ActiveSeasonCode { get; set; }
    public SensorData? LatestReading { get; set; }
    public List<MetricStatusDto> Metrics { get; set; } = [];
    public int ActiveActuators { get; set; }
    public int UnresolvedAlerts { get; set; }
}

public class MetricStatusDto
{
    public string Metric { get; set; } = string.Empty;
    public decimal? Value { get; set; }
    public decimal? OptimalMin { get; set; }
    public decimal? OptimalMax { get; set; }

    /// <summary>Optimal | Low | High | Unknown</summary>
    public string Status { get; set; } = "Unknown";
}
