using SmartFarm.Api.DTOs;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Phân quyền nhiều thành viên cùng tham gia quản lý / vận hành một nông trại</summary>
[ApiController]
[Route("api/farms/{farmId:int}/members")]
[Produces("application/json")]
public class FarmMembersController(IFarmMemberService members) : ControllerBase
{
    /// <summary>Danh sách thành viên (bao gồm chủ sở hữu gốc và các thành viên được chia sẻ) của nông trại</summary>
    [HttpGet]
    public async Task<ActionResult<List<FarmMemberDto>>> GetAll(int farmId, CancellationToken ct) =>
        Ok(await members.GetMembersAsync(farmId, ct));

    /// <summary>Mời thêm thành viên (theo Email hoặc UserId) với vai trò Owner / Worker / Viewer</summary>
    [HttpPost]
    public async Task<ActionResult<FarmMemberDto>> Add(int farmId, AddFarmMemberDto dto, CancellationToken ct) =>
        Ok(await members.AddMemberAsync(farmId, dto, ct));

    /// <summary>Thay đổi vai trò thành viên trong nông trại (Owner / Worker / Viewer)</summary>
    [HttpPut("{userId:int}")]
    public async Task<ActionResult<FarmMemberDto>> UpdateRole(int farmId, int userId, UpdateFarmMemberDto dto, CancellationToken ct) =>
        Ok(await members.UpdateRoleAsync(farmId, userId, dto, ct));

    /// <summary>Gỡ thành viên khỏi nông trại (hoặc thành viên tự rời)</summary>
    [HttpDelete("{userId:int}")]
    public async Task<IActionResult> Remove(int farmId, int userId, CancellationToken ct)
    {
        await members.RemoveAsync(farmId, userId, ct);
        return NoContent();
    }
}
