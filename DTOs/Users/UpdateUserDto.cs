using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class UpdateUserDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    public string FullName { get; set; } = "Nguyễn Văn An";

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    public string? PhoneNumber { get; set; } = "0912345678";

    public string Role { get; set; } = "Manager";

    public string? NewPassword { get; set; }
}

