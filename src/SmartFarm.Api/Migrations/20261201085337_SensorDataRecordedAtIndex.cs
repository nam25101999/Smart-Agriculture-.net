using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartFarm.Api.Migrations
{
    /// <inheritdoc />
    public partial class SensorDataRecordedAtIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_SensorData_RecordedAt_Id",
                table: "SensorData",
                columns: new[] { "RecordedAt", "Id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_SensorData_RecordedAt_Id",
                table: "SensorData");
        }
    }
}
