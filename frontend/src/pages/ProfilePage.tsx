import { Badge, Button, Card, Grid, Group, PasswordInput, Select, Stack, Switch, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconBrandTelegram, IconSend } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { AlertSeverity, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, QueryView } from '../components/ui';
import { fmtDateTime, roleLabel, severityOptions } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { passwordRule } from './auth/ResetPasswordPage';

export default function ProfilePage() {
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<User>('/api/auth/me') });
  return (
    <>
      <PageHeader title="Hồ sơ & bảo mật" description="Thông tin cá nhân, mật khẩu và cách nhận cảnh báo" />
      <QueryView query={me}>
        {(u) => (
          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 6 }}><InfoCard user={u} /></Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}><PasswordCard /></Grid.Col>
            <Grid.Col span={12}><NotificationCard user={u} /></Grid.Col>
          </Grid>
        )}
      </QueryView>
    </>
  );
}

function InfoCard({ user }: { user: User }) {
  const { updateUser } = useAuth();
  const form = useForm({
    initialValues: { fullName: user.fullName, phoneNumber: user.phoneNumber ?? '' },
    validate: { fullName: (v) => (v.trim() ? null : 'Nhập họ tên') },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.put<User>(`/api/users/${user.id}`, { fullName: v.fullName.trim(), phoneNumber: v.phoneNumber || null }),
    onSuccess: (u) => { updateUser(u); notifySuccess('Đã lưu thông tin'); },
    onError: (e) => notifyError(e),
  });
  return (
    <Card h="100%">
      <Group justify="space-between" mb="md"><Text fw={600}>Thông tin cá nhân</Text><Badge>{roleLabel[user.role]}</Badge></Group>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Email" value={user.email} disabled />
          <TextInput label="Họ và tên" {...form.getInputProps('fullName')} />
          <TextInput label="Số điện thoại" {...form.getInputProps('phoneNumber')} />
          <Text fz="xs" c="dimmed">Tham gia {fmtDateTime(user.createdAt)} · đăng nhập gần nhất {fmtDateTime(user.lastLoginAt)}</Text>
          <Group justify="flex-end"><Button type="submit" loading={save.isPending}>Lưu</Button></Group>
        </Stack>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirm: '' },
    validate: {
      currentPassword: (v) => (v ? null : 'Nhập mật khẩu hiện tại'),
      newPassword: passwordRule,
      confirm: (v, f) => (v === f.newPassword ? null : 'Mật khẩu nhập lại không khớp'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.post('/api/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => { notifySuccess('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.'); form.reset(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Card h="100%">
      <Text fw={600} mb="md">Đổi mật khẩu</Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <PasswordInput label="Mật khẩu hiện tại" autoComplete="current-password" {...form.getInputProps('currentPassword')} />
          <PasswordInput label="Mật khẩu mới" autoComplete="new-password" description="8–100 ký tự, gồm cả chữ và số" {...form.getInputProps('newPassword')} />
          <PasswordInput label="Nhập lại mật khẩu mới" autoComplete="new-password" {...form.getInputProps('confirm')} />
          <Group justify="flex-end"><Button type="submit" loading={save.isPending}>Đổi mật khẩu</Button></Group>
        </Stack>
      </form>
    </Card>
  );
}

function NotificationCard({ user }: { user: User }) {
  const form = useForm({
    initialValues: {
      notifyByEmail: user.notifyByEmail ?? true, telegramChatId: user.telegramChatId ?? '',
      notifyMinSeverity: (user.notifyMinSeverity ?? 'Warning') as AlertSeverity,
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.put('/api/auth/me/notifications', { ...v, telegramChatId: v.telegramChatId.trim() || null }),
    onSuccess: () => notifySuccess('Đã lưu cài đặt thông báo'), onError: (e) => notifyError(e),
  });
  const test = useMutation({
    mutationFn: () => api.post<string[]>('/api/auth/me/notifications/test'),
    onSuccess: (channels) => notifySuccess(channels?.length ? `Đã gửi thử qua: ${channels.join(', ')}` : 'Chưa có kênh nào được bật / cấu hình'),
    onError: (e) => notifyError(e, 'Gửi thử thất bại'),
  });
  return (
    <Card>
      <Text fw={600}>Nhận cảnh báo</Text>
      <Text fz="sm" c="dimmed" mb="md">Hệ thống gửi cảnh báo của nông trại bạn qua email và / hoặc Telegram.</Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Switch label={`Gửi email tới ${user.email}`} {...form.getInputProps('notifyByEmail', { type: 'checkbox' })} />
          <TextInput label="Telegram Chat ID" leftSection={<IconBrandTelegram size={16} />} placeholder="vd. 123456789" maw={360}
            description="Nhắn /start cho bot của hệ thống, rồi lấy Chat ID qua @userinfobot" {...form.getInputProps('telegramChatId')} />
          <Select label="Chỉ gửi từ mức" data={severityOptions} maw={240} {...form.getInputProps('notifyMinSeverity')} />
          <Group justify="flex-end">
            <Button variant="default" leftSection={<IconSend size={16} />} loading={test.isPending} onClick={() => test.mutate()}>Gửi thử</Button>
            <Button type="submit" loading={save.isPending}>Lưu cài đặt</Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}
