using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateFarmDto
{
    [Required(ErrorMessage = "Tên nông trại không được để trống")]
    public string Name { get; set; } = "Nông trại Dâu tây Đà Lạt";

    [Required(ErrorMessage = "Địa chỉ nông trại không được để trống")]
    public string Location { get; set; } = "Phường 7, TP. Đà Lạt, Lâm Đồng";

    [Range(0.01, 100000000, ErrorMessage = "Diện tích phải lớn hơn 0")]
    public decimal AreaM2 { get; set; } = 15000.50m;

    public int? UserId { get; set; } = 1;
}

