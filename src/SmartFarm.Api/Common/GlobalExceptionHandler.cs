using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Common;

/// <summary>Chuyển mọi exception thành phản hồi ProblemDetails (RFC 7807) thống nhất</summary>
public class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, IHostEnvironment env) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title, detail) = exception switch
        {
            AppException app => (app.StatusCode, TitleFor(app.StatusCode), app.Message),
            DbUpdateException => (StatusCodes.Status409Conflict, "Xung đột dữ liệu",
                "Không thể lưu dữ liệu do vi phạm ràng buộc (trùng mã hoặc đang được tham chiếu)."),
            OperationCanceledException => (499, "Yêu cầu đã bị hủy", "Client đã hủy yêu cầu."),
            _ => (StatusCodes.Status500InternalServerError, "Lỗi hệ thống", "Đã xảy ra lỗi không mong muốn.")
        };

        if (status >= 500)
            logger.LogError(exception, "Unhandled exception on {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        else
            logger.LogWarning("Request failed {Status}: {Message}", status, exception.Message);

        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problem.Extensions["traceId"] = httpContext.TraceIdentifier;
        if (env.IsDevelopment() && status >= 500)
            problem.Extensions["exception"] = exception.ToString();

        httpContext.Response.StatusCode = status;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }

    private static string TitleFor(int status) => status switch
    {
        400 => "Dữ liệu không hợp lệ",
        401 => "Chưa xác thực",
        403 => "Không có quyền",
        404 => "Không tìm thấy",
        409 => "Xung đột dữ liệu",
        503 => "Dịch vụ tạm thời không khả dụng",
        _ => "Lỗi"
    };
}
