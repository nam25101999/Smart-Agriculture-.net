using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace SmartFarm.Api.Entities;

/// <summary>Thành viên được phân quyền tham gia quản lý / vận hành chung một nông trại</summary>
public class FarmMember
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int FarmId { get; set; }

    [Required]
    public int UserId { get; set; }

    public FarmRole Role { get; set; } = FarmRole.Worker;

    public DateTime AddedAt { get; set; } = DateTime.UtcNow;

    public int? AddedByUserId { get; set; }

    [JsonIgnore]
    public Farm? Farm { get; set; }

    [JsonIgnore]
    public User? User { get; set; }
}
