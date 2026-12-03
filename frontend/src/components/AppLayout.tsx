import {
  ActionIcon, AppShell, Avatar, Badge, Box, Burger, Divider, Group, Indicator, Menu, NavLink, Popover, ScrollArea, Stack,
  Text, ThemeIcon, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBell, IconCpu, IconChartBar, IconChevronDown, IconHistory, IconLayoutDashboard, IconLeaf, IconLogout, IconMoon, IconPlant2,
  IconQrcode, IconSeeding, IconSun, IconUserCircle, IconUsers,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Alert, AlertCount, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { getLabels, severityColor, timeAgo } from '../lib/format';
import { useRealtimeStatus } from '../realtime/RealtimeProvider';
import { LanguageSwitch } from './LanguageSwitch';

interface Item { to: string; label: string; icon: ReactNode; badge?: number; end?: boolean }

export function Logo({ compact }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <Group gap={10} wrap="nowrap">
      <ThemeIcon size={34} radius="md" variant="gradient" gradient={{ from: 'leaf.6', to: 'teal.6', deg: 135 }}>
        <IconPlant2 size={20} />
      </ThemeIcon>
      <Box>
        <Text fw={800} fz="lg" lh={1.1}>Smart Farm</Text>
        {!compact && <Text fz={11} c="dimmed" lh={1.1}>{t('common.tagline')}</Text>}
      </Box>
    </Group>
  );
}

export default function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { user, canManage, isAdmin, logout } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const location = useLocation();
  const navigate = useNavigate();
  const status = useRealtimeStatus();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const alertCount = useQuery({ queryKey: ['alerts', 'count'], queryFn: () => api.get<AlertCount>('/api/alerts/unresolved-count'), refetchInterval: 60_000 });

  const main: Item[] = [
    { to: '/', label: t('nav.overview'), icon: <IconLayoutDashboard size={19} />, end: true },
    { to: '/farms', label: t('nav.farms'), icon: <IconPlant2 size={19} /> },
    { to: '/seasons', label: t('nav.seasons'), icon: <IconSeeding size={19} /> },
    { to: '/harvests', label: t('nav.harvests'), icon: <IconQrcode size={19} /> },
    { to: '/alerts', label: t('nav.alerts'), icon: <IconBell size={19} />, badge: alertCount.data?.total },
    { to: '/reports', label: t('nav.reports'), icon: <IconChartBar size={19} /> },
    { to: '/crops', label: t('nav.crops'), icon: <IconLeaf size={19} /> },
    { to: '/simulator', label: t('nav.simulator'), icon: <IconCpu size={19} /> },
  ];
  const admin: Item[] = [
    ...(canManage ? [{ to: '/audit', label: t('nav.audit'), icon: <IconHistory size={19} /> }] : []),
    ...(isAdmin ? [{ to: '/users', label: t('nav.users'), icon: <IconUsers size={19} /> }] : []),
  ];
  const isActive = (i: Item) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to));
  const renderItem = (i: Item) => (
    <NavLink
      key={i.to} component={Link} to={i.to} label={i.label} leftSection={i.icon} active={isActive(i)} onClick={close}
      variant="light" style={{ borderRadius: 8 }} fw={500}
      rightSection={i.badge ? <Badge size="sm" color="red" variant="filled" circle={i.badge < 10}>{i.badge}</Badge> : undefined}
    />
  );

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding={{ base: 'md', sm: 'lg' }}
    >
      <AppShell.Header px="md">
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label={t('nav.openMenu')} />
            <Box hiddenFrom="md"><Logo compact /></Box>
          </Group>
          <Group gap={6} wrap="nowrap">
            <Tooltip label={status === 'connected' ? t('nav.realtimeOn') : status === 'connecting' ? t('nav.realtimeConnecting') : t('nav.realtimeOff')}>
              <Badge
                variant="dot" size="lg" color={status === 'connected' ? 'leaf' : status === 'connecting' ? 'yellow' : 'red'}
                visibleFrom="sm"
              >
                {status === 'connected' ? t('nav.online') : status === 'connecting' ? t('nav.connecting') : t('nav.offline')}
              </Badge>
            </Tooltip>
            <AlertBell count={alertCount.data?.total ?? 0} />
            <LanguageSwitch />
            <Tooltip label={scheme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}>
              <ActionIcon variant="default" size="lg" radius="md" aria-label={t('nav.toggleTheme')}
                onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
                {scheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
              </ActionIcon>
            </Tooltip>
            <Menu position="bottom-end" width={220} shadow="md">
              <Menu.Target>
                <UnstyledButton aria-label={t('nav.account')}>
                  <Group gap={8} wrap="nowrap">
                    <Avatar color="leaf" radius="xl" size={34}>{user?.fullName.split(' ').pop()?.[0]}</Avatar>
                    <Box visibleFrom="sm" style={{ lineHeight: 1.15 }}>
                      <Text fz="sm" fw={600}>{user?.fullName}</Text>
                      <Text fz="xs" c="dimmed">{L.roleLabel[user?.role ?? '']}</Text>
                    </Box>
                    <IconChevronDown size={14} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user?.email}</Menu.Label>
                <Menu.Item leftSection={<IconUserCircle size={16} />} onClick={() => navigate('/profile')}>{t('nav.profile')}</Menu.Item>
                <Menu.Divider />
                <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={() => void logout()}>{t('nav.logout')}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <Box px="xs" pt={4} pb="md" visibleFrom="md"><Logo /></Box>
        <AppShell.Section grow component={ScrollArea}>
          <Stack gap={2}>
            {main.map(renderItem)}
            {admin.length > 0 && (
              <>
                <Divider my="sm" label={t('nav.adminGroup')} labelPosition="left" />
                {admin.map(renderItem)}
              </>
            )}
          </Stack>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main bg="var(--mantine-color-body)">
        <Box maw={1320} mx="auto">
          <Outlet />
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}

