using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>
/// File dùng chung cho ảnh và tài liệu, gắn vào nông trại, khu vực, giống cây, vụ mùa,
/// nhật ký canh tác, thu hoạch hoặc người dùng. Quyền với file giống quyền với đối tượng chứa file.
/// </summary>
[ApiController]
[Route("api/files")]
[Produces("application/json")]
public class FilesController(IFileService files) : ControllerBase
{
    /// <summary>Giới hạn kích thước request (dung lượng thật được kiểm tra theo cấu hình mục Uploads)</summary>
    private const long MaxRequestBytes = 60L * 1024 * 1024;

    /// <summary>Danh sách file của một đối tượng (mới nhất trước); lọc theo kind=Image / Document</summary>
    [HttpGet]
    public async Task<ActionResult<List<FileDto>>> List([FromQuery] FileOwnerType ownerType, [FromQuery] int ownerId,
        [FromQuery] FileKind? kind, CancellationToken ct) =>
        Ok(await files.ListAsync(ownerType, ownerId, kind, ct));

    /// <summary>Thông tin chi tiết một file theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<FileDto>> GetById(int id, CancellationToken ct) => Ok(await files.GetAsync(id, ct));

    /// <summary>Tải file về với tên gốc</summary>
    [HttpGet("{id:int}/download")]
    [Produces("application/octet-stream")]
    public async Task<IActionResult> Download(int id, CancellationToken ct)
    {
        var (content, file) = await files.OpenAsync(id, ct);
        return File(content, file.ContentType, file.OriginalFileName ?? $"file-{id}");
    }

    /// <summary>Tải file lên (multipart/form-data: ownerType, ownerId, file, caption)</summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    public async Task<ActionResult<FileDto>> Upload([FromForm] UploadFileForm form, CancellationToken ct)
    {
        await using var stream = form.File.OpenReadStream();
        var file = await files.UploadAsync(form.OwnerType, form.OwnerId, stream, form.File.FileName, form.Caption, ct);
        return CreatedAtAction(nameof(GetById), new { id = file.Id }, file);
    }

    /// <summary>Sửa chú thích file</summary>
    [HttpPatch("{id:int}")]
    public async Task<ActionResult<FileDto>> UpdateCaption(int id, UpdateFileCaptionDto dto, CancellationToken ct) =>
        Ok(await files.UpdateCaptionAsync(id, dto.Caption, ct));

    /// <summary>Xóa file khỏi hệ thống và ổ đĩa</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await files.DeleteAsync(id, ct);
        return NoContent();
    }
}
