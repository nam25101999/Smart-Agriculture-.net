using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class CreatePlantingSeasonDto
{
    [Required]
    public int ZoneId { get; set; } = 1;

    [Required]
    public int CropId { get; set; } = 1;

    [Required]
    public string SeasonCode { get; set; } = "VU-2026-DAUTAY-01";

    public DateTime StartDate { get; set; } = DateTime.UtcNow;

    public DateTime? ExpectedHarvestDate { get; set; } = DateTime.UtcNow.AddMonths(3);

    public SeasonStatus Status { get; set; } = SeasonStatus.Planned;

    public decimal EstimatedYieldKg { get; set; } = 3500.0m;
}