function AlertBell({ count }: { count: number }) {
  const [opened, { toggle, close }] = useDisclosure();
  const { t } = useI18n();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ['alerts', 'bell'], enabled: opened,
    queryFn: () => api.get<Paged<Alert>>('/api/alerts', { isResolved: false, pageSize: 6 }),
  });
  return (
    <Popover width={340} position="bottom-end" shadow="md" opened={opened} onChange={(o) => !o && close()}>
      <Popover.Target>
        <Indicator label={count > 99 ? '99+' : count} size={16} color="red" disabled={count === 0} offset={4}>
          <ActionIcon variant="default" size="lg" radius="md" onClick={toggle} aria-label={t('nav.alerts')}>
            <IconBell size={18} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <Group justify="space-between" px="md" py="sm">
          <Text fw={600}>{t('nav.unresolvedAlerts')}</Text>
          <Badge color={count ? 'red' : 'gray'}>{count}</Badge>
        </Group>
        <Divider />
        <ScrollArea.Autosize mah={360}>
          {q.isPending ? <Text p="md" c="dimmed" fz="sm">{t('common.loading')}</Text> : (q.data?.items.length ?? 0) === 0 ? (
            <Text p="md" c="dimmed" fz="sm">{t('nav.noAlerts')}</Text>
          ) : q.data!.items.map((a) => (
            <UnstyledButton key={a.id} w="100%" px="md" py="sm" onClick={() => { close(); navigate(`/alerts?id=${a.id}`); }}
              style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
              <Group gap="xs" wrap="nowrap" align="flex-start">
                <Badge color={severityColor[a.severity]} size="xs" mt={3}>{a.severity === 'Critical' ? '!' : '•'}</Badge>
                <Box style={{ minWidth: 0 }}>
                  <Text fz="sm" fw={600} lineClamp={1}>{a.title}</Text>
                  <Text fz="xs" c="dimmed" lineClamp={2}>{a.message}</Text>
                  <Text fz={11} c="dimmed" mt={2}>{timeAgo(a.createdAt)}</Text>
                </Box>
              </Group>
            </UnstyledButton>
          ))}
        </ScrollArea.Autosize>
        <UnstyledButton w="100%" p="sm" ta="center" onClick={() => { close(); navigate('/alerts'); }}>
          <Text fz="sm" c="leaf" fw={500}>{t('nav.viewAllAlerts')}</Text>
        </UnstyledButton>
      </Popover.Dropdown>
    </Popover>
  );
}
