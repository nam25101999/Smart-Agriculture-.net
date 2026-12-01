using DemoDotNet.Common;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Tests;

public class ImageServiceTests
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46];

    private static MemoryStream JpegStream() => new(Jpeg);

    [Theory]
    [InlineData(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, "image/jpeg")]
    [InlineData(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }, "image/png")]
    [InlineData(new byte[] { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61 }, "image/gif")]
    [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50 }, "image/webp")]
    public void Detector_recognises_supported_formats(byte[] header, string contentType) =>
        Assert.Equal(contentType, ImageFormatDetector.Detect(header)?.ContentType);

    [Fact]
    public void Detector_rejects_svg_and_text() =>
        Assert.Null(ImageFormatDetector.Detect("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"u8));

    [Fact]
    public async Task Farmer_can_upload_to_own_farm_but_not_to_another_farmers_farm()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        var images = host.Get<IImageService>();

        var dto = await images.UploadAsync(ImageOwnerType.Farm, seed.Farm1.Id, JpegStream(), "../../etc/a.jpg", null);
        Assert.Equal("a.jpg", dto.OriginalFileName);
        Assert.Equal("image/jpeg", dto.ContentType);
        Assert.True(File.Exists(Path.Combine(host.UploadRoot, dto.Url["/uploads/".Length..])));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            images.UploadAsync(ImageOwnerType.Farm, seed.Farm2.Id, JpegStream(), "b.jpg", null));
        await Assert.ThrowsAsync<NotFoundException>(() => images.ListAsync(ImageOwnerType.Farm, seed.Farm2.Id));
    }

    [Fact]
    public async Task Only_admin_or_manager_can_upload_crop_images()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        host.User.Role = Roles.Farmer;
        var images = host.Get<IImageService>();

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            images.UploadAsync(ImageOwnerType.Crop, seed.Crop.Id, JpegStream(), "c.jpg", null));

        host.User.Role = Roles.Manager;
        await images.UploadAsync(ImageOwnerType.Crop, seed.Crop.Id, JpegStream(), "c.jpg", null);
        host.User.Role = Roles.Farmer;
        Assert.Single(await images.ListAsync(ImageOwnerType.Crop, seed.Crop.Id)); // ai cũng xem được
    }

    [Fact]
    public async Task Oversized_upload_is_rejected_and_nothing_is_stored()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        var images = host.Get<IImageService>();

        var big = new byte[6 * 1024 * 1024];
        Jpeg.CopyTo(big, 0);
        await Assert.ThrowsAsync<BadRequestException>(() =>
            images.UploadAsync(ImageOwnerType.Farm, seed.Farm1.Id, new MemoryStream(big), "big.jpg", null));
        Assert.Equal(0, await host.Db.ImageFiles.CountAsync());
    }

    [Fact]
    public async Task Deleting_a_zone_removes_its_images_and_files()
    {
        using var host = new TestHost();
        var seed = await host.SeedAsync();
        host.User.UserId = seed.Farmer1.Id;
        var images = host.Get<IImageService>();

        var zone = new Zone { FarmId = seed.Farm1.Id, Name = "Zone trống", AreaM2 = 10 };
        host.Db.Zones.Add(zone);
        await host.Db.SaveChangesAsync();

        var dto = await images.UploadAsync(ImageOwnerType.Zone, zone.Id, JpegStream(), "z.jpg", null);
        var path = Path.Combine(host.UploadRoot, dto.Url["/uploads/".Length..]);
        Assert.True(File.Exists(path));

        await host.Get<IZoneService>().DeleteAsync(zone.Id);

        Assert.False(await host.Db.ImageFiles.AnyAsync());
        Assert.False(File.Exists(path));
    }
}
