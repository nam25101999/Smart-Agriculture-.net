import {
  ActionIcon, AppShell, Avatar, Badge, Box, Burger, Divider, Group, Indicator, Menu, NavLink, Popover, ScrollArea, Stack,
  Text, ThemeIcon, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBell, IconChartBar, IconChevronDown, IconHistory, IconLayoutDashboard, IconLeaf, IconLogout, IconMoon, IconPlant2,
  IconQrcode, IconSeeding, IconSun, IconUserCircle, IconUsers,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Alert, AlertCount, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { roleLabel, severityColor, timeAgo } from '../lib/format';
import { useRealtimeStatus } from '../realtime/RealtimeProvider';

interface Item { to: string; label: string; icon: ReactNode; badge?: number; end?: boolean }

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Group gap={10} wrap="nowrap">
      <ThemeIcon size={34} radius="md" variant="gradient" gradient={{ from: 'leaf.6', to: 'teal.6', deg: 135 }}>
        <IconPlant2 size={20} />
      </ThemeIcon>
      <Box>
        <Text fw={800} fz="lg" lh={1.1}>Smart Farm</Text>
        {!compact && <Text fz={11} c="dimmed" lh={1.1}>Nông nghiệp thông minh</Text>}
      </Box>
    </Group>
  );
}

export default function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { user, canManage, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const status = useRealtimeStatus();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const alertCount = useQuery({ queryKey: ['alerts', 'count'], queryFn: () => api.get<AlertCount>('/api/alerts/unresolved-count'), refetchInterval: 60_000 });

  const main: Item[] = [
    { to: '/', label: 'Tổng quan', icon: <IconLayoutDashboard size={19} />, end: true },
    { to: '/farms', label: 'Nông trại', icon: <IconPlant2 size={19} /> },
    { to: '/seasons', label: 'Vụ mùa', icon: <IconSeeding size={19} /> },
    { to: '/harvests', label: 'Thu hoạch & QR', icon: <IconQrcode size={19} /> },
    { to: '/alerts', label: 'Cảnh báo', icon: <IconBell size={19} />, badge: alertCount.data?.total },
    { to: '/reports', label: 'Báo cáo', icon: <IconChartBar size={19} /> },
    { to: '/crops', label: 'Danh mục cây trồng', icon: <IconLeaf size={19} /> },
  ];
  const admin: Item[] = [
    ...(canManage ? [{ to: '/audit', label: 'Nhật ký thao tác', icon: <IconHistory size={19} /> }] : []),
    ...(isAdmin ? [{ to: '/users', label: 'Người dùng', icon: <IconUsers size={19} /> }] : []),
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
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label="Mở menu" />
            <Box hiddenFrom="md"><Logo compact /></Box>
          </Group>
          <Group gap={6} wrap="nowrap">
            <Tooltip label={status === 'connected' ? 'Đang nhận dữ liệu trực tiếp' : status === 'connecting' ? 'Đang kết nối…' : 'Mất kết nối realtime'}>
              <Badge
                variant="dot" size="lg" color={status === 'connected' ? 'leaf' : status === 'connecting' ? 'yellow' : 'red'}
                visibleFrom="sm"
              >
                {status === 'connected' ? 'Trực tuyến' : status === 'connecting' ? 'Đang kết nối' : 'Ngoại tuyến'}
              </Badge>
            </Tooltip>
            <AlertBell count={alertCount.data?.total ?? 0} />
            <Tooltip label={scheme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}>
              <ActionIcon variant="default" size="lg" radius="md" aria-label="Đổi giao diện sáng / tối"
                onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
                {scheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
              </ActionIcon>
            </Tooltip>
            <Menu position="bottom-end" width={220} shadow="md">
              <Menu.Target>
                <UnstyledButton aria-label="Tài khoản">
                  <Group gap={8} wrap="nowrap">
                    <Avatar color="leaf" radius="xl" size={34}>{user?.fullName.split(' ').pop()?.[0]}</Avatar>
                    <Box visibleFrom="sm" style={{ lineHeight: 1.15 }}>
                      <Text fz="sm" fw={600}>{user?.fullName}</Text>
                      <Text fz="xs" c="dimmed">{roleLabel[user?.role ?? '']}</Text>
                    </Box>
                    <IconChevronDown size={14} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user?.email}</Menu.Label>
                <Menu.Item leftSection={<IconUserCircle size={16} />} onClick={() => navigate('/profile')}>Hồ sơ & bảo mật</Menu.Item>
                <Menu.Divider />
                <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={() => void logout()}>Đăng xuất</Menu.Item>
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
                <Divider my="sm" label="Quản trị" labelPosition="left" />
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
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ['alerts', 'bell'], enabled: opened,
    queryFn: () => api.get<Paged<Alert>>('/api/alerts', { isResolved: false, pageSize: 6 }),
  });
  return (
    <Popover width={340} position="bottom-end" shadow="md" opened={opened} onChange={(o) => !o && close()}>
      <Popover.Target>
        <Indicator label={count > 99 ? '99+' : count} size={16} color="red" disabled={count === 0} offset={4}>
          <ActionIcon variant="default" size="lg" radius="md" onClick={toggle} aria-label="Cảnh báo">
            <IconBell size={18} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <Group justify="space-between" px="md" py="sm">
          <Text fw={600}>Cảnh báo chưa xử lý</Text>
          <Badge color={count ? 'red' : 'gray'}>{count}</Badge>
        </Group>
        <Divider />
        <ScrollArea.Autosize mah={360}>
          {q.isPending ? <Text p="md" c="dimmed" fz="sm">Đang tải…</Text> : (q.data?.items.length ?? 0) === 0 ? (
            <Text p="md" c="dimmed" fz="sm">Không có cảnh báo nào 🎉</Text>
          ) : q.data!.items.map((a) => (
            <UnstyledButton key={a.id} w="100%" px="md" py="sm" onClick={() => { close(); navigate('/alerts'); }}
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
          <Text fz="sm" c="leaf" fw={500}>Xem tất cả cảnh báo</Text>
        </UnstyledButton>
      </Popover.Dropdown>
    </Popover>
  );
}
