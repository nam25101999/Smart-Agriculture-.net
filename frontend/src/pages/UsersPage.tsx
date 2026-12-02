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
import { useI18n } from '../i18n/I18nContext';
import { fmtDateTime, getLabels, timeAgo } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { passwordRule } from './auth/ResetPasswordPage';

const roleColor: Record<string, string> = { Admin: 'red', Manager: 'blue', Farmer: 'leaf' };

export default function UsersPage() {
  const { user: me } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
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
    onSuccess: () => notifySuccess(t('users.deletedMsg')), onError: (e) => notifyError(e),
    onSettled: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  return (
    <>
      <PageHeader title={t('users.title')} description={t('users.desc')}
        actions={<Button leftSection={<IconPlus size={16} />} onClick={() => setEditing(null)}>{t('users.add')}</Button>} />
      <Group mb="md" gap="sm">
        <TextInput placeholder={t('users.searchPlaceholder')} leftSection={<IconSearch size={16} />} w={300}
          value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} />
        <Select placeholder={t('users.allRoles')} clearable value={role} onChange={(v) => { setRole(v); setPage(1); }} data={L.roleOptions} w={160} />
      </Group>
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? <EmptyState title={t('users.empty')} /> : (
            <>
              <Table.ScrollContainer minWidth={760}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">{t('users.colUser')}</Table.Th><Table.Th>{t('users.colRole')}</Table.Th><Table.Th>{t('users.colStatus')}</Table.Th><Table.Th>{t('users.colLastLogin')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((u) => (
                      <Table.Tr key={u.id}>
                        <Table.Td pl="lg">
                          <Group gap="sm" wrap="nowrap">
                            <Avatar color={roleColor[u.role]} radius="xl">{u.fullName.split(' ').pop()?.[0]}</Avatar>
                            <div><Text fw={600} fz="sm">{u.fullName}{u.id === me?.id && <Text span c="dimmed" fw={400}> {t('common.youParen')}</Text>}</Text><Text fz="xs" c="dimmed">{u.email}{u.phoneNumber ? ` · ${u.phoneNumber}` : ''}</Text></div>
                          </Group>
                        </Table.Td>
                        <Table.Td><Badge color={roleColor[u.role]}>{L.roleLabel[u.role]}</Badge></Table.Td>
                        <Table.Td>{u.isActive ? <Badge color="leaf" variant="dot">{t('common.active')}</Badge> : <Badge color="gray" variant="dot">{t('users.locked')}</Badge>}</Table.Td>
                        <Table.Td><Text fz="sm" title={fmtDateTime(u.lastLoginAt)}>{u.lastLoginAt ? timeAgo(u.lastLoginAt) : t('users.neverLoggedIn')}</Text></Table.Td>
                        <Table.Td pr="lg">
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(u)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                            {u.id !== me?.id && <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" aria-label={t('common.delete')}
                              onClick={() => confirmDelete(u.fullName, () => remove.mutate(u), t('users.deleteExtra'))}><IconTrash size={17} /></ActionIcon></Tooltip>}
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
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      fullName: user?.fullName ?? '', email: user?.email ?? '', phoneNumber: user?.phoneNumber ?? '',
      role: (user?.role ?? 'Farmer') as Role, isActive: user?.isActive ?? true, password: '',
    },
    validate: {
      fullName: (v) => (v.trim() ? null : t('auth.enterFullName')),
      email: (v) => (user || /^\S+@\S+\.\S+$/.test(v.trim()) ? null : t('auth.invalidEmail')),
      password: (v) => (!user || v ? passwordRule(v) : null),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => user
      ? api.put(`/api/users/${user.id}`, {
          fullName: v.fullName.trim(), phoneNumber: v.phoneNumber || null, role: v.role, isActive: isSelf ? undefined : v.isActive, newPassword: v.password || null,
        })
      : api.post('/api/users', { fullName: v.fullName.trim(), email: v.email.trim(), phoneNumber: v.phoneNumber || null, role: v.role, password: v.password }),
    onSuccess: () => { notifySuccess(user ? t('users.savedMsg') : t('users.createdMsg')); void qc.invalidateQueries({ queryKey: ['users'] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened onClose={onClose} title={user ? t('users.editTitle', { name: user.fullName }) : t('users.add')}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label={t('auth.fullName')} required data-autofocus {...form.getInputProps('fullName')} />
          <TextInput label={t('auth.email')} required disabled={!!user} {...form.getInputProps('email')} />
          <SimpleGrid cols={2}>
            <TextInput label={t('auth.phone')} {...form.getInputProps('phoneNumber')} />
            <Select label={t('users.role')} data={L.roleOptions} disabled={isSelf} {...form.getInputProps('role')} />
          </SimpleGrid>
          <PasswordInput label={user ? t('users.setNewPassword') : t('auth.password')} required={!user} placeholder={user ? t('users.keepPasswordHint') : undefined}
            description={t('auth.passwordRule')} autoComplete="new-password" {...form.getInputProps('password')} />
          {user && !isSelf && <Switch label={t('users.isActiveLabel')} {...form.getInputProps('isActive', { type: 'checkbox' })} />}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
