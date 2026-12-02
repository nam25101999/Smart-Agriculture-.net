import {
  Alert, Anchor, Box, Breadcrumbs, Center, Group, Loader, Pagination, Paper, Stack, Text, ThemeIcon, Title,
  type MantineColor,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertTriangle, IconInbox } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { getFormatLang } from '../lib/format';
import { errorMessage } from '../lib/notify';

export function PageHeader({ title, description, actions, crumbs }: {
  title: ReactNode; description?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[];
}) {
  return (
    <Stack gap={6} mb="lg">
      {crumbs && crumbs.length > 0 && (
        <Breadcrumbs separatorMargin={6} fz="sm">
          {crumbs.map((c) => (c.to ? <Anchor key={c.label} component={Link} to={c.to} fz="sm">{c.label}</Anchor> : <Text key={c.label} fz="sm" c="dimmed">{c.label}</Text>))}
        </Breadcrumbs>
      )}
      <Group justify="space-between" align="flex-end" gap="sm" wrap="wrap">
        <Box style={{ minWidth: 0 }}>
          <Title order={2} fz={{ base: 22, sm: 26 }}>{title}</Title>
          {description && <Text c="dimmed" fz="sm" mt={2}>{description}</Text>}
        </Box>
        {actions && <Group gap="xs">{actions}</Group>}
      </Group>
    </Stack>
  );
}

export function StatCard({ label, value, hint, icon, color = 'leaf' }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; color?: MantineColor;
}) {
  return (
    <Paper withBorder p={{ base: 'sm', sm: 'md' }} radius="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
        <Box style={{ minWidth: 0 }}>
          <Text c="dimmed" fz="xs" fw={600} tt="uppercase" lts={0.4}>{label}</Text>
          <Text fz={{ base: 20, sm: 26 }} fw={700} lh={1.2} mt={4} style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Text>
          {hint && <Text c="dimmed" fz="xs" mt={2}>{hint}</Text>}
        </Box>
        {icon && <ThemeIcon variant="light" color={color} size={42} radius="md" visibleFrom="sm">{icon}</ThemeIcon>}
      </Group>
    </Paper>
  );
}

export function Loading({ h = 160 }: { h?: number }) {
  return <Center h={h}><Loader type="dots" /></Center>;
}

export function ErrorAlert({ error }: { error: unknown }) {
  const { t } = useI18n();
  return <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />} title={t('common.loadErrorTitle')}>{errorMessage(error)}</Alert>;
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <Stack align="center" gap={6} py="xl" px="md" ta="center">
      <ThemeIcon variant="light" color="gray" size={52} radius="xl">{icon ?? <IconInbox size={26} />}</ThemeIcon>
      <Text fw={600} mt={4}>{title}</Text>
      {description && <Text c="dimmed" fz="sm" maw={420}>{description}</Text>}
      {action && <Box mt="xs">{action}</Box>}
    </Stack>
  );
}

/** Bọc trạng thái truy vấn: đang tải / lỗi / có dữ liệu */
export function QueryView<T>({ query, children, loaderHeight }: {
  query: { isPending: boolean; isError: boolean; error: unknown; data: T | undefined };
  children: (data: T) => ReactNode; loaderHeight?: number;
}) {
  if (query.isPending) return <Loading h={loaderHeight} />;
  if (query.isError) return <ErrorAlert error={query.error} />;
  return <>{children(query.data as T)}</>;
}

export function Pager({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  if (total <= 1) return null;
  return <Group justify="center" mt="md"><Pagination value={page} total={total} onChange={onChange} size="sm" /></Group>;
}

/** Hộp thoại xác nhận xóa */
export function confirmDelete(what: string, onConfirm: () => void, extra?: string) {
  const en = getFormatLang() === 'en';
  modals.openConfirmModal({
    title: en ? 'Confirm delete' : 'Xác nhận xóa',
    children: (
      <Text fz="sm">
        {en ? 'Are you sure you want to delete ' : 'Bạn chắc chắn muốn xóa '}
        <b>{what}</b>?{extra ? ` ${extra}` : ''} {en ? 'This action cannot be undone.' : 'Thao tác này không thể hoàn tác.'}
      </Text>
    ),
    labels: { confirm: en ? 'Delete' : 'Xóa', cancel: en ? 'Cancel' : 'Hủy' },
    confirmProps: { color: 'red' },
    onConfirm,
  });
}

export function confirmAction(title: string, message: ReactNode, confirm: string, onConfirm: () => void, color = 'leaf') {
  const en = getFormatLang() === 'en';
  modals.openConfirmModal({
    title,
    children: <Text fz="sm">{message}</Text>,
    labels: { confirm, cancel: en ? 'Cancel' : 'Hủy' },
    confirmProps: { color },
    onConfirm,
  });
}
