using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Project.Farm.net.Migrations
{
    /// <inheritdoc />
    public partial class SmartFarmUpgrade : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_SensorData_IotDeviceId",
                table: "SensorData");

            migrationBuilder.DropIndex(
                name: "IX_PlantingSeasons_ZoneId",
                table: "PlantingSeasons");

            migrationBuilder.DropIndex(
                name: "IX_Alerts_ZoneId",
                table: "Alerts");

            migrationBuilder.AddColumn<DateTime>(
                name: "LastLoginAt",
                table: "Users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Co2Ppm",
                table: "SensorData",
                type: "decimal(8,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "LightLux",
                table: "SensorData",
                type: "decimal(10,2)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ZoneId",
                table: "SensorData",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "PlantingSeasons",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "SkipIfSoilMoistureAbove",
                table: "IrrigationSchedules",
                type: "decimal(5,2)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ApiKeyHash",
                table: "IotDevices",
                type: "nvarchar(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "Crops",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "GrowthDurationDays",
                table: "Crops",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OptimalPhMax",
                table: "Crops",
                type: "decimal(4,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OptimalPhMin",
                table: "Crops",
                type: "decimal(4,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OptimalSoilMoistureMax",
                table: "Crops",
                type: "decimal(5,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OptimalSoilMoistureMin",
                table: "Crops",
                type: "decimal(5,2)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AlertType",
                table: "Alerts",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "AutoOffAt",
                table: "Actuators",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ActuatorLogs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ActuatorId = table.Column<int>(type: "int", nullable: false),
                    TurnedOn = table.Column<bool>(type: "bit", nullable: false),
                    Source = table.Column<int>(type: "int", nullable: false),
                    TriggeredBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Reason = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActuatorLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ActuatorLogs_Actuators_ActuatorId",
                        column: x => x.ActuatorId,
                        principalTable: "Actuators",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AutomationRules",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ZoneId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Metric = table.Column<int>(type: "int", nullable: false),
                    Operator = table.Column<int>(type: "int", nullable: false),
                    Threshold = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    ActuatorId = table.Column<int>(type: "int", nullable: false),
                    TurnOn = table.Column<bool>(type: "bit", nullable: false),
                    DurationMinutes = table.Column<int>(type: "int", nullable: true),
                    CooldownMinutes = table.Column<int>(type: "int", nullable: false),
                    IsEnabled = table.Column<bool>(type: "bit", nullable: false),
                    LastTriggeredAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AutomationRules", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AutomationRules_Actuators_ActuatorId",
                        column: x => x.ActuatorId,
                        principalTable: "Actuators",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_AutomationRules_Zones_ZoneId",
                        column: x => x.ZoneId,
                        principalTable: "Zones",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "FarmActivities",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PlantingSeasonId = table.Column<int>(type: "int", nullable: false),
                    ActivityType = table.Column<int>(type: "int", nullable: false),
                    PerformedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Material = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    Quantity = table.Column<decimal>(type: "decimal(12,2)", nullable: true),
                    Unit = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    Cost = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    PerformedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FarmActivities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FarmActivities_PlantingSeasons_PlantingSeasonId",
                        column: x => x.PlantingSeasonId,
                        principalTable: "PlantingSeasons",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "IrrigationLogs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ZoneId = table.Column<int>(type: "int", nullable: false),
                    IrrigationScheduleId = table.Column<int>(type: "int", nullable: true),
                    Source = table.Column<int>(type: "int", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    PlannedEndAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DurationMinutes = table.Column<int>(type: "int", nullable: false),
                    WaterVolumeLiters = table.Column<decimal>(type: "decimal(10,2)", nullable: true),
                    ActuatorCount = table.Column<int>(type: "int", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IrrigationLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_IrrigationLogs_IrrigationSchedules_IrrigationScheduleId",
                        column: x => x.IrrigationScheduleId,
                        principalTable: "IrrigationSchedules",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_IrrigationLogs_Zones_ZoneId",
                        column: x => x.ZoneId,
                        principalTable: "Zones",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RefreshTokens",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    TokenHash = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false),
                    ExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RevokedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RefreshTokens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RefreshTokens_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SensorData_IotDeviceId_RecordedAt",
                table: "SensorData",
                columns: new[] { "IotDeviceId", "RecordedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_SensorData_ZoneId_RecordedAt",
                table: "SensorData",
                columns: new[] { "ZoneId", "RecordedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_PlantingSeasons_SeasonCode",
                table: "PlantingSeasons",
                column: "SeasonCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PlantingSeasons_ZoneId_Status",
                table: "PlantingSeasons",
                columns: new[] { "ZoneId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Alerts_CreatedAt",
                table: "Alerts",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_Alerts_ZoneId_IsResolved_AlertType",
                table: "Alerts",
                columns: new[] { "ZoneId", "IsResolved", "AlertType" });

            migrationBuilder.CreateIndex(
                name: "IX_ActuatorLogs_ActuatorId_CreatedAt",
                table: "ActuatorLogs",
                columns: new[] { "ActuatorId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_AutomationRules_ActuatorId",
                table: "AutomationRules",
                column: "ActuatorId");

            migrationBuilder.CreateIndex(
                name: "IX_AutomationRules_ZoneId",
                table: "AutomationRules",
                column: "ZoneId");

            migrationBuilder.CreateIndex(
                name: "IX_FarmActivities_PlantingSeasonId",
                table: "FarmActivities",
                column: "PlantingSeasonId");

            migrationBuilder.CreateIndex(
                name: "IX_IrrigationLogs_IrrigationScheduleId",
                table: "IrrigationLogs",
                column: "IrrigationScheduleId");

            migrationBuilder.CreateIndex(
                name: "IX_IrrigationLogs_ZoneId_StartedAt",
                table: "IrrigationLogs",
                columns: new[] { "ZoneId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens",
                column: "TokenHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_UserId",
                table: "RefreshTokens",
                column: "UserId");

            // ----- Backfill dữ liệu cũ -----
            // Số đo cũ chưa gắn thiết bị / khu vực => nối theo DeviceCode
            migrationBuilder.Sql(@"
UPDATE s SET s.IotDeviceId = d.Id, s.ZoneId = d.ZoneId
FROM SensorData s INNER JOIN IotDevices d ON d.DeviceCode = s.DeviceCode
WHERE s.ZoneId IS NULL OR s.IotDeviceId IS NULL;");

            // Đăng nhập không phân biệt hoa thường => chuẩn hóa email về chữ thường
            migrationBuilder.Sql("UPDATE Users SET Email = LOWER(LTRIM(RTRIM(Email)));");

            // Mã thiết bị được chuẩn hóa chữ hoa khi xác thực cổng IoT
            migrationBuilder.Sql("UPDATE IotDevices SET DeviceCode = UPPER(DeviceCode);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ActuatorLogs");

            migrationBuilder.DropTable(
                name: "AutomationRules");

            migrationBuilder.DropTable(
                name: "FarmActivities");

            migrationBuilder.DropTable(
                name: "IrrigationLogs");

            migrationBuilder.DropTable(
                name: "RefreshTokens");

            migrationBuilder.DropIndex(
                name: "IX_SensorData_IotDeviceId_RecordedAt",
                table: "SensorData");

            migrationBuilder.DropIndex(
                name: "IX_SensorData_ZoneId_RecordedAt",
                table: "SensorData");

            migrationBuilder.DropIndex(
                name: "IX_PlantingSeasons_SeasonCode",
                table: "PlantingSeasons");

            migrationBuilder.DropIndex(
                name: "IX_PlantingSeasons_ZoneId_Status",
                table: "PlantingSeasons");

            migrationBuilder.DropIndex(
                name: "IX_Alerts_CreatedAt",
                table: "Alerts");

            migrationBuilder.DropIndex(
                name: "IX_Alerts_ZoneId_IsResolved_AlertType",
                table: "Alerts");

            migrationBuilder.DropColumn(
                name: "LastLoginAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Co2Ppm",
                table: "SensorData");

            migrationBuilder.DropColumn(
                name: "LightLux",
                table: "SensorData");

            migrationBuilder.DropColumn(
                name: "ZoneId",
                table: "SensorData");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "PlantingSeasons");

            migrationBuilder.DropColumn(
                name: "SkipIfSoilMoistureAbove",
                table: "IrrigationSchedules");

            migrationBuilder.DropColumn(
                name: "ApiKeyHash",
                table: "IotDevices");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "GrowthDurationDays",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "OptimalPhMax",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "OptimalPhMin",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "OptimalSoilMoistureMax",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "OptimalSoilMoistureMin",
                table: "Crops");

            migrationBuilder.DropColumn(
                name: "AlertType",
                table: "Alerts");

            migrationBuilder.DropColumn(
                name: "AutoOffAt",
                table: "Actuators");

            migrationBuilder.CreateIndex(
                name: "IX_SensorData_IotDeviceId",
                table: "SensorData",
                column: "IotDeviceId");

            migrationBuilder.CreateIndex(
                name: "IX_PlantingSeasons_ZoneId",
                table: "PlantingSeasons",
                column: "ZoneId");

            migrationBuilder.CreateIndex(
                name: "IX_Alerts_ZoneId",
                table: "Alerts",
                column: "ZoneId");
        }
    }
}
