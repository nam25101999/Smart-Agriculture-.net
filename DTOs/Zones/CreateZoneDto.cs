using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class CreateZoneDto
{
    [Required]
    public int FarmId { get; set; } = 1;

    [Required(ErrorMessage = "Tên khu vực không được để trống")]
    public string Name { get; set; } = "Nhà màng A1";

    public ZoneType ZoneType { get; set; } = ZoneType.Greenhouse;

    [Range(0.01, 10000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; } = 2500.0m;

    public string? SoilType { get; set; } = "Giá thể xơ dừa";
}
