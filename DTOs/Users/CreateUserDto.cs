using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class CreateUserDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    public string FullName { get; set; } = "Nguyễn Văn An";

    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    public string Email { get; set; } = "vanan@smartagri.vn";

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    public string Password { get; set; } = "Admin@123";

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    public string? PhoneNumber { get; set; } = "0987654321";

    public string Role { get; set; } = "Manager";
}

