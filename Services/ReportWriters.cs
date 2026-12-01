using System.Globalization;
using ClosedXML.Excel;
using DemoDotNet.DTOs;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace DemoDotNet.Services;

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

/// <summary>Xuất báo cáo sản xuất ra file PDF (A4)</summary>
public static class PdfReportWriter
{
    private static readonly CultureInfo Vi = CultureInfo.GetCultureInfo("vi-VN");
    private const string Green = "#2E7D32";

    static PdfReportWriter()
    {
        // QuestPDF miễn phí (Community) cho cá nhân / doanh nghiệp doanh thu < 1 triệu USD/năm
        QuestPDF.Settings.License = LicenseType.Community;
    }

    private static string Money(decimal v) => v.ToString("N0", Vi) + " đ";
    private static string Kg(decimal v) => v.ToString("N2", Vi);

    public static byte[] Write(ProductionReportDto r) =>
        Document.Create(doc => doc.Page(page =>
        {
            page.Size(PageSizes.A4);
            page.Margin(32);
            page.DefaultTextStyle(x => x.FontSize(9.5f));

            page.Header().Column(col =>
            {
                col.Item().Text(r.Title).FontSize(18).Bold().FontColor(Green);
                col.Item().Text($"{r.PeriodLabel}  ({r.From:dd/MM/yyyy} – {r.To:dd/MM/yyyy})").FontSize(11);
                col.Item().Text($"Lập lúc {r.GeneratedAt:dd/MM/yyyy HH:mm} UTC" + (r.GeneratedBy is null ? "" : $" bởi {r.GeneratedBy}"))
                    .FontSize(8).FontColor(Colors.Grey.Darken1);
                col.Item().PaddingTop(6).LineHorizontal(1).LineColor(Green);
            });

            page.Content().PaddingTop(10).Column(col =>
            {
                col.Spacing(14);

                // Thẻ tổng quan
                var t = r.Totals;
                col.Item().Row(row =>
                {
                    row.Spacing(8);
                    Stat(row.RelativeItem(), "Sản lượng", Kg(t.HarvestKg) + " kg");
                    Stat(row.RelativeItem(), "Doanh thu", Money(t.Revenue));
                    Stat(row.RelativeItem(), "Chi phí", Money(t.Cost));
                    Stat(row.RelativeItem(), "Lợi nhuận", Money(t.Profit) +
                                                         (t.ProfitMarginPercent is { } p ? $" ({p.ToString("0.0", Vi)}%)" : ""));
                });
                col.Item().Text($"{t.SeasonCount} vụ mùa · {t.HarvestCount} lần thu hoạch · {t.ActivityCount} công việc canh tác")
                    .FontColor(Colors.Grey.Darken2);

                Section(col, "Theo tháng", ["Tháng", "Sản lượng (kg)", "Doanh thu", "Chi phí", "Lợi nhuận"], [1.2f, 1, 1.3f, 1.3f, 1.3f],
                    r.ByMonth.Select(m => new[] { $"{m.Month:00}/{m.Year}", Kg(m.HarvestKg), Money(m.Revenue), Money(m.Cost), Money(m.Profit) }));

                Section(col, "Theo cây trồng", ["Cây trồng", "Sản lượng (kg)", "Doanh thu", "Chi phí", "Lợi nhuận"], [1.6f, 1, 1.3f, 1.3f, 1.3f],
                    r.ByCrop.Select(c => new[] { c.CropName, Kg(c.HarvestKg), Money(c.Revenue), Money(c.Cost), Money(c.Profit) }));

                Section(col, "Theo vụ mùa", ["Mã vụ", "Cây / Khu vực", "Trạng thái", "Sản lượng", "Doanh thu", "Chi phí", "Lợi nhuận"],
                    [1.3f, 1.8f, 1.1f, 0.9f, 1.2f, 1.2f, 1.2f],
                    r.BySeason.Select(s => new[]
                    {
                        s.SeasonCode, $"{s.CropName} – {s.ZoneName}", ActivityLabels.Of(s.Status), Kg(s.HarvestKg),
                        Money(s.Revenue), Money(s.Cost), Money(s.Profit)
                    }));

                Section(col, "Chi phí theo loại công việc", ["Loại công việc", "Số lần", "Chi phí"], [2, 0.8f, 1.4f],
                    r.CostByActivity.Select(c => new[] { c.Label, c.Count.ToString(Vi), Money(c.Cost) }));
            });

            page.Footer().AlignCenter().Text(x =>
            {
                x.Span("Smart Farm · Trang ").FontSize(8).FontColor(Colors.Grey.Darken1);
                x.CurrentPageNumber().FontSize(8).FontColor(Colors.Grey.Darken1);
                x.Span(" / ").FontSize(8).FontColor(Colors.Grey.Darken1);
                x.TotalPages().FontSize(8).FontColor(Colors.Grey.Darken1);
            });
        })).GeneratePdf();

    private static void Stat(IContainer c, string label, string value) =>
        c.Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.Grey.Lighten5).Padding(8).Column(col =>
        {
            col.Item().Text(label).FontSize(8).FontColor(Colors.Grey.Darken1);
            col.Item().Text(value).FontSize(11).Bold();
        });

    private static void Section(ColumnDescriptor col, string title, string[] headers, float[] widths, IEnumerable<string[]> rows)
    {
        var data = rows.ToList();
        col.Item().Column(section =>
        {
            section.Item().PaddingBottom(4).Text(title).FontSize(12).Bold().FontColor(Green);
            if (data.Count == 0)
            {
                section.Item().Text("Không có số liệu trong kỳ").Italic().FontColor(Colors.Grey.Darken1);
                return;
            }
            section.Item().Table(table =>
            {
                table.ColumnsDefinition(c => { foreach (var w in widths) c.RelativeColumn(w); });
                table.Header(h =>
                {
                    for (var i = 0; i < headers.Length; i++)
                    {
                        var cell = h.Cell().Background(Green).Padding(4);
                        (i == 0 ? cell : cell.AlignRight()).Text(headers[i]).FontColor(Colors.White).Bold();
                    }
                });
                var odd = false;
                foreach (var row in data)
                {
                    var bg = odd ? Colors.Grey.Lighten5 : Colors.White;
                    for (var i = 0; i < row.Length; i++)
                    {
                        var cell = table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4);
                        // Cột đầu và cột chữ canh trái, cột số canh phải
                        var isText = i == 0 || !char.IsDigit(row[i].FirstOrDefault()) && !row[i].StartsWith('-');
                        (isText ? cell : cell.AlignRight()).Text(row[i]);
                    }
                    odd = !odd;
                }
            });
        });
    }
}
