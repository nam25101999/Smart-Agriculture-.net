using System.IO.Compression;
using System.Text;
using SmartFarm.Api.Common;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Tests;

public class FileTypeDetectorTests
{
    private static byte[] ZipWith(params string[] entries)
    {
        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
            foreach (var e in entries)
                using (var w = new StreamWriter(zip.CreateEntry(e).Open())) w.Write("<x/>");
        return ms.ToArray();
    }

    [Theory]
    [InlineData(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, "a.jpg", "image/jpeg")]
    [InlineData(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }, "a.png", "image/png")]
    [InlineData(new byte[] { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61 }, "a.gif", "image/gif")]
    [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50 }, "a.webp", "image/webp")]
    [InlineData(new byte[] { 0x25, 0x50, 0x44, 0x46, 0x2D, 0x31 }, "a.pdf", "application/pdf")]
    public void Recognises_images_and_pdf_by_content(byte[] header, string name, string contentType) =>
        Assert.Equal(contentType, FileTypeDetector.Detect(header, name)?.ContentType);

    [Fact]
    public void Image_content_wins_over_misleading_extension() =>
        Assert.Equal(FileTypeDetector.Jpeg, FileTypeDetector.Detect(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, "anh.pdf"));

    [Fact]
    public void Office_files_must_have_the_right_internal_structure()
    {
        var docx = ZipWith("[Content_Types].xml", "word/document.xml");
        var xlsx = ZipWith("[Content_Types].xml", "xl/workbook.xml");
        Assert.Equal(FileTypeDetector.Docx, FileTypeDetector.Detect(docx, "bao-cao.docx"));
        Assert.Equal(FileTypeDetector.Xlsx, FileTypeDetector.Detect(xlsx, "so-lieu.xlsx"));
        Assert.Null(FileTypeDetector.Detect(xlsx, "gia-mao.docx"));
        Assert.Equal(FileTypeDetector.Zip, FileTypeDetector.Detect(ZipWith("a.txt"), "goi.zip"));
        Assert.Null(FileTypeDetector.Detect("PK\u0003\u0004garbage"u8, "hong.zip"));
    }

    [Fact]
    public void Csv_and_txt_must_be_valid_utf8_text()
    {
        var csv = Encoding.UTF8.GetBytes("Ngày,Nhiệt độ\n2026-12-01,25.5\n");
        Assert.Equal(FileTypeDetector.Csv, FileTypeDetector.Detect(csv, "du-lieu.csv"));
        Assert.Equal(FileTypeDetector.Txt, FileTypeDetector.Detect(csv, "ghi-chu.txt"));
        Assert.Null(FileTypeDetector.Detect(csv, "trang.html"));
        Assert.Null(FileTypeDetector.Detect(new byte[] { 0x41, 0x00, 0x42 }, "nhi-phan.txt"));
        Assert.Null(FileTypeDetector.Detect(new byte[] { 0xC3, 0x28 }, "sai-utf8.csv"));
    }

    [Fact]
    public void Svg_html_and_executables_are_rejected()
    {
        Assert.Null(FileTypeDetector.Detect("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"u8, "a.svg"));
        Assert.Null(FileTypeDetector.Detect("<html></html>"u8, "a.html"));
        Assert.Null(FileTypeDetector.Detect("MZ\u0090\u0000"u8, "a.exe"));
    }
}

