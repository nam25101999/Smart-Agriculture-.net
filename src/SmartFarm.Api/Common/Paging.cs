using System.ComponentModel.DataAnnotations;
using System.Text;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Common;

/// <summary>Tham số phân trang kiểu trang số (?page=1&amp;pageSize=20)</summary>
public class PagedQuery
{
    /// <summary>Giới hạn số trang để tránh tràn số khi tính vị trí bỏ qua</summary>
    public const int MaxPage = 100_000;

    [Range(1, MaxPage, ErrorMessage = "page phải từ 1 đến 100000")]
    public int Page { get; set; } = 1;

    [Range(1, 500, ErrorMessage = "pageSize phải từ 1 đến 500")]
    public int PageSize { get; set; } = 20;
}

public class PagedResult<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];
    public int Page { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
    public bool HasPreviousPage => Page > 1;
    public bool HasNextPage => Page < TotalPages;
}

/// <summary>Kết quả phân trang theo con trỏ: gửi lại <see cref="NextCursor"/> để lấy trang tiếp theo</summary>
public class CursorPage<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];

    /// <summary>Null khi đã hết dữ liệu</summary>
    public string? NextCursor { get; init; }

    public bool HasMore => NextCursor != null;
}

public static class PagingExtensions
{
    /// <summary>
    /// Phân trang offset. Truy vấn PHẢI được sắp xếp theo một khóa duy nhất (thêm ThenBy(x =&gt; x.Id)),
    /// nếu không các dòng trùng khóa sắp xếp có thể bị lặp / sót giữa các trang.
    /// </summary>
    public static async Task<PagedResult<T>> ToPagedAsync<T>(this IQueryable<T> query, PagedQuery paging,
        CancellationToken ct = default, int maxPageSize = 500)
    {
        var page = Math.Clamp(paging.Page, 1, PagedQuery.MaxPage);
        var size = Math.Clamp(paging.PageSize, 1, maxPageSize);
        var total = await query.CountAsync(ct);
        var skip = (long)(page - 1) * size;
        var items = skip >= total
            ? []
            : await query.Skip((int)skip).Take(size).ToListAsync(ct);
        return new PagedResult<T> { Items = items, Page = page, PageSize = size, TotalCount = total };
    }
}

/// <summary>Con trỏ (thời điểm, Id) mã hóa base64url – client chỉ cần gửi lại nguyên văn</summary>
public static class Cursor
{
    public static string Encode(DateTime time, long id) =>
        Convert.ToBase64String(Encoding.ASCII.GetBytes($"{time.Ticks}:{id}"))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static (DateTime Time, long Id) Decode(string cursor)
    {
        try
        {
            var b64 = cursor.Replace('-', '+').Replace('_', '/');
            b64 = b64.PadRight(b64.Length + (4 - b64.Length % 4) % 4, '=');
            var parts = Encoding.ASCII.GetString(Convert.FromBase64String(b64)).Split(':');
            return (new DateTime(long.Parse(parts[0]), DateTimeKind.Utc), long.Parse(parts[1]));
        }
        catch (Exception ex) when (ex is FormatException or IndexOutOfRangeException or ArgumentOutOfRangeException or OverflowException)
        {
            throw new BadRequestException("cursor không hợp lệ");
        }
    }
}
