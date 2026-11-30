using System.ComponentModel.DataAnnotations;

namespace DemoDotNet.DTOs;

public class LoginRequestDto
{
    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    public string Email { get; set; } = "vanan@smartagri.vn";

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    public string Password { get; set; } = "Admin@123";
}

