using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateCropDto
{
    [Required(ErrorMessage = "Tên giống cây không được để trống")]
    public string Name { get; set; } = "Dâu tây New Zealand";

    public string? Category { get; set; } = "Cây ăn quả ôn đới";

    [Range(-20.0, 60.0, ErrorMessage = "Nhiệt độ tối thiểu từ -20°C đến 60°C")]
    public decimal OptimalTempMin { get; set; } = 15.0m;

    [Range(-20.0, 60.0, ErrorMessage = "Nhiệt độ tối đa từ -20°C đến 60°C")]
    public decimal OptimalTempMax { get; set; } = 26.5m;

    [Range(0.0, 100.0, ErrorMessage = "Độ ẩm phải từ 0% đến 100%")]
    public decimal OptimalHumidityMin { get; set; } = 60.0m;

    [Range(0.0, 100.0, ErrorMessage = "Độ ẩm phải từ 0% đến 100%")]
    public decimal OptimalHumidityMax { get; set; } = 75.0m;
}

