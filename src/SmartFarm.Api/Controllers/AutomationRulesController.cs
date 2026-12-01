using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace SmartFarm.Api.Controllers;

/// <summary>Luật tự động hóa: NẾU chỉ số cảm biến vượt ngưỡng THÌ bật/tắt thiết bị</summary>
[ApiController]
[Route("api/automation-rules")]
[Produces("application/json")]
public class AutomationRulesController(IAutomationRuleService rules) : ControllerBase
{
    /// <summary>Danh sách luật tự động hóa có phân trang (lọc theo khu vực, trạng thái bật/tắt)</summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<AutomationRule>>> GetAll([FromQuery] AutomationRuleQuery query, CancellationToken ct) =>
        Ok(await rules.GetPagedAsync(query, ct));

    /// <summary>Chi tiết một luật tự động hóa theo ID</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<AutomationRule>> GetById(int id, CancellationToken ct) => Ok(await rules.GetByIdAsync(id, ct));

    /// <summary>Tạo luật tự động hóa mới (NẾU chỉ số cảm biến &lt;op&gt; ngưỡng THÌ bật/tắt thiết bị)</summary>
    [HttpPost]
    public async Task<ActionResult<AutomationRule>> Create(CreateAutomationRuleDto dto, CancellationToken ct)
    {
        var rule = await rules.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = rule.Id }, rule);
    }

    /// <summary>Cập nhật luật tự động hóa</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AutomationRule>> Update(int id, CreateAutomationRuleDto dto, CancellationToken ct) =>
        Ok(await rules.UpdateAsync(id, dto, ct));

    /// <summary>Kích hoạt luật tự động hóa</summary>
    [HttpPost("{id:int}/enable")]
    public async Task<ActionResult<AutomationRule>> Enable(int id, CancellationToken ct) => Ok(await rules.SetEnabledAsync(id, true, ct));

    /// <summary>Tạm tắt luật tự động hóa</summary>
    [HttpPost("{id:int}/disable")]
    public async Task<ActionResult<AutomationRule>> Disable(int id, CancellationToken ct) => Ok(await rules.SetEnabledAsync(id, false, ct));

    /// <summary>Xóa luật tự động hóa</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await rules.DeleteAsync(id, ct);
        return NoContent();
    }
}
