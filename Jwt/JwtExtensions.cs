using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace DemoDotNet.Jwt;

/// <summary>
/// Các phương thức mở rộng để đăng ký dịch vụ JWT vào DI Container
/// </summary>
public static class JwtExtensions
{
    /// <summary>
    /// Đăng ký xác thực JWT Bearer, phân quyền Authorization và cấu hình IJwtService
    /// </summary>
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        // 1. Ánh xạ cấu hình JwtSettings từ appsettings.json
        var jwtSection = configuration.GetSection(JwtSettings.SectionName);
        services.Configure<JwtSettings>(jwtSection);

        var jwtSettings = jwtSection.Get<JwtSettings>() ?? new JwtSettings();
        var secretKey = Encoding.UTF8.GetBytes(jwtSettings.Secret);

        // 2. Cấu hình Authentication JwtBearer
        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.RequireHttpsMetadata = false;
            options.SaveToken = true;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(secretKey),
                ValidateIssuer = true,
                ValidIssuer = jwtSettings.Issuer,
                ValidateAudience = true,
                ValidAudience = jwtSettings.Audience,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero
            };
        });

        // 3. Đăng ký Authorization
        services.AddAuthorization();

        // 4. Đăng ký IJwtService
        services.AddScoped<IJwtService, JwtService>();

        return services;
    }
}
