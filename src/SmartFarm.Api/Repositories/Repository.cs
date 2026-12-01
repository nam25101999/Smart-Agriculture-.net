using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using SmartFarm.Api.Data;

namespace SmartFarm.Api.Repositories;

/// <summary>Cài đặt <see cref="IRepository{T}"/> bằng EF Core</summary>
public class Repository<T>(AppDbContext context) : IRepository<T> where T : class
{
    protected AppDbContext Context { get; } = context;
    protected DbSet<T> Set { get; } = context.Set<T>();

    public IQueryable<T> Query() => Set;

    public IQueryable<T> QueryNoTracking() => Set.AsNoTracking();

    public IEnumerable<T> Local => Set.Local;

    public async Task<T?> GetByIdAsync(object id, CancellationToken ct = default) =>
        await Set.FindAsync([id], ct);

    public Task<bool> AnyAsync(CancellationToken ct = default) => Set.AnyAsync(ct);

    public Task<bool> AnyAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default) =>
        Set.AnyAsync(predicate, ct);

    public Task<int> CountAsync(CancellationToken ct = default) => Set.CountAsync(ct);

    public Task<int> CountAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default) =>
        Set.CountAsync(predicate, ct);

    public void Add(T entity) => Set.Add(entity);

    public void AddRange(IEnumerable<T> entities) => Set.AddRange(entities);

    public void Update(T entity) => Set.Update(entity);

    public void Remove(T entity) => Set.Remove(entity);

    public void RemoveRange(IEnumerable<T> entities) => Set.RemoveRange(entities);

    public Task<int> DeleteWhereAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default) =>
        Set.Where(predicate).ExecuteDeleteAsync(ct);
}
