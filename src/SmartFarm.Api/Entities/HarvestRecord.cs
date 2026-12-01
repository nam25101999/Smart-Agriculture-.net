using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class HarvestRecord
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int PlantingSeasonId { get; set; }

    public DateTime HarvestDate { get; set; }

    // Khối lượng thu hoạch (kg): decimal(18, 2)
    [Column(TypeName = "decimal(18, 2)")]
    public decimal QuantityKg { get; set; }

    [Required]
    [MaxLength(50)]
    public string QualityGrade { get; set; } = "Grade A"; // Loại 1, Loại 2, Xuất khẩu,...

    // Đơn giá / kg
    [Column(TypeName = "decimal(18, 2)")]
    public decimal? UnitPrice { get; set; }

    [MaxLength(100)]
    public string? HarvestedBy { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    /// <summary>Mã truy xuất nguồn gốc công khai (in trên tem QR), ngẫu nhiên và không đoán được</summary>
    [MaxLength(20)]
    public string? TraceCode { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    [JsonIgnore]
    public PlantingSeason? PlantingSeason { get; set; }
}
