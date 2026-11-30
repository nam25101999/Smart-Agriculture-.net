using DemoDotNet.Data;
using DemoDotNet.Jwt;
using DemoDotNet.Repositories;
using DemoDotNet.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Đăng ký JWT Authentication
builder.Services.AddJwtAuthentication(builder.Configuration);

// Đăng ký DbContext với SQL Server
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Đăng ký Repositories
builder.Services.AddScoped<IUserRepository, UserRepository>();

// Đăng ký Services
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IFarmService, FarmService>();
builder.Services.AddScoped<IZoneService, ZoneService>();
builder.Services.AddScoped<ICropService, CropService>();
builder.Services.AddScoped<IIotDeviceService, IotDeviceService>();
builder.Services.AddScoped<ISensorDataService, SensorDataService>();
builder.Services.AddScoped<IActuatorService, ActuatorService>();
builder.Services.AddScoped<IAlertService, AlertService>();
builder.Services.AddScoped<IIrrigationScheduleService, IrrigationScheduleService>();
builder.Services.AddScoped<IPlantingSeasonService, PlantingSeasonService>();
builder.Services.AddScoped<IHarvestRecordService, HarvestRecordService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Tạo dữ liệu mẫu khi khởi động (chỉ chạy 1 lần nếu chưa có dữ liệu)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<DemoDotNet.Data.AppDbContext>();
    await DemoDotNet.Data.DataSeeder.SeedAsync(db);
}

app.Run();
