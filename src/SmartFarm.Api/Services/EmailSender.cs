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

public interface IEmailSender
{
    bool IsEnabled { get; }
    Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken ct = default);
}

public class SmtpEmailSender(IOptions<SmtpOptions> options) : IEmailSender
{
    private readonly SmtpOptions _o = options.Value;
    public bool IsEnabled => _o.Enabled;

    public async Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (!IsEnabled) throw new InvalidOperationException("SMTP chưa được cấu hình");

        using var client = new SmtpClient(_o.Host, _o.Port) { EnableSsl = _o.EnableSsl };
        if (!string.IsNullOrEmpty(_o.UserName))
            client.Credentials = new NetworkCredential(_o.UserName, _o.Password);

        using var message = new MailMessage
        {
            From = new MailAddress(_o.From, _o.FromName, Encoding.UTF8),
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = htmlBody,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = true
        };
        message.To.Add(new MailAddress(toEmail, toName, Encoding.UTF8));
        await client.SendMailAsync(message, ct);
    }
}
