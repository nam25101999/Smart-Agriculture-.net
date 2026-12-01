using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

public interface IAuditLogService
{
    Task<PagedResult<AuditLog>> GetPagedAsync(AuditLogQuery query, CancellationToken ct = default, int maxPageSize = 500);
}

public class AuditLogService(AppDbContext db) : IAuditLogService
{
    public async Task<PagedResult<AuditLog>> GetPagedAsync(AuditLogQuery q, CancellationToken ct = default, int maxPageSize = 500)
    {
        var query = db.AuditLogs.AsNoTracking();
        if (q.UserId.HasValue) query = query.Where(a => a.UserId == q.UserId);
        if (q.SystemOnly == true) query = query.Where(a => a.UserId == null);
        if (q.SystemOnly == false) query = query.Where(a => a.UserId != null);
        if (!string.IsNullOrWhiteSpace(q.EntityType)) query = query.Where(a => a.EntityType == q.EntityType);
        if (!string.IsNullOrWhiteSpace(q.EntityId)) query = query.Where(a => a.EntityId == q.EntityId);
        if (!string.IsNullOrWhiteSpace(q.Action)) query = query.Where(a => a.Action == q.Action);
        if (q.From.HasValue) query = query.Where(a => a.CreatedAt >= q.From);
        if (q.To.HasValue) query = query.Where(a => a.CreatedAt <= q.To);
        return await query.OrderByDescending(a => a.Id).ToPagedAsync(q, ct, maxPageSize);
    }
}
