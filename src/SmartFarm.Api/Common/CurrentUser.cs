using System.Security.Claims;
using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Common;

public interface ICurrentUser
{
    bool IsAuthenticated { get; }
    int? UserId { get; }
    string? Name { get; }
    string? Role { get; }
    bool IsAdmin { get; }

    /// <summary>Admin và Manager được xem / quản lý toàn bộ nông trại</summary>
    bool CanAccessAllFarms { get; }

    int RequireUserId();
}

public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public int? UserId =>
        int.TryParse(Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public string? Name => Principal?.FindFirstValue(ClaimTypes.Name);

    public string? Role => Principal?.FindFirstValue(ClaimTypes.Role);

    public bool IsAdmin => Role == Roles.Admin;

    public bool CanAccessAllFarms => Role is Roles.Admin or Roles.Manager;

    public int RequireUserId() => UserId ?? throw new UnauthorizedException("Phiên đăng nhập không hợp lệ");
}

/// <summary>Người dùng hệ thống (dùng cho background job, không có giới hạn phạm vi)</summary>
public class SystemUser : ICurrentUser
{
    public bool IsAuthenticated => true;
    public int? UserId => null;
    public string? Name => "Hệ thống";
    public string? Role => Roles.Admin;
    public bool IsAdmin => true;
    public bool CanAccessAllFarms => true;
    public int RequireUserId() => throw new InvalidOperationException("System user has no id");
}
