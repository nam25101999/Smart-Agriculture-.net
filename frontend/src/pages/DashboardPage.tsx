import { BarChart } from '@mantine/charts';
import { Anchor, Badge, Card, Grid, Group, Progress, SimpleGrid, Stack, Text } from '@mantine/core';
import {
  IconAlertTriangle, IconBolt, IconCash, IconDeviceDesktopAnalytics, IconDroplet, IconPlant, IconScale, IconTrendingUp,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { HarvestReport, Overview } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, QueryView, StatCard } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtDate, fmtMoneyShort, fmtNumber, getLabels, severityColor, timeAgo } from '../lib/format';

export default function DashboardPage() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const overview = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/dashboard/overview'), refetchInterval: 60_000 });
  const from = dayjs().subtract(11, 'month').startOf('month').toISOString();
  const report = useQuery({ queryKey: ['harvest-report', from], queryFn: () => api.get<HarvestReport>('/api/dashboard/harvest-report', { from }) });
  const hour = new Date().getHours();
  const greet = hour < 11 ? t('dash.morning') : hour < 14 ? t('dash.noon') : hour < 18 ? t('dash.afternoon') : t('dash.evening');

  return (
    <>
      <PageHeader title={`${greet}, ${user?.fullName.split(' ').pop()} 👋`} description={`${t('dash.today')} ${dayjs().format('dddd, DD/MM/YYYY')}`} />
      <QueryView query={overview} loaderHeight={320}>
        {(o) => {
          const profit = o.revenueThisMonth - o.costThisMonth;
          const a = o.unresolvedAlerts;
          return (
            <Stack gap="lg">
              <SimpleGrid cols={{ base: 2, lg: 4 }} spacing={{ base: 'xs', sm: 'md' }}>
                <StatCard label={t('dash.onlineDevices')} value={`${o.onlineDevices}/${o.deviceCount}`}
                  hint={o.offlineDevices ? t('dash.offlineCount', { n: o.offlineDevices }) : t('dash.allOnline')}
                  icon={<IconDeviceDesktopAnalytics size={22} />} color={o.offlineDevices ? 'orange' : 'leaf'} />
                <StatCard label={t('dash.unresolvedAlerts')} value={a.total}
                  hint={a.total ? t('dash.alertSummary', { c: a.critical, w: a.warning }) : t('dash.noAlertHint')}
                  icon={<IconAlertTriangle size={22} />} color={a.critical ? 'red' : a.total ? 'orange' : 'leaf'} />
                <StatCard label={t('dash.irrigationToday')} value={t('dash.runsCount', { n: o.irrigationRunsToday })} hint={t('dash.litersWater', { n: fmtNumber(o.waterUsedLitersToday) })}
                  icon={<IconDroplet size={22} />} color="blue" />
                <StatCard label={t('dash.activeActuators')} value={o.activeActuators} hint={t('dash.actuatorsHint')} icon={<IconBolt size={22} />} color="yellow" />
                <StatCard label={t('dash.activeSeasons')} value={o.activeSeasons} hint={t('dash.farmsZonesHint', { f: o.farmCount, z: o.zoneCount })}
                  icon={<IconPlant size={22} />} />
                <StatCard label={t('dash.harvestThisMonth')} value={`${fmtNumber(o.harvestKgThisMonth, 1)} kg`} icon={<IconScale size={22} />} color="teal" />
                <StatCard label={t('dash.revenueThisMonth')}
                  value={o.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(o.revenueThisMonth)}
                  hint={o.canViewFinance === false ? t('common.ownerOnlyHint') : t('dash.costHint', { v: fmtMoneyShort(o.costThisMonth) })}
                  icon={<IconCash size={22} />} color="grape" />
                <StatCard label={t('dash.profitThisMonth')}
                  value={o.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(profit)}
                  hint={o.canViewFinance === false ? t('common.ownerOnlyHint') : undefined}
                  icon={<IconTrendingUp size={22} />} color={o.canViewFinance === false ? 'gray' : profit < 0 ? 'red' : 'leaf'} />
              </SimpleGrid>

              <Card>
                <Group justify="space-between" mb="md">
                  <Text fw={600}>{t('dash.chartTitle')}</Text>
                  <Anchor component={Link} to="/reports" fz="sm">{t('dash.viewReport')}</Anchor>
                </Group>
                <QueryView query={report} loaderHeight={260}>
                  {(r) => r.byMonth.length === 0 ? (
                    <EmptyState title={t('dash.noHarvestData')} description={t('dash.noHarvestDesc')} />
                  ) : (
                    <BarChart
                      h={260} dataKey="month" withLegend legendProps={{ verticalAlign: 'bottom', height: 36 }}
                      data={last12Months(r, lang)}
                      series={[{ name: 'revenue', label: t('dash.revenueSeries'), color: 'leaf.6' }]}
                      valueFormatter={(v) => fmtMoneyShort(v)} gridAxis="y" tickLine="none" barProps={{ radius: [6, 6, 0, 0] }}
                    />
                  )}
                </QueryView>
              </Card>

              <Grid gap="md">
                <Grid.Col span={{ base: 12, md: 7 }}>
                  <Card h="100%">
                    <Group justify="space-between" mb="sm">
                      <Text fw={600}>{t('dash.recentAlerts')}</Text>
                      <Anchor component={Link} to="/alerts" fz="sm">{t('dash.viewAll')}</Anchor>
                    </Group>
                    {o.recentAlerts.length === 0 ? <EmptyState title={t('dash.noAlertHint')} description={t('dash.allSafe')} /> : (
                      <Stack gap={0}>
                        {o.recentAlerts.map((al, i) => (
                          <Group key={al.id} gap="sm" wrap="nowrap" align="flex-start" py="sm"
                            style={{ borderTop: i ? '1px solid var(--mantine-color-default-border)' : undefined }}>
                            <Badge color={severityColor[al.severity]} miw={78}>{L.severityLabel[al.severity]}</Badge>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <Text fw={600} fz="sm">{al.title}</Text>
                              <Text c="dimmed" fz="sm" lineClamp={2}>{al.message}</Text>
                            </div>
                            <Text c="dimmed" fz="xs" style={{ whiteSpace: 'nowrap' }}>{timeAgo(al.createdAt)}</Text>
                          </Group>
                        ))}
                      </Stack>
                    )}
                  </Card>
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 5 }}>
                  <Card h="100%">
                    <Group justify="space-between" mb="sm">
                      <Text fw={600}>{t('dash.upcomingHarvests')}</Text>
                      <Anchor component={Link} to="/seasons" fz="sm">{t('nav.seasons')}</Anchor>
                    </Group>
                    {o.upcomingHarvests.length === 0 ? <EmptyState title={t('dash.noActiveSeasons')} /> : (
                      <Stack gap="md">
                        {o.upcomingHarvests.map((s) => (
                          <Anchor key={s.seasonId} component={Link} to={`/seasons/${s.seasonId}`} underline="never" c="inherit">
                            <Group justify="space-between" mb={6} wrap="nowrap">
                              <Text fw={600} fz="sm" truncate>{s.cropName} <Text span c="dimmed" fw={400}>· {s.zoneName}</Text></Text>
                              <Badge color={s.daysToHarvest != null && s.daysToHarvest < 0 ? 'red' : 'leaf'} variant="light">
                                {s.daysToHarvest == null ? '–' : s.daysToHarvest >= 0 ? t('dash.daysLeft', { n: s.daysToHarvest }) : t('dash.daysLate', { n: -s.daysToHarvest })}
                              </Badge>
                            </Group>
                            <Progress value={s.progressPercent} size="md" radius="xl" />
                            <Text c="dimmed" fz="xs" mt={4}>{s.seasonCode} · {t('dash.expectedPrefix')} {fmtDate(s.expectedHarvestDate)}</Text>
                          </Anchor>
                        ))}
                      </Stack>
                    )}
                  </Card>
                </Grid.Col>
              </Grid>
            </Stack>
          );
        }}
      </QueryView>
    </>
  );
}

/** Đủ 12 tháng gần nhất (tháng không có thu hoạch = 0) để biểu đồ không bị lệch */
function last12Months(r: HarvestReport, lang: 'vi' | 'en') {
  return Array.from({ length: 12 }, (_, i) => {
    const d = dayjs().subtract(11 - i, 'month');
    const m = r.byMonth.find((x) => x.year === d.year() && x.month === d.month() + 1);
    const label = lang === 'en' ? d.format('MMM YY') : `T${d.month() + 1}/${String(d.year()).slice(2)}`;
    return { month: label, revenue: m?.revenue ?? 0, kg: m?.quantityKg ?? 0 };
  });
}
