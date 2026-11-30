using System.ComponentModel.DataAnnotations;
using DemoDotNet.Entities;

namespace DemoDotNet.DTOs;

public class CreateActuatorDto
{
    [Required]
    public int IotDeviceId { get; set; } = 1;

    [Required]
    public string Name { get; set; } = "Máy bơm tưới phun sương khu A";

    public ActuatorType ActuatorType { get; set; } = ActuatorType.WaterPump;

    public int ChannelPin { get; set; } = 1;

    public bool IsActive { get; set; } = false;

    public string? Description { get; set; } = "Relay điều khiển bơm 2HP";
}
