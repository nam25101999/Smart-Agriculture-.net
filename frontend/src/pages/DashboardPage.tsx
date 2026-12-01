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
import { fmtDate, fmtMoneyShort, fmtNumber, severityColor, severityLabel, timeAgo } from '../lib/format';

export default function DashboardPage() {
  const { user } = useAuth();
  const overview = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/dashboard/overview'), refetchInterval: 60_000 });
  const from = dayjs().subtract(11, 'month').startOf('month').toISOString();
  const report = useQuery({ queryKey: ['harvest-report', from], queryFn: () => api.get<HarvestReport>('/api/dashboard/harvest-report', { from }) });
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  return (
    <>
      <PageHeader title={`${greet}, ${user?.fullName.split(' ').pop()} 👋`} description={`Hôm nay ${dayjs().format('dddd, DD/MM/YYYY')}`} />
      <QueryView query={overview} loaderHeight={320}>
        {(o) => {
          const profit = o.revenueThisMonth - o.costThisMonth;
          const a = o.unresolvedAlerts;
          return (
            <Stack gap="lg">
              <SimpleGrid cols={{ base: 2, lg: 4 }} spacing={{ base: 'xs', sm: 'md' }}>
                <StatCard label="Thiết bị trực tuyến" value={`${o.onlineDevices}/${o.deviceCount}`}
                  hint={o.offlineDevices ? `${o.offlineDevices} thiết bị mất kết nối` : 'Tất cả đang hoạt động'}
                  icon={<IconDeviceDesktopAnalytics size={22} />} color={o.offlineDevices ? 'orange' : 'leaf'} />
                <StatCard label="Cảnh báo chưa xử lý" value={a.total}
                  hint={a.total ? `${a.critical} khẩn cấp · ${a.warning} cảnh báo` : 'Không có cảnh báo'}
                  icon={<IconAlertTriangle size={22} />} color={a.critical ? 'red' : a.total ? 'orange' : 'leaf'} />
                <StatCard label="Tưới hôm nay" value={`${o.irrigationRunsToday} lần`} hint={`${fmtNumber(o.waterUsedLitersToday)} lít nước`}
                  icon={<IconDroplet size={22} />} color="blue" />
                <StatCard label="Thiết bị đang chạy" value={o.activeActuators} hint="Bơm, van, quạt, đèn…" icon={<IconBolt size={22} />} color="yellow" />
                <StatCard label="Vụ đang trồng" value={o.activeSeasons} hint={`${o.farmCount} nông trại · ${o.zoneCount} khu vực`}
                  icon={<IconPlant size={22} />} />
                <StatCard label="Thu hoạch tháng này" value={`${fmtNumber(o.harvestKgThisMonth, 1)} kg`} icon={<IconScale size={22} />} color="teal" />
                <StatCard label="Doanh thu tháng" value={fmtMoneyShort(o.revenueThisMonth)} hint={`Chi phí ${fmtMoneyShort(o.costThisMonth)}`}
                  icon={<IconCash size={22} />} color="grape" />
                <StatCard label="Lợi nhuận tháng" value={fmtMoneyShort(profit)} icon={<IconTrendingUp size={22} />} color={profit < 0 ? 'red' : 'leaf'} />
              </SimpleGrid>

              <Card>
                <Group justify="space-between" mb="md">
                  <Text fw={600}>Sản lượng & doanh thu 12 tháng</Text>
                  <Anchor component={Link} to="/reports" fz="sm">Xem báo cáo</Anchor>
                </Group>
                <QueryView query={report} loaderHeight={260}>
                  {(r) => r.byMonth.length === 0 ? (
                    <EmptyState title="Chưa có dữ liệu thu hoạch" description="Biểu đồ xuất hiện khi bạn ghi nhận lần thu hoạch đầu tiên." />
                  ) : (
                    <BarChart
                      h={260} dataKey="month" withLegend legendProps={{ verticalAlign: 'bottom', height: 36 }}
                      data={last12Months(r)}
                      series={[{ name: 'revenue', label: 'Doanh thu (₫)', color: 'leaf.6' }]}
                      valueFormatter={(v) => fmtMoneyShort(v)} gridAxis="y" tickLine="none" barProps={{ radius: [6, 6, 0, 0] }}
                    />
                  )}
                </QueryView>
              </Card>

              <Grid gap="md">
                <Grid.Col span={{ base: 12, md: 7 }}>
                  <Card h="100%">
                    <Group justify="space-between" mb="sm">
                      <Text fw={600}>Cảnh báo gần đây</Text>
                      <Anchor component={Link} to="/alerts" fz="sm">Xem tất cả</Anchor>
                    </Group>
                    {o.recentAlerts.length === 0 ? <EmptyState title="Không có cảnh báo nào" description="Mọi chỉ số đang trong ngưỡng an toàn 🎉" /> : (
                      <Stack gap={0}>
                        {o.recentAlerts.map((al, i) => (
                          <Group key={al.id} gap="sm" wrap="nowrap" align="flex-start" py="sm"
                            style={{ borderTop: i ? '1px solid var(--mantine-color-default-border)' : undefined }}>
                            <Badge color={severityColor[al.severity]} miw={78}>{severityLabel[al.severity]}</Badge>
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
                      <Text fw={600}>Sắp thu hoạch</Text>
                      <Anchor component={Link} to="/seasons" fz="sm">Vụ mùa</Anchor>
                    </Group>
                    {o.upcomingHarvests.length === 0 ? <EmptyState title="Chưa có vụ đang trồng" /> : (
                      <Stack gap="md">
                        {o.upcomingHarvests.map((s) => (
                          <Anchor key={s.seasonId} component={Link} to={`/seasons/${s.seasonId}`} underline="never" c="inherit">
                            <Group justify="space-between" mb={6} wrap="nowrap">
                              <Text fw={600} fz="sm" truncate>{s.cropName} <Text span c="dimmed" fw={400}>· {s.zoneName}</Text></Text>
                              <Badge color={s.daysToHarvest != null && s.daysToHarvest < 0 ? 'red' : 'leaf'} variant="light">
                                {s.daysToHarvest == null ? '–' : s.daysToHarvest >= 0 ? `còn ${s.daysToHarvest} ngày` : `trễ ${-s.daysToHarvest} ngày`}
                              </Badge>
                            </Group>
                            <Progress value={s.progressPercent} size="md" radius="xl" />
                            <Text c="dimmed" fz="xs" mt={4}>{s.seasonCode} · dự kiến {fmtDate(s.expectedHarvestDate)}</Text>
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
function last12Months(r: HarvestReport) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = dayjs().subtract(11 - i, 'month');
    const m = r.byMonth.find((x) => x.year === d.year() && x.month === d.month() + 1);
    return { month: `T${d.month() + 1}/${String(d.year()).slice(2)}`, revenue: m?.revenue ?? 0, kg: m?.quantityKg ?? 0 };
  });
}
