using System.Linq.Expressions;

namespace SmartFarm.Api.Repositories;

/// <summary>
/// Repository chung cho một loại thực thể (Generic Repository pattern).
/// Service chỉ làm việc qua interface này, không phụ thuộc trực tiếp vào EF Core DbContext.
/// Thay đổi chỉ được ghi xuống CSDL khi gọi <see cref="IUnitOfWork.SaveChangesAsync"/>.
/// </summary>
public interface IRepository<T> where T : class
{
    /// <summary>Truy vấn có theo dõi thay đổi (dùng khi sẽ sửa / xóa thực thể lấy được)</summary>
    IQueryable<T> Query();

    /// <summary>Truy vấn chỉ đọc, không theo dõi thay đổi (nhanh hơn)</summary>
    IQueryable<T> QueryNoTracking();

    /// <summary>Các thực thể đang được theo dõi trong phiên làm việc hiện tại, kể cả bản ghi mới chưa lưu</summary>
    IEnumerable<T> Local { get; }

    Task<T?> GetByIdAsync(object id, CancellationToken ct = default);

    Task<bool> AnyAsync(CancellationToken ct = default);
    Task<bool> AnyAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);

    Task<int> CountAsync(CancellationToken ct = default);
    Task<int> CountAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);

    void Add(T entity);
    void AddRange(IEnumerable<T> entities);
    void Update(T entity);
    void Remove(T entity);
    void RemoveRange(IEnumerable<T> entities);

    /// <summary>Xóa hàng loạt trực tiếp trong CSDL (không cần SaveChanges), trả về số dòng đã xóa</summary>
    Task<int> DeleteWhereAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);
}
