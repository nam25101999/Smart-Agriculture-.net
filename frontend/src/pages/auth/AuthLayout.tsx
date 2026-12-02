import { Anchor, Box, Center, Group, List, Paper, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconChartBar, IconCloudRain, IconDeviceDesktopAnalytics, IconQrcode } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/AppLayout';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useI18n } from '../../i18n/I18nContext';

/** Bố cục 2 cột cho các trang đăng nhập / quên mật khẩu */
export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing={0} mih="100vh">
      <Box
        visibleFrom="md" p={48}
        style={{ background: 'linear-gradient(150deg, var(--mantine-color-leaf-8), var(--mantine-color-teal-9))', color: 'white' }}
      >
        <Stack h="100%" justify="space-between">
          <Anchor component={Link} to="/" underline="never" c="white" style={{ width: 'fit-content' }}>
            <Group gap={10}>
              <ThemeIcon size={40} radius="md" color="white" variant="white"><Text fz={22}>🌱</Text></ThemeIcon>
              <Text fw={800} fz={22}>Smart Farm</Text>
            </Group>
          </Anchor>
          <Stack gap="lg" maw={460}>
            <Title order={1} fz={36} lh={1.2}>{t('auth.heroTitle')}</Title>
            <List spacing="md" size="md" center icon={null}>
              <Feature icon={<IconDeviceDesktopAnalytics size={18} />} text={t('auth.feature1')} />
              <Feature icon={<IconCloudRain size={18} />} text={t('auth.feature2')} />
              <Feature icon={<IconChartBar size={18} />} text={t('auth.feature3')} />
              <Feature icon={<IconQrcode size={18} />} text={t('auth.feature4')} />
            </List>
          </Stack>
          <Text fz="sm" opacity={0.75}>© {new Date().getFullYear()} Smart Farm</Text>
        </Stack>
      </Box>
      <Center p="md" bg="var(--mantine-color-body)">
        <Paper w="100%" maw={420} p={{ base: 'lg', sm: 36 }} radius="lg" withBorder shadow="sm">
          <Group justify="space-between" align="center" mb="md">
            <Box hiddenFrom="md">
              <Anchor component={Link} to="/" underline="never" c="inherit" style={{ display: 'inline-block' }}>
                <Logo />
              </Anchor>
            </Box>
            <Box visibleFrom="md" />
            <LanguageSwitch />
          </Group>
          <Title order={2} fz={24}>{title}</Title>
          {subtitle && <Text c="dimmed" fz="sm" mt={4}>{subtitle}</Text>}
          <Box mt="lg">{children}</Box>
        </Paper>
      </Center>
    </SimpleGrid>
  );
}

function Feature({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <List.Item icon={<ThemeIcon color="white" variant="light" size={32} radius="md" style={{ color: 'white', background: 'rgba(255,255,255,.15)' }}>{icon}</ThemeIcon>}>
      <Text c="white" opacity={0.95}>{text}</Text>
    </List.Item>
  );
}