public class FileServiceTests
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46];

    private static MemoryStream JpegStream() => new(Jpeg);

    [Fact]
    public async Task Farmer_can_upload_to_own_farm_but_not_to_another_farmers_farm()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        var files = host.Get<IFileService>();

        var dto = await files.UploadAsync(FileOwnerType.Farm, seed.Farm1.Id, JpegStream(), "../../etc/a.png", null);
        Assert.Equal("a.jpg", dto.OriginalFileName); // đuôi được sửa theo nội dung thật
        Assert.Equal(FileKind.Image, dto.Kind);
        Assert.True(File.Exists(Path.Combine(host.UploadRoot, dto.Url["/uploads/".Length..])));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            files.UploadAsync(FileOwnerType.Farm, seed.Farm2.Id, JpegStream(), "b.jpg", null));
        await Assert.ThrowsAsync<NotFoundException>(() => files.ListAsync(FileOwnerType.Farm, seed.Farm2.Id));
    }

    [Fact]
    public async Task Images_and_documents_share_one_list_and_can_be_filtered()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        var files = host.Get<IFileService>();

        await files.UploadAsync(FileOwnerType.Zone, seed.Zone.Id, JpegStream(), "anh.jpg", null);
        await files.UploadAsync(FileOwnerType.Zone, seed.Zone.Id, new MemoryStream("%PDF-1.7"u8.ToArray()), "ban-ve.pdf", null);

        Assert.Equal(2, (await files.ListAsync(FileOwnerType.Zone, seed.Zone.Id)).Count);
        Assert.Equal("ban-ve.pdf", Assert.Single(await files.ListAsync(FileOwnerType.Zone, seed.Zone.Id, FileKind.Document)).OriginalFileName);
        Assert.Single(await files.ListAsync(FileOwnerType.Zone, seed.Zone.Id, FileKind.Image));
    }

    [Fact]
    public async Task Only_admin_or_manager_can_upload_crop_files()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        var files = host.Get<IFileService>();

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            files.UploadAsync(FileOwnerType.Crop, seed.Crop.Id, JpegStream(), "c.jpg", null));

        host.User.Role = Roles.Manager;
        await files.UploadAsync(FileOwnerType.Crop, seed.Crop.Id, JpegStream(), "c.jpg", null);
        host.User.Role = Roles.Farmer;
        Assert.Single(await files.ListAsync(FileOwnerType.Crop, seed.Crop.Id)); // ai cũng xem được
    }

    [Fact]
    public async Task Images_and_documents_have_separate_size_limits()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        var files = host.Get<IFileService>();

        // Ảnh 6 MB > giới hạn ảnh 5 MB
        var bigImage = new byte[6 * 1024 * 1024];
        Jpeg.CopyTo(bigImage, 0);
        await Assert.ThrowsAsync<BadRequestException>(() =>
            files.UploadAsync(FileOwnerType.Farm, seed.Farm1.Id, new MemoryStream(bigImage), "big.jpg", null));

        // PDF 6 MB < giới hạn tài liệu 20 MB
        var bigPdf = new byte[6 * 1024 * 1024];
        "%PDF-1.7"u8.CopyTo(bigPdf);
        await files.UploadAsync(FileOwnerType.Farm, seed.Farm1.Id, new MemoryStream(bigPdf), "big.pdf", null);

        // PDF 21 MB > giới hạn tài liệu
        var hugePdf = new byte[21 * 1024 * 1024];
        "%PDF-1.7"u8.CopyTo(hugePdf);
        await Assert.ThrowsAsync<BadRequestException>(() =>
            files.UploadAsync(FileOwnerType.Farm, seed.Farm1.Id, new MemoryStream(hugePdf), "huge.pdf", null));

        Assert.Equal(1, await host.Db.FileAttachments.CountAsync());
    }

    [Fact]
    public async Task Deleting_a_zone_removes_its_files_from_db_and_disk()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        var files = host.Get<IFileService>();

        var zone = new Zone { FarmId = seed.Farm1.Id, Name = "Zone trống", AreaM2 = 10 };
        host.Db.Zones.Add(zone);
        await host.Db.SaveChangesAsync();

        var image = await files.UploadAsync(FileOwnerType.Zone, zone.Id, JpegStream(), "z.jpg", null);
        var doc = await files.UploadAsync(FileOwnerType.Zone, zone.Id, new MemoryStream("%PDF-1.7"u8.ToArray()), "z.pdf", null);
        var paths = new[] { image, doc }.Select(f => Path.Combine(host.UploadRoot, f.Url["/uploads/".Length..])).ToList();
        Assert.All(paths, p => Assert.True(File.Exists(p)));

        await host.Get<IZoneService>().DeleteAsync(zone.Id);

        Assert.False(await host.Db.FileAttachments.AnyAsync());
        Assert.All(paths, p => Assert.False(File.Exists(p)));
    }
}
