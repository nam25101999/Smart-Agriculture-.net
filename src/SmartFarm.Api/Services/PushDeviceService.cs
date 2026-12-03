using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

/// <summary>Đăng ký / huỷ điện thoại nhận thông báo đẩy của người dùng hiện tại</summary>
public interface IPushDeviceService
{
    Task RegisterAsync(PushTokenDto dto, CancellationToken ct = default);
    Task UnregisterAsync(string token, CancellationToken ct = default);
}

public class PushDeviceService(IUnitOfWork uow, ICurrentUser currentUser) : IPushDeviceService
{
    /// <summary>Giới hạn số máy mỗi tài khoản, máy lâu không dùng bị thay ra trước</summary>
    public const int MaxDevicesPerUser = 10;

    public async Task RegisterAsync(PushTokenDto dto, CancellationToken ct = default)
    {
        var userId = currentUser.RequireUserId();
        var token = dto.Token.Trim();
        if (!ExpoPushSender.IsExpoToken(token))
            throw new BadRequestException("Mã thông báo đẩy không hợp lệ");

        var now = DateTime.UtcNow;
        // Một điện thoại chỉ thuộc một tài khoản: đăng nhập tài khoản khác trên cùng máy thì chuyển mã sang tài khoản đó
        var device = await uow.PushDevices.Query().FirstOrDefaultAsync(d => d.Token == token, ct);
        if (device == null)
        {
            device = new PushDevice { Token = token, UserId = userId, CreatedAt = now };
            uow.PushDevices.Add(device);

            var old = await uow.PushDevices.Query().Where(d => d.UserId == userId)
                .OrderByDescending(d => d.LastSeenAt).Skip(MaxDevicesPerUser - 1).ToListAsync(ct);
            uow.PushDevices.RemoveRange(old);
        }
        device.UserId = userId;
        device.Platform = dto.Platform;
        device.DeviceName = dto.DeviceName;
        device.LastSeenAt = now;
        await uow.SaveChangesAsync(ct);
    }

    public async Task UnregisterAsync(string token, CancellationToken ct = default)
    {
        var userId = currentUser.RequireUserId();
        token = token.Trim();
        var devices = await uow.PushDevices.Query().Where(d => d.Token == token && d.UserId == userId).ToListAsync(ct);
        if (devices.Count == 0) return;
        uow.PushDevices.RemoveRange(devices);
        await uow.SaveChangesAsync(ct);
    }
}
