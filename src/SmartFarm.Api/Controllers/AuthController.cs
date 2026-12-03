using SmartFarm.Api.DTOs;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace SmartFarm.Api.Controllers;

/// <summary>Đăng ký, đăng nhập, làm mới token, hồ sơ cá nhân</summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public class AuthController(IAuthService auth) : ControllerBase
{
    /// <summary>Đăng ký tài khoản mới (vai trò mặc định Farmer)</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(UserResponseDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<UserResponseDto>> Register(RegisterRequestDto dto, CancellationToken ct)
    {
        var user = await auth.RegisterAsync(dto, ct);
        return Created($"/api/users/{user.Id}", user);
    }

    /// <summary>Đăng nhập, nhận JWT access token + refresh token</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LoginResponseDto>> Login(LoginRequestDto dto, CancellationToken ct) =>
        Ok(await auth.LoginAsync(dto, ct));

    /// <summary>Đăng nhập bằng Google ID token đã được Google ký.</summary>
    [HttpPost("google")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<LoginResponseDto>> GoogleLogin(GoogleLoginRequestDto dto, CancellationToken ct) =>
        Ok(await auth.LoginWithGoogleAsync(dto.IdToken, ct));

    /// <summary>Đổi refresh token lấy cặp token mới (refresh token cũ bị thu hồi)</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<LoginResponseDto>> Refresh(RefreshTokenRequestDto dto, CancellationToken ct) =>
        Ok(await auth.RefreshAsync(dto.RefreshToken, ct));

    /// <summary>Đăng xuất: thu hồi refresh token</summary>
    [HttpPost("logout")]
    public async Task<IActionResult> Logout(RefreshTokenRequestDto dto, CancellationToken ct)
    {
        await auth.LogoutAsync(dto.RefreshToken, ct);
        return NoContent();
    }

    /// <summary>Thông tin tài khoản đang đăng nhập</summary>
    [HttpGet("me")]
    public async Task<ActionResult<UserResponseDto>> Me(CancellationToken ct) => Ok(await auth.GetProfileAsync(ct));

    /// <summary>Quên mật khẩu: gửi OTP 6 chữ số (luôn trả 202 để không lộ email tồn tại)</summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordDto dto, CancellationToken ct)
    {
        await auth.ForgotPasswordAsync(dto.Email, ct);
        return Accepted(new { message = "Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi." });
    }

    /// <summary>Đặt lại mật khẩu bằng mã nhận qua email</summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword(ResetPasswordDto dto, CancellationToken ct)
    {
        await auth.ResetPasswordAsync(dto, ct);
        return NoContent();
    }

    /// <summary>Cài đặt nhận thông báo cảnh báo (email / Telegram / mức độ tối thiểu)</summary>
    [HttpPut("me/notifications")]
    public async Task<ActionResult<UserResponseDto>> UpdateNotifications(NotificationSettingsDto dto, CancellationToken ct) =>
        Ok(await auth.UpdateNotificationSettingsAsync(dto, ct));

    /// <summary>Gửi thông báo thử tới chính mình để kiểm tra cấu hình email / Telegram</summary>
    [HttpPost("me/notifications/test")]
    public async Task<ActionResult<List<string>>> TestNotifications(
        [FromServices] INotificationDispatcher dispatcher,
        [FromServices] SmartFarm.Api.Common.ICurrentUser currentUser,
        CancellationToken ct) =>
        Ok(await dispatcher.SendTestAsync(currentUser.RequireUserId(), ct));

    /// <summary>Đăng ký điện thoại nhận thông báo đẩy (gọi lại mỗi lần mở app là được)</summary>
    [HttpPost("me/push-tokens")]
    public async Task<IActionResult> RegisterPushToken(PushTokenDto dto,
        [FromServices] IPushDeviceService pushDevices, CancellationToken ct)
    {
        await pushDevices.RegisterAsync(dto, ct);
        return NoContent();
    }

    /// <summary>Huỷ nhận thông báo đẩy trên điện thoại này (gọi trước khi đăng xuất)</summary>
    [HttpPost("me/push-tokens/remove")]
    public async Task<IActionResult> RemovePushToken(PushTokenDto dto,
        [FromServices] IPushDeviceService pushDevices, CancellationToken ct)
    {
        await pushDevices.UnregisterAsync(dto.Token, ct);
        return NoContent();
    }

    /// <summary>Đổi mật khẩu (đăng xuất mọi phiên khác)</summary>
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordDto dto, CancellationToken ct)
    {
        await auth.ChangePasswordAsync(dto, ct);
        return NoContent();
    }
}
