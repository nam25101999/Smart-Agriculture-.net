using SmartFarm.Api.Common;
using SmartFarm.Api.Data;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace SmartFarm.Api.Services;

/// <summary>Tên tiếng Việt cho loại công việc canh tác</summary>
public static class ActivityLabels
{
    public static string Of(ActivityType type) => type switch
    {
        ActivityType.Fertilizing => "Bón phân",
        ActivityType.PestControl => "Phun thuốc BVTV",
        ActivityType.Pruning => "Tỉa cành",
        ActivityType.Weeding => "Làm cỏ",
        ActivityType.Seeding => "Gieo hạt / trồng cây con",
        ActivityType.SoilPreparation => "Làm đất",
        ActivityType.Inspection => "Kiểm tra đồng ruộng",
        _ => "Khác"
    };

    public static string Of(SeasonStatus status) => status switch
    {
        SeasonStatus.Planned => "Kế hoạch",
        SeasonStatus.Growing => "Đang sinh trưởng",
        SeasonStatus.Harvesting => "Đang thu hoạch",
        SeasonStatus.Completed => "Hoàn thành",
        SeasonStatus.Failed => "Thất bại",
        _ => status.ToString()
    };
}
