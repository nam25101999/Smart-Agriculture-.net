import { Badge, Button, Card, Grid, Group, PasswordInput, Select, Stack, Switch, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconBrandTelegram, IconSend } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { AlertSeverity, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, QueryView } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtDateTime, getLabels } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { passwordRule } from './auth/ResetPasswordPage';

export default function ProfilePage() {
  const { t } = useI18n();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<User>('/api/auth/me') });
  return (
    <>
      <PageHeader title={t('profile.title')} description={t('profile.desc')} />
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
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const form = useForm({
    initialValues: { fullName: user.fullName, phoneNumber: user.phoneNumber ?? '' },
    validate: { fullName: (v) => (v.trim() ? null : t('auth.enterFullName')) },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.put<User>(`/api/users/${user.id}`, { fullName: v.fullName.trim(), phoneNumber: v.phoneNumber || null }),
    onSuccess: (u) => { updateUser(u); notifySuccess(t('profile.savedMsg')); },
    onError: (e) => notifyError(e),
  });
  return (
    <Card h="100%">
      <Group justify="space-between" mb="md"><Text fw={600}>{t('profile.personalInfo')}</Text><Badge>{L.roleLabel[user.role]}</Badge></Group>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label={t('auth.email')} value={user.email} disabled />
          <TextInput label={t('auth.fullName')} {...form.getInputProps('fullName')} />
          <TextInput label={t('auth.phone')} {...form.getInputProps('phoneNumber')} />
          <Text fz="xs" c="dimmed">{t('profile.joinedAt', { created: fmtDateTime(user.createdAt), last: fmtDateTime(user.lastLoginAt) })}</Text>
          <Group justify="flex-end"><Button type="submit" loading={save.isPending}>{t('common.save')}</Button></Group>
        </Stack>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const { t } = useI18n();
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirm: '' },
    validate: {
      currentPassword: (v) => (v ? null : t('profile.enterCurrentPassword')),
      newPassword: passwordRule,
      confirm: (v, f) => (v === f.newPassword ? null : t('auth.passwordMismatch')),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.post('/api/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => { notifySuccess(t('profile.passwordChanged')); form.reset(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Card h="100%">
      <Text fw={600} mb="md">{t('profile.changePassword')}</Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <PasswordInput label={t('profile.currentPassword')} autoComplete="current-password" {...form.getInputProps('currentPassword')} />
          <PasswordInput label={t('auth.newPassword')} autoComplete="new-password" description={t('auth.passwordRule')} {...form.getInputProps('newPassword')} />
          <PasswordInput label={t('auth.confirmPassword')} autoComplete="new-password" {...form.getInputProps('confirm')} />
          <Group justify="flex-end"><Button type="submit" loading={save.isPending}>{t('profile.changePassword')}</Button></Group>
        </Stack>
      </form>
    </Card>
  );
}

function NotificationCard({ user }: { user: User }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const form = useForm({
    initialValues: {
      notifyByEmail: user.notifyByEmail ?? true, telegramChatId: user.telegramChatId ?? '',
      notifyMinSeverity: (user.notifyMinSeverity ?? 'Warning') as AlertSeverity,
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => api.put('/api/auth/me/notifications', { ...v, telegramChatId: v.telegramChatId.trim() || null }),
    onSuccess: () => notifySuccess(t('profile.settingsSaved')), onError: (e) => notifyError(e),
  });
  const test = useMutation({
    mutationFn: () => api.post<string[]>('/api/auth/me/notifications/test'),
    onSuccess: (channels) => notifySuccess(channels?.length ? t('profile.testSent', { channels: channels.join(', ') }) : t('profile.testNone')),
    onError: (e) => notifyError(e, t('profile.testFailed')),
  });
  return (
    <Card>
      <Text fw={600}>{t('profile.receiveAlerts')}</Text>
      <Text fz="sm" c="dimmed" mb="md">{t('profile.receiveAlertsDesc')}</Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Switch label={t('profile.sendEmailTo', { email: user.email })} {...form.getInputProps('notifyByEmail', { type: 'checkbox' })} />
          <TextInput label="Telegram Chat ID" leftSection={<IconBrandTelegram size={16} />} placeholder="vd. 123456789" maw={360}
            description={t('profile.telegramDesc')} {...form.getInputProps('telegramChatId')} />
          <Select label={t('profile.minSeverity')} data={L.severityOptions} maw={240} {...form.getInputProps('notifyMinSeverity')} />
          <Group justify="flex-end">
            <Button variant="default" leftSection={<IconSend size={16} />} loading={test.isPending} onClick={() => test.mutate()}>{t('profile.sendTest')}</Button>
            <Button type="submit" loading={save.isPending}>{t('profile.saveSettings')}</Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}
