using System.Net;
using System.Net.Mail;
using System.Text;
using System.Threading.Channels;
using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

/// <summary>Hàng đợi cảnh báo cần gửi thông báo. Gửi ngoài luồng request để không làm chậm thiết bị IoT.</summary>
public interface INotificationQueue
{
    void Enqueue(int alertId);
    ChannelReader<int> Reader { get; }
}

public class NotificationQueue : INotificationQueue
{
    private readonly Channel<int> _channel = Channel.CreateBounded<int>(
        new BoundedChannelOptions(5000) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true });

    public void Enqueue(int alertId) => _channel.Writer.TryWrite(alertId);
    public ChannelReader<int> Reader => _channel.Reader;
}
