using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

public class Farm
{
    [Key]
    public int Id { get; set; }

    [Required(ErrorMessage = "Tên nông trại không được để trống")]
    [MaxLength(150, ErrorMessage = "Tên nông trại không quá 150 ký tự")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Địa chỉ nông trại không được để trống")]
    [MaxLength(255)]
    public string Location { get; set; } = string.Empty;

    // Diện tích m2: kiểu decimal chính xác (ví dụ: 1500.50 m2)
    [Column(TypeName = "decimal(18, 2)")]
    [Range(0.01, 100000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; }

    /// <summary>Vĩ độ (WGS84) – dùng để lấy dự báo thời tiết</summary>
    [Column(TypeName = "decimal(9, 6)")]
    public decimal? Latitude { get; set; }

    /// <summary>Kinh độ (WGS84)</summary>
    [Column(TypeName = "decimal(9, 6)")]
    public decimal? Longitude { get; set; }

    // Khóa ngoại liên kết tới User sở hữu
    public int? UserId { get; set; }

    [JsonIgnore]
    public User? User { get; set; }

    // Danh sách các khu vực canh tác trong nông trại
    [JsonIgnore]
    public ICollection<Zone> Zones { get; set; } = new List<Zone>();

    [JsonIgnore]
    public ICollection<FarmMember> Members { get; set; } = new List<FarmMember>();

    /// <summary>Vai trò của người dùng hiện tại đối với nông trại này (không lưu CSDL)</summary>
    [NotMapped]
    public FarmRole? MyRole { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
