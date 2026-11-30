using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateHarvestRecordDto
{
    [Required]
    public int PlantingSeasonId { get; set; } = 1;

    public DateTime HarvestDate { get; set; } = DateTime.UtcNow;

    [Range(0.01, 1000000)]
    public decimal QuantityKg { get; set; } = 280.50m;

    [Required]
    public string QualityGrade { get; set; } = "Loại 1 (Xuất khẩu)";

    public decimal? UnitPrice { get; set; } = 85000.0m;

    public string? HarvestedBy { get; set; } = "Tổ thu hoạch 2";

    public string? Notes { get; set; } = "Quả đều, màu đỏ tươi, đạt tiêu chuẩn VietGAP";
}
