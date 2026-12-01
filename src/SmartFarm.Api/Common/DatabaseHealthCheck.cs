using SmartFarm.Api.Data;
using Microsoft.Extensions.Diagnostics.HealthChecks;

using SmartFarm.Api.Repositories;

namespace SmartFarm.Api.Common;

public class DatabaseHealthCheck(IUnitOfWork uow) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken ct = default)
    {
        try
        {
            return await uow.CanConnectAsync(ct)
                ? HealthCheckResult.Healthy("Database reachable")
                : HealthCheckResult.Unhealthy("Cannot connect to database");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Database check failed", ex);
        }
    }
}
