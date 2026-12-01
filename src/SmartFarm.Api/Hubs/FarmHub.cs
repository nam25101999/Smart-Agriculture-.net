using System.Security.Claims;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Hubs;

/// <summary>
/// Kênh realtime (SignalR) tại /hubs/farm. Client kết nối kèm access_token.
/// Sự kiện: sensorData, alertCreated, actuatorChanged, deviceStatusChanged, irrigationStarted.
/// </summary>
[Authorize]
public class FarmHub(AppDbContext db) : Hub
{
    public const string AllFarmsGroup = "farms:all";
    public static string FarmGroup(int farmId) => $"farm:{farmId}";

    public override async Task OnConnectedAsync()
    {
        var role = Context.User?.FindFirstValue(ClaimTypes.Role);
        if (role is Roles.Admin or Roles.Manager)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, AllFarmsGroup);
        }
        else if (int.TryParse(Context.User?.FindFirstValue(ClaimTypes.NameIdentifier), out var uid))
        {
            var farmIds = await db.Farms.Where(f => f.UserId == uid).Select(f => f.Id).ToListAsync();
            foreach (var id in farmIds)
                await Groups.AddToGroupAsync(Context.ConnectionId, FarmGroup(id));
        }
        await base.OnConnectedAsync();
    }

    /// <summary>Đăng ký nhận sự kiện của 1 nông trại (vd. nông trại vừa tạo sau khi đã kết nối)</summary>
    public async Task<bool> JoinFarm(int farmId)
    {
        var role = Context.User?.FindFirstValue(ClaimTypes.Role);
        var allowed = role is Roles.Admin or Roles.Manager ||
                      (int.TryParse(Context.User?.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) &&
                       await db.Farms.AnyAsync(f => f.Id == farmId && f.UserId == uid));
        if (allowed) await Groups.AddToGroupAsync(Context.ConnectionId, FarmGroup(farmId));
        return allowed;
    }
}
