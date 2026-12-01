using DemoDotNet.DTOs;
using DemoDotNet.Entities;
using DemoDotNet.Services;
using Microsoft.AspNetCore.Mvc;

namespace DemoDotNet.Controllers;

/// <summary>
/// Tải ảnh lên và gắn vào nông trại, khu vực, giống cây, vụ mùa, nhật ký canh tác, thu hoạch hoặc ảnh đại diện.
/// Quyền với ảnh giống quyền với đối tượng chứa ảnh.
/// </summary>
[ApiController]
[Route("api/images")]
[Produces("application/json")]
public class ImagesController(IImageService images) : ControllerBase
{
    /// <summary>Giới hạn kích thước request (dung lượng ảnh thật được kiểm tra theo cấu hình Uploads:MaxFileSizeMB)</summary>
    private const long MaxRequestBytes = 50L * 1024 * 1024;

    /// <summary>Danh sách ảnh của một đối tượng (mới nhất trước)</summary>
    [HttpGet]
    public async Task<ActionResult<List<ImageDto>>> List([FromQuery] ImageOwnerType ownerType, [FromQuery] int ownerId,
        CancellationToken ct) =>
        Ok(await images.ListAsync(ownerType, ownerId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ImageDto>> GetById(int id, CancellationToken ct) => Ok(await images.GetAsync(id, ct));

    /// <summary>Tải ảnh lên (multipart/form-data: ownerType, ownerId, file, caption)</summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    public async Task<ActionResult<ImageDto>> Upload([FromForm] UploadImageForm form, CancellationToken ct)
    {
        await using var stream = form.File.OpenReadStream();
        var image = await images.UploadAsync(form.OwnerType, form.OwnerId, stream, form.File.FileName, form.Caption, ct);
        return CreatedAtAction(nameof(GetById), new { id = image.Id }, image);
    }

    /// <summary>Sửa chú thích ảnh</summary>
    [HttpPatch("{id:int}")]
    public async Task<ActionResult<ImageDto>> UpdateCaption(int id, UpdateImageCaptionDto dto, CancellationToken ct) =>
        Ok(await images.UpdateCaptionAsync(id, dto.Caption, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await images.DeleteAsync(id, ct);
        return NoContent();
    }
}
