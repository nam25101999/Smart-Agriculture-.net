namespace SmartFarm.Api.Common;

/// <summary>Người thực hiện thao tác hiện tại, dùng khi ghi nhật ký thao tác</summary>
public interface IAuditContext
{
    int? UserId { get; }
    string? UserName { get; }
    string? IpAddress { get; }
}

public class AuditContext(ICurrentUser currentUser, IHttpContextAccessor? http = null) : IAuditContext
{
    public int? UserId => currentUser.UserId;
    public string? UserName => currentUser.UserId.HasValue ? currentUser.Name : "Hệ thống";
    public string? IpAddress => http?.HttpContext?.Connection.RemoteIpAddress?.ToString();
}
