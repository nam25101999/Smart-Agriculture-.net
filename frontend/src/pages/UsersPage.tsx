import {
  ActionIcon, Avatar, Badge, Button, Card, Group, Modal, PasswordInput, Select, SimpleGrid, Stack, Switch, Table, Text, TextInput, Tooltip,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { IconEdit, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import type { Paged, Role, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { confirmDelete, EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { fmtDateTime, roleLabel, roleOptions, timeAgo } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { passwordRule } from './auth/ResetPasswordPage';

const roleColor: Record<string, string> = { Admin: 'red', Manager: 'blue', Farmer: 'leaf' };

export default function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const [role, setRole] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<User | null | undefined>(undefined);
  const q = useQuery({
    queryKey: ['users', debounced, role, page],
    queryFn: () => api.get<Paged<User>>('/api/users', { search: debounced || undefined, role: role ?? undefined, page, pageSize: 20 }),
  });
  const remove = useMutation({
    mutationFn: (u: User) => api.del(`/api/users/${u.id}`),
    onSuccess: () => notifySuccess('Đã xóa người dùng'), onError: (e) => notifyError(e),
    onSettled: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  return (
    <>
      <PageHeader title="Người dùng" description="Tạo tài khoản, phân quyền và khóa / mở khóa người dùng"
        actions={<Button leftSection={<IconPlus size={16} />} onClick={() => setEditing(null)}>Thêm người dùng</Button>} />
      <Group mb="md" gap="sm">
        <TextInput placeholder="Tìm theo tên, email, SĐT…" leftSection={<IconSearch size={16} />} w={300}
          value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} />
        <Select placeholder="Mọi vai trò" clearable value={role} onChange={(v) => { setRole(v); setPage(1); }} data={roleOptions} w={160} />
      </Group>
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? <EmptyState title="Không có người dùng phù hợp" /> : (
            <>
              <Table.ScrollContainer minWidth={760}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">Người dùng</Table.Th><Table.Th>Vai trò</Table.Th><Table.Th>Trạng thái</Table.Th><Table.Th>Đăng nhập gần nhất</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((u) => (
                      <Table.Tr key={u.id}>
                        <Table.Td pl="lg">
                          <Group gap="sm" wrap="nowrap">
                            <Avatar color={roleColor[u.role]} radius="xl">{u.fullName.split(' ').pop()?.[0]}</Avatar>
                            <div><Text fw={600} fz="sm">{u.fullName}{u.id === me?.id && <Text span c="dimmed" fw={400}> (bạn)</Text>}</Text><Text fz="xs" c="dimmed">{u.email}{u.phoneNumber ? ` · ${u.phoneNumber}` : ''}</Text></div>
                          </Group>
                        </Table.Td>
                        <Table.Td><Badge color={roleColor[u.role]}>{roleLabel[u.role]}</Badge></Table.Td>
                        <Table.Td>{u.isActive ? <Badge color="leaf" variant="dot">Hoạt động</Badge> : <Badge color="gray" variant="dot">Đã khóa</Badge>}</Table.Td>
                        <Table.Td><Text fz="sm" title={fmtDateTime(u.lastLoginAt)}>{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Chưa đăng nhập'}</Text></Table.Td>
                        <Table.Td pr="lg">
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Tooltip label="Sửa"><ActionIcon variant="subtle" onClick={() => setEditing(u)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon></Tooltip>
                            {u.id !== me?.id && <Tooltip label="Xóa"><ActionIcon variant="subtle" color="red" aria-label="Xóa"
                              onClick={() => confirmDelete(u.fullName, () => remove.mutate(u), 'Nông trại của người này sẽ không còn chủ sở hữu.')}><IconTrash size={17} /></ActionIcon></Tooltip>}
                          </Group>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              <Group justify="center" pb="md"><Pager page={page} total={data.totalPages} onChange={setPage} /></Group>
            </>
          )}
        </QueryView>
      </Card>
      {editing !== undefined && <UserForm user={editing ?? undefined} isSelf={editing?.id === me?.id} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function UserForm({ user, isSelf, onClose }: { user?: User; isSelf: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      fullName: user?.fullName ?? '', email: user?.email ?? '', phoneNumber: user?.phoneNumber ?? '',
      role: (user?.role ?? 'Farmer') as Role, isActive: user?.isActive ?? true, password: '',
    },
    validate: {
      fullName: (v) => (v.trim() ? null : 'Nhập họ tên'),
      email: (v) => (user || /^\S+@\S+\.\S+$/.test(v.trim()) ? null : 'Email không hợp lệ'),
      password: (v) => (!user || v ? passwordRule(v) : null),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => user
      ? api.put(`/api/users/${user.id}`, {
          fullName: v.fullName.trim(), phoneNumber: v.phoneNumber || null, role: v.role, isActive: isSelf ? undefined : v.isActive, newPassword: v.password || null,
        })
      : api.post('/api/users', { fullName: v.fullName.trim(), email: v.email.trim(), phoneNumber: v.phoneNumber || null, role: v.role, password: v.password }),
    onSuccess: () => { notifySuccess(user ? 'Đã lưu người dùng' : 'Đã tạo tài khoản'); void qc.invalidateQueries({ queryKey: ['users'] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened onClose={onClose} title={user ? `Sửa ${user.fullName}` : 'Thêm người dùng'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Họ và tên" required data-autofocus {...form.getInputProps('fullName')} />
          <TextInput label="Email" required disabled={!!user} {...form.getInputProps('email')} />
          <SimpleGrid cols={2}>
            <TextInput label="Số điện thoại" {...form.getInputProps('phoneNumber')} />
            <Select label="Vai trò" data={roleOptions} disabled={isSelf} {...form.getInputProps('role')} />
          </SimpleGrid>
          <PasswordInput label={user ? 'Đặt mật khẩu mới' : 'Mật khẩu'} required={!user} placeholder={user ? 'Để trống nếu không đổi' : undefined}
            description="8–100 ký tự, gồm cả chữ và số" autoComplete="new-password" {...form.getInputProps('password')} />
          {user && !isSelf && <Switch label="Cho phép đăng nhập (tắt để khóa tài khoản)" {...form.getInputProps('isActive', { type: 'checkbox' })} />}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
