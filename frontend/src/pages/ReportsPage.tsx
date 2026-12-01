import { BarChart } from '@mantine/charts';
import { Badge, Button, Card, Grid, Group, Select, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import { IconFileSpreadsheet, IconFileTypePdf } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { ProductionReport } from '../api/types';
import { EmptyState, PageHeader, QueryView, StatCard } from '../components/ui';
import { fmtMoney, fmtMoneyShort, fmtNumber, seasonStatusColor, seasonStatusLabel } from '../lib/format';
import { notifyError } from '../lib/notify';
import { toOptions, useFarms } from '../lib/queries';

export default function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState<string | null>(null);
  const [farmId, setFarmId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'excel' | 'pdf'>('');
  const farms = useFarms();
  const params = { year, month: month ?? undefined, farmId: farmId ?? undefined };
  const q = useQuery({ queryKey: ['report', year, month, farmId], queryFn: () => api.get<ProductionReport>('/api/reports/production', params) });

  async function download(kind: 'excel' | 'pdf') {
    setBusy(kind);
    try {
      saveBlob(await api.blob(`/api/reports/production/${kind}`, params),
        `bao-cao-${year}${month ? `-${month.padStart(2, '0')}` : ''}.${kind === 'excel' ? 'xlsx' : 'pdf'}`);
    } catch (e) { notifyError(e); } finally { setBusy(''); }
  }

  return (
    <>
      <PageHeader title="Báo cáo sản xuất" description="Sản lượng, doanh thu, chi phí và lợi nhuận theo tháng / năm"
        actions={
          <>
            <Button variant="default" leftSection={<IconFileSpreadsheet size={16} color="var(--mantine-color-green-7)" />} loading={busy === 'excel'} onClick={() => download('excel')}>Excel</Button>
            <Button leftSection={<IconFileTypePdf size={16} />} loading={busy === 'pdf'} onClick={() => download('pdf')}>PDF</Button>
          </>
        } />
      <Group mb="lg" gap="sm">
        <Select value={year} onChange={(v) => v && setYear(v)} w={130}
          data={Array.from({ length: 6 }, (_, i) => String(now.getFullYear() - i)).map((y) => ({ value: y, label: `Năm ${y}` }))} />
        <Select placeholder="Cả năm" clearable value={month} onChange={setMonth} w={140}
          data={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Tháng ${i + 1}` }))} />
        <Select placeholder="Tất cả nông trại" clearable value={farmId} onChange={setFarmId} w={230}
          data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} />
      </Group>
      <QueryView query={q} loaderHeight={320}>
        {(r) => (
          <Stack gap="lg">
            <SimpleGrid cols={{ base: 2, md: 4 }}>
              <StatCard label="Sản lượng" value={`${fmtNumber(r.totals.harvestKg, 1)} kg`} hint={`${r.totals.harvestCount} lần thu hoạch`} />
              <StatCard label="Doanh thu" value={fmtMoneyShort(r.totals.revenue)} color="grape" />
              <StatCard label="Chi phí" value={fmtMoneyShort(r.totals.cost)} hint={`${r.totals.activityCount} công việc`} color="orange" />
              <StatCard label="Lợi nhuận" value={fmtMoneyShort(r.totals.profit)} color={r.totals.profit < 0 ? 'red' : 'leaf'}
                hint={r.totals.profitMarginPercent != null ? `Tỷ suất ${fmtNumber(r.totals.profitMarginPercent, 1)}%` : undefined} />
            </SimpleGrid>
            {!month && (
              <Card>
                <Text fw={600} mb="md">Theo tháng</Text>
                <BarChart h={300} dataKey="m" withLegend legendProps={{ verticalAlign: 'bottom', height: 36 }}
                  data={r.byMonth.map((x) => ({ m: `T${x.month}`, revenue: x.revenue, cost: x.cost, profit: x.profit }))}
                  series={[{ name: 'revenue', label: 'Doanh thu', color: 'leaf.6' }, { name: 'cost', label: 'Chi phí', color: 'orange.5' }, { name: 'profit', label: 'Lợi nhuận', color: 'blue.6' }]}
                  valueFormatter={fmtMoneyShort} gridAxis="y" tickLine="none" barProps={{ radius: [4, 4, 0, 0] }} />
              </Card>
            )}
            <Grid gap="md">
              <Grid.Col span={{ base: 12, lg: 8 }}>
                <Card h="100%">
                  <Text fw={600} mb="md">Theo vụ mùa</Text>
                  {r.bySeason.length === 0 ? <EmptyState title="Không có số liệu trong kỳ" /> : (
                    <Table.ScrollContainer minWidth={600}>
                      <Table>
                        <Table.Thead><Table.Tr><Table.Th>Vụ</Table.Th><Table.Th>Trạng thái</Table.Th><Table.Th ta="right">Sản lượng</Table.Th><Table.Th ta="right">Doanh thu</Table.Th><Table.Th ta="right">Lợi nhuận</Table.Th></Table.Tr></Table.Thead>
                        <Table.Tbody>
                          {r.bySeason.map((s) => (
                            <Table.Tr key={s.seasonId}>
                              <Table.Td><Text fw={600} fz="sm">{s.seasonCode}</Text><Text fz="xs" c="dimmed">{s.cropName} · {s.zoneName}</Text></Table.Td>
                              <Table.Td><Badge color={seasonStatusColor[s.status]}>{seasonStatusLabel[s.status]}</Badge></Table.Td>
                              <Table.Td ta="right" className="tabular">{fmtNumber(s.harvestKg, 1)} kg</Table.Td>
                              <Table.Td ta="right" className="tabular">{fmtMoney(s.revenue)}</Table.Td>
                              <Table.Td ta="right" className="tabular" c={s.profit < 0 ? 'red' : undefined} fw={600}>{fmtMoney(s.profit)}</Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </Table.ScrollContainer>
                  )}
                </Card>
              </Grid.Col>
              <Grid.Col span={{ base: 12, lg: 4 }}>
                <Card h="100%">
                  <Text fw={600} mb="md">Chi phí theo công việc</Text>
                  {r.costByActivity.length === 0 ? <EmptyState title="Không có chi phí trong kỳ" /> : (
                    <Stack gap="xs">
                      {r.costByActivity.map((c) => (
                        <Group key={c.activityType} justify="space-between" wrap="nowrap">
                          <Text fz="sm">{c.label} <Text span c="dimmed" fz="xs">× {c.count}</Text></Text>
                          <Text fz="sm" fw={600} className="tabular">{fmtMoney(c.cost)}</Text>
                        </Group>
                      ))}
                    </Stack>
                  )}
                </Card>
              </Grid.Col>
            </Grid>
          </Stack>
        )}
      </QueryView>
    </>
  );
}
