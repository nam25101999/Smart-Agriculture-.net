namespace SmartFarm.Api.Common;

/// <summary>Lỗi nghiệp vụ có mã HTTP tương ứng, được middleware chuyển thành ProblemDetails</summary>
public abstract class AppException(string message, int statusCode) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public class NotFoundException(string message) : AppException(message, StatusCodes.Status404NotFound);

public class BadRequestException(string message) : AppException(message, StatusCodes.Status400BadRequest);

public class ConflictException(string message) : AppException(message, StatusCodes.Status409Conflict);

public class ForbiddenException(string message = "Bạn không có quyền truy cập tài nguyên này")
    : AppException(message, StatusCodes.Status403Forbidden);

/// <summary>Dịch vụ bên ngoài (thời tiết...) tạm thời không phản hồi</summary>
public class ExternalServiceException(string message) : AppException(message, StatusCodes.Status503ServiceUnavailable);

public class UnauthorizedException(string message) : AppException(message, StatusCodes.Status401Unauthorized);
