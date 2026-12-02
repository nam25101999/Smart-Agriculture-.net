import { BarChart } from '@mantine/charts';
import { Badge, Button, Card, Grid, Group, Select, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import { IconFileSpreadsheet, IconFileTypePdf } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { ProductionReport } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, QueryView, StatCard } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtMoney, fmtMoneyShort, fmtNumber, getLabels, seasonStatusColor } from '../lib/format';
import { notifyError } from '../lib/notify';
import { toOptions, useFarms } from '../lib/queries';

export default function ReportsPage() {
  const { canManage } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState<string | null>(null);
  const [farmId, setFarmId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'excel' | 'pdf'>('');
  const farms = useFarms();
  const ownerFarms = (farms.data?.items ?? []).filter((f) => canManage || f.myRole === 'Owner');
  const params = { year, month: month ?? undefined, farmId: farmId ?? undefined };
  const q = useQuery({ queryKey: ['report', year, month, farmId], queryFn: () => api.get<ProductionReport>('/api/reports/production', params) });

  async function download(kind: 'excel' | 'pdf') {
    setBusy(kind);
    try {
      saveBlob(await api.blob(`/api/reports/production/${kind}`, params),
        `report-${year}${month ? `-${month.padStart(2, '0')}` : ''}.${kind === 'excel' ? 'xlsx' : 'pdf'}`);
    } catch (e) { notifyError(e); } finally { setBusy(''); }
  }

  return (
    <>
      <PageHeader title={t('reports.title')} description={t('reports.desc')}
        actions={
          <>
            <Button variant="default" leftSection={<IconFileSpreadsheet size={16} color="var(--mantine-color-green-7)" />} loading={busy === 'excel'} onClick={() => download('excel')}>{t('reports.excel')}</Button>
            <Button leftSection={<IconFileTypePdf size={16} />} loading={busy === 'pdf'} onClick={() => download('pdf')}>{t('reports.pdf')}</Button>
          </>
        } />
      <Group mb="lg" gap="sm">
        <Select value={year} onChange={(v) => v && setYear(v)} w={130}
          data={Array.from({ length: 6 }, (_, i) => String(now.getFullYear() - i)).map((y) => ({ value: y, label: `${t('common.year')} ${y}` }))} />
        <Select placeholder={t('common.allYear')} clearable value={month} onChange={setMonth} w={140}
          data={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${t('common.month')} ${i + 1}` }))} />
        <Select placeholder={t('common.allOwnerFarms')} clearable value={farmId} onChange={setFarmId} w={260}
          data={toOptions(ownerFarms, (f) => f.name, (f) => f.id)} />
      </Group>
      <QueryView query={q} loaderHeight={320}>
        {(r) => (
          <Stack gap="lg">
            <SimpleGrid cols={{ base: 2, md: 4 }}>
              <StatCard label={t('seasons.yield')} value={`${fmtNumber(r.totals.harvestKg, 1)} kg`} hint={t('seasons.harvestCountHint', { n: r.totals.harvestCount })} />
              <StatCard label={t('seasons.revenue')} value={fmtMoneyShort(r.totals.revenue)} color="grape" />
              <StatCard label={t('seasons.cost')} value={fmtMoneyShort(r.totals.cost)} hint={t('reports.activityCount', { n: r.totals.activityCount })} color="orange" />
              <StatCard label={t('seasons.profit')} value={fmtMoneyShort(r.totals.profit)} color={r.totals.profit < 0 ? 'red' : 'leaf'}
                hint={r.totals.profitMarginPercent != null ? t('reports.profitMargin', { p: fmtNumber(r.totals.profitMarginPercent, 1) }) : undefined} />
            </SimpleGrid>
            {!month && (
              <Card>
                <Text fw={600} mb="md">{t('reports.byMonth')}</Text>
                <BarChart h={300} dataKey="m" withLegend legendProps={{ verticalAlign: 'bottom', height: 36 }}
                  data={r.byMonth.map((x) => ({ m: `${lang === 'en' ? 'M' : 'T'}${x.month}`, revenue: x.revenue, cost: x.cost, profit: x.profit }))}
                  series={[
                    { name: 'revenue', label: t('seasons.revenue'), color: 'leaf.6' },
                    { name: 'cost', label: t('seasons.cost'), color: 'orange.5' },
                    { name: 'profit', label: t('seasons.profit'), color: 'blue.6' },
                  ]}
                  valueFormatter={fmtMoneyShort} gridAxis="y" tickLine="none" barProps={{ radius: [4, 4, 0, 0] }} />
              </Card>
            )}
            <Grid gap="md">
              <Grid.Col span={{ base: 12, lg: 8 }}>
                <Card h="100%">
                  <Text fw={600} mb="md">{t('reports.bySeason')}</Text>
                  {r.bySeason.length === 0 ? <EmptyState title={t('reports.noData')} /> : (
                    <Table.ScrollContainer minWidth={600}>
                      <Table>
                        <Table.Thead><Table.Tr><Table.Th>{t('reports.colSeason')}</Table.Th><Table.Th>{t('zones.statusCol')}</Table.Th><Table.Th ta="right">{t('seasons.yield')}</Table.Th><Table.Th ta="right">{t('seasons.revenue')}</Table.Th><Table.Th ta="right">{t('seasons.profit')}</Table.Th></Table.Tr></Table.Thead>
                        <Table.Tbody>
                          {r.bySeason.map((s) => (
                            <Table.Tr key={s.seasonId}>
                              <Table.Td><Text fw={600} fz="sm">{s.seasonCode}</Text><Text fz="xs" c="dimmed">{s.cropName} · {s.zoneName}</Text></Table.Td>
                              <Table.Td><Badge color={seasonStatusColor[s.status]}>{L.seasonStatusLabel[s.status]}</Badge></Table.Td>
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
                  <Text fw={600} mb="md">{t('reports.costByActivity')}</Text>
                  {r.costByActivity.length === 0 ? <EmptyState title={t('reports.noCost')} /> : (
                    <Stack gap="xs">
                      {r.costByActivity.map((c) => (
                        <Group key={c.activityType} justify="space-between" wrap="nowrap">
                          <Text fz="sm">{L.activityLabel[c.activityType] ?? c.label} <Text span c="dimmed" fz="xs">× {c.count}</Text></Text>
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
