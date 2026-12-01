using System.Globalization;
using ClosedXML.Excel;
using SmartFarm.Api.DTOs;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace SmartFarm.Api.Services;

/// <summary>Xuất báo cáo sản xuất ra file Excel (.xlsx)</summary>
public static class ExcelReportWriter
{
    private const string MoneyFormat = "#,##0";
    private const string KgFormat = "#,##0.00";

    public static byte[] Write(ProductionReportDto r)
    {
        using var wb = new XLWorkbook();

        // ---- Tổng quan ----
        var ws = wb.Worksheets.Add("Tổng quan");
        ws.Cell(1, 1).Value = r.Title;
        ws.Cell(1, 1).Style.Font.SetBold().Font.SetFontSize(16);
        ws.Cell(2, 1).Value = $"{r.PeriodLabel} ({r.From:dd/MM/yyyy} – {r.To:dd/MM/yyyy})";
        ws.Cell(3, 1).Value = $"Lập lúc {r.GeneratedAt:dd/MM/yyyy HH:mm} UTC" + (r.GeneratedBy is null ? "" : $" bởi {r.GeneratedBy}");
        ws.Cell(3, 1).Style.Font.SetItalic().Font.SetFontColor(XLColor.Gray);

        var t = r.Totals;
        var rows = new (string Label, object Value, string? Format)[]
        {
            ("Số vụ mùa có phát sinh", t.SeasonCount, null),
            ("Số lần thu hoạch", t.HarvestCount, null),
            ("Số công việc canh tác", t.ActivityCount, null),
            ("Sản lượng (kg)", t.HarvestKg, KgFormat),
            ("Doanh thu (đ)", t.Revenue, MoneyFormat),
            ("Chi phí (đ)", t.Cost, MoneyFormat),
            ("Lợi nhuận (đ)", t.Profit, MoneyFormat),
            ("Tỷ suất lợi nhuận (%)", (object?)t.ProfitMarginPercent ?? "-", "0.0")
        };
        for (var i = 0; i < rows.Length; i++)
        {
            ws.Cell(5 + i, 1).Value = rows[i].Label;
            var cell = ws.Cell(5 + i, 2);
            cell.Value = XLCellValue.FromObject(rows[i].Value);
            if (rows[i].Format is { } f) cell.Style.NumberFormat.Format = f;
        }
        ws.Range(5, 1, 4 + rows.Length, 1).Style.Font.SetBold();
        ws.Columns().AdjustToContents();

        // ---- Các bảng chi tiết ----
        AddTable(wb, "Theo tháng", ["Tháng", "Sản lượng (kg)", "Doanh thu (đ)", "Chi phí (đ)", "Lợi nhuận (đ)"],
            r.ByMonth.Select(m => new object[] { $"{m.Month:00}/{m.Year}", m.HarvestKg, m.Revenue, m.Cost, m.Profit }),
            [null, KgFormat, MoneyFormat, MoneyFormat, MoneyFormat], totals: true);

        AddTable(wb, "Theo cây trồng", ["Cây trồng", "Sản lượng (kg)", "Doanh thu (đ)", "Chi phí (đ)", "Lợi nhuận (đ)"],
            r.ByCrop.Select(c => new object[] { c.CropName, c.HarvestKg, c.Revenue, c.Cost, c.Profit }),
            [null, KgFormat, MoneyFormat, MoneyFormat, MoneyFormat], totals: true);

        AddTable(wb, "Theo vụ mùa",
            ["Mã vụ", "Cây trồng", "Khu vực", "Nông trại", "Trạng thái", "Sản lượng (kg)", "Doanh thu (đ)", "Chi phí (đ)", "Lợi nhuận (đ)"],
            r.BySeason.Select(s => new object[]
            {
                s.SeasonCode, s.CropName, s.ZoneName, s.FarmName, ActivityLabels.Of(s.Status), s.HarvestKg, s.Revenue, s.Cost, s.Profit
            }),
            [null, null, null, null, null, KgFormat, MoneyFormat, MoneyFormat, MoneyFormat], totals: true);

        AddTable(wb, "Chi phí", ["Loại công việc", "Số lần", "Chi phí (đ)"],
            r.CostByActivity.Select(c => new object[] { c.Label, c.Count, c.Cost }),
            [null, "0", MoneyFormat], totals: true);

        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }

    private static void AddTable(XLWorkbook wb, string name, string[] headers, IEnumerable<object[]> data, string?[] formats,
        bool totals)
    {
        var ws = wb.Worksheets.Add(name);
        for (var c = 0; c < headers.Length; c++) ws.Cell(1, c + 1).Value = headers[c];

        var row = 2;
        foreach (var values in data)
        {
            for (var c = 0; c < values.Length; c++)
            {
                var cell = ws.Cell(row, c + 1);
                cell.Value = XLCellValue.FromObject(values[c]);
                if (formats[c] is { } f) cell.Style.NumberFormat.Format = f;
            }
            row++;
        }

        var lastDataRow = row - 1;
        var header = ws.Range(1, 1, 1, headers.Length);
        header.Style.Font.SetBold().Fill.SetBackgroundColor(XLColor.FromHtml("#2E7D32")).Font.SetFontColor(XLColor.White);

        if (totals && lastDataRow >= 2)
        {
            ws.Cell(row, 1).Value = "Tổng cộng";
            for (var c = 1; c < headers.Length; c++)
            {
                if (formats[c] is null) continue;
                var col = ws.Cell(1, c + 1).Address.ColumnLetter;
                ws.Cell(row, c + 1).FormulaA1 = $"SUM({col}2:{col}{lastDataRow})";
                ws.Cell(row, c + 1).Style.NumberFormat.Format = formats[c];
            }
            ws.Range(row, 1, row, headers.Length).Style.Font.SetBold().Border.SetTopBorder(XLBorderStyleValues.Thin);
        }

        ws.SheetView.FreezeRows(1);
        if (lastDataRow >= 2) ws.Range(1, 1, lastDataRow, headers.Length).SetAutoFilter();
        ws.Columns().AdjustToContents();
    }
}
