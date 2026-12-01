using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Quản trị người dùng</summary>
[ApiController]
[Route("api/users")]
[Produces("application/json")]
public class UsersController(IUserService users) : ControllerBase
{
    /// <summary>Danh sách người dùng (Admin)</summary>
    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PagedResult<UserResponseDto>>> GetAll([FromQuery] UserQuery query, CancellationToken ct) =>
        Ok(await users.GetPagedAsync(query, ct));

    /// <summary>Chi tiết người dùng (Admin hoặc chính mình)</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> GetById(int id, CancellationToken ct) =>
        Ok(await users.GetByIdAsync(id, ct));

    /// <summary>Tạo tài khoản với vai trò tùy chọn (Admin)</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<UserResponseDto>> Create(CreateUserDto dto, CancellationToken ct)
    {
        var user = await users.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = user.Id }, user);
    }

    /// <summary>Cập nhật thông tin (Admin hoặc chính mình; chỉ Admin đổi vai trò / khóa / đặt lại mật khẩu)</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> Update(int id, UpdateUserDto dto, CancellationToken ct) =>
        Ok(await users.UpdateAsync(id, dto, ct));

    /// <summary>Xóa người dùng (Admin)</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await users.DeleteAsync(id, ct);
        return NoContent();
    }
}
