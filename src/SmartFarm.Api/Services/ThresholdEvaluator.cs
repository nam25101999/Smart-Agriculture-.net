using SmartFarm.Api.Entities;

namespace SmartFarm.Api.Services;

public record ThresholdViolation(AlertType Type, AlertSeverity Severity, string Title, string Message);

/// <summary>
/// So sánh số đo cảm biến với ngưỡng tối ưu của cây trồng đang canh tác.
/// Lệch ra ngoài ngưỡng =&gt; Warning; lệch quá nửa biên độ tối ưu =&gt; Critical.
/// </summary>
public static class ThresholdEvaluator
{
    public static List<ThresholdViolation> Evaluate(SensorData reading, Crop crop, string zoneName)
    {
        var result = new List<ThresholdViolation>();

        Check(result, reading.Temperature, crop.OptimalTempMin, crop.OptimalTempMax, "°C",
            AlertType.LowTemperature, AlertType.HighTemperature, "Nhiệt độ", zoneName, crop.Name);

        Check(result, reading.Humidity, crop.OptimalHumidityMin, crop.OptimalHumidityMax, "%",
            AlertType.LowHumidity, AlertType.HighHumidity, "Độ ẩm không khí", zoneName, crop.Name);

        if (crop.OptimalSoilMoistureMin.HasValue && crop.OptimalSoilMoistureMax.HasValue)
            Check(result, reading.SoilMoisture, crop.OptimalSoilMoistureMin.Value, crop.OptimalSoilMoistureMax.Value, "%",
                AlertType.LowSoilMoisture, AlertType.HighSoilMoisture, "Độ ẩm đất", zoneName, crop.Name);

        if (reading.SoilPh.HasValue && crop.OptimalPhMin.HasValue && crop.OptimalPhMax.HasValue)
            Check(result, reading.SoilPh.Value, crop.OptimalPhMin.Value, crop.OptimalPhMax.Value, "",
                AlertType.SoilPhOutOfRange, AlertType.SoilPhOutOfRange, "Độ pH đất", zoneName, crop.Name);

        return result;
    }

    /// <summary>Optimal / Low / High</summary>
    public static string Classify(decimal? value, decimal? min, decimal? max)
    {
        if (value is null || min is null || max is null) return "Unknown";
        if (value < min) return "Low";
        if (value > max) return "High";
        return "Optimal";
    }

    private static void Check(List<ThresholdViolation> result, decimal value, decimal min, decimal max, string unit,
        AlertType lowType, AlertType highType, string label, string zoneName, string cropName)
    {
        if (value >= min && value <= max) return;

        var margin = Math.Max((max - min) / 2m, 0.5m);
        var low = value < min;
        var deviation = low ? min - value : value - max;
        var severity = deviation > margin ? AlertSeverity.Critical : AlertSeverity.Warning;

        var title = $"{label} {(low ? "thấp" : "cao")} - {zoneName}";
        if (title.Length > 100) title = title[..100];

        var message = $"{label} tại {zoneName} đang là {value:0.##}{unit}, " +
                      $"{(low ? "dưới" : "vượt")} ngưỡng tối ưu {min:0.##}-{max:0.##}{unit} của {cropName}.";

        result.Add(new ThresholdViolation(low ? lowType : highType, severity, title, message));
    }
}
