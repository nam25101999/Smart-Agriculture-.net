using SmartFarm.Api.Common;
using SmartFarm.Api.DTOs;
using SmartFarm.Api.Entities;
using SmartFarm.Api.Repositories;
using Microsoft.EntityFrameworkCore;

namespace SmartFarm.Api.Services;

public interface IFarmMemberService
{
    Task<List<FarmMemberDto>> GetMembersAsync(int farmId, CancellationToken ct = default);
    Task<FarmMemberDto> AddMemberAsync(int farmId, AddFarmMemberDto dto, CancellationToken ct = default);
    Task<FarmMemberDto> UpdateRoleAsync(int farmId, int userId, UpdateFarmMemberDto dto, CancellationToken ct = default);
    Task RemoveAsync(int farmId, int userId, CancellationToken ct = default);
}

public class FarmMemberService(IUnitOfWork uow, IAccessService access, ICurrentUser currentUser) : IFarmMemberService
{
    public async Task<List<FarmMemberDto>> GetMembersAsync(int farmId, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(farmId, ct);
        var result = new List<FarmMemberDto>();

        if (farm.UserId.HasValue)
        {
            var owner = await uow.Users.QueryNoTracking()
                .Where(u => u.Id == farm.UserId.Value)
                .Select(u => new FarmMemberDto
                {
                    UserId = u.Id,
                    FullName = u.FullName,
                    Email = u.Email,
                    SystemRole = u.Role,
                    Role = FarmRole.Owner,
                    IsPrimaryOwner = true,
                    AddedAt = farm.CreatedAt
                })
                .FirstOrDefaultAsync(ct);
            if (owner != null) result.Add(owner);
        }

        var members = await uow.FarmMembers.QueryNoTracking()
            .Where(m => m.FarmId == farmId)
            .OrderByDescending(m => m.Role).ThenBy(m => m.AddedAt)
            .Select(m => new FarmMemberDto
            {
                UserId = m.UserId,
                FullName = m.User!.FullName,
                Email = m.User.Email,
                SystemRole = m.User.Role,
                Role = m.Role,
                IsPrimaryOwner = false,
                AddedAt = m.AddedAt
            })
            .ToListAsync(ct);

        result.AddRange(members);
        return result;
    }

    public async Task<FarmMemberDto> AddMemberAsync(int farmId, AddFarmMemberDto dto, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(farmId, ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);

        User? target;
        if (dto.UserId.HasValue)
        {
            target = await uow.Users.QueryNoTracking().FirstOrDefaultAsync(u => u.Id == dto.UserId.Value, ct);
        }
        else
        {
            var email = dto.Email!.Trim().ToLowerInvariant();
            target = await uow.Users.QueryNoTracking().FirstOrDefaultAsync(u => u.Email == email, ct);
        }

        if (target == null)
            throw new NotFoundException("Không tìm thấy tài khoản người dùng với thông tin đã nhập");
        if (!target.IsActive)
            throw new BadRequestException("Tài khoản này đang bị khóa, không thể thêm vào nông trại");
        if (farm.UserId == target.Id)
            throw new ConflictException("Người dùng này đã là chủ sở hữu gốc của nông trại");
        if (await uow.FarmMembers.AnyAsync(m => m.FarmId == farmId && m.UserId == target.Id, ct))
            throw new ConflictException("Người dùng này đã là thành viên của nông trại");

        var member = new FarmMember
        {
            FarmId = farmId,
            UserId = target.Id,
            Role = dto.Role,
            AddedAt = DateTime.UtcNow,
            AddedByUserId = currentUser.UserId
        };
        uow.FarmMembers.Add(member);
        await uow.SaveChangesAsync(ct);

        return new FarmMemberDto
        {
            UserId = target.Id,
            FullName = target.FullName,
            Email = target.Email,
            SystemRole = target.Role,
            Role = member.Role,
            IsPrimaryOwner = false,
            AddedAt = member.AddedAt
        };
    }

    public async Task<FarmMemberDto> UpdateRoleAsync(int farmId, int userId, UpdateFarmMemberDto dto, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(farmId, ct);
        await access.EnsureCanManageFarmAsync(farmId, ct);

        if (farm.UserId == userId)
            throw new BadRequestException("Không thể thay đổi vai trò của chủ sở hữu gốc");

        var member = await uow.FarmMembers.Query()
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.FarmId == farmId && m.UserId == userId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nông trại");

        member.Role = dto.Role;
        await uow.SaveChangesAsync(ct);

        return new FarmMemberDto
        {
            UserId = member.UserId,
            FullName = member.User!.FullName,
            Email = member.User.Email,
            SystemRole = member.User.Role,
            Role = member.Role,
            IsPrimaryOwner = false,
            AddedAt = member.AddedAt
        };
    }

    public async Task RemoveAsync(int farmId, int userId, CancellationToken ct = default)
    {
        var farm = await access.GetFarmAsync(farmId, ct);
        if (farm.UserId == userId)
            throw new BadRequestException("Không thể xóa chủ sở hữu gốc khỏi nông trại");

        if (currentUser.UserId != userId)
            await access.EnsureCanManageFarmAsync(farmId, ct);

        var member = await uow.FarmMembers.Query()
            .FirstOrDefaultAsync(m => m.FarmId == farmId && m.UserId == userId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nông trại");

        uow.FarmMembers.Remove(member);
        await uow.SaveChangesAsync(ct);
    }
}
