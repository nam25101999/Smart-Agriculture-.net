import { Badge, Button, Card, Group, Progress, Select, Table, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { Paged, PlantingSeason } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { EmptyState, PageHeader, Pager, QueryView } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { fmtDate, fmtNumber, getLabels, seasonStatusColor } from '../../lib/format';
import { toOptions, useCrops, useFarms, useZones } from '../../lib/queries';
import { SeasonForm } from './SeasonForms';

export function seasonProgress(s: PlantingSeason) {
  if (s.status === 'Completed') return 100;
  if (!s.expectedHarvestDate) return 0;
  const total = dayjs(s.expectedHarvestDate).diff(s.startDate, 'day');
  return total > 0 ? Math.min(100, Math.max(0, (dayjs().diff(s.startDate, 'day') / total) * 100)) : 0;
}

export default function SeasonsPage() {
  const { canManage } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const navigate = useNavigate();
  const [opened, { open, close }] = useDisclosure();
  const [farmId, setFarmId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const farms = useFarms();
  const canCreateSeason = canManage || (farms.data?.items ?? []).some((f) => f.myRole === 'Owner');
  const zones = useZones();
  const crops = useCrops();
  const q = useQuery({
    queryKey: ['seasons', farmId, status, page],
    queryFn: () => api.get<Paged<PlantingSeason>>('/api/planting-seasons', { farmId: farmId ?? undefined, status: status ?? undefined, page, pageSize: 15 }),
  });
  const zoneName = (id: number) => zones.data?.items.find((z) => z.id === id)?.name ?? `#${id}`;
  const cropName = (id: number) => crops.data?.find((c) => c.id === id)?.name ?? `#${id}`;

  return (
    <>
      <PageHeader title={t('seasons.title')} description={t('seasons.desc')}
        actions={canCreateSeason && <Button leftSection={<IconPlus size={16} />} onClick={open}>{t('seasons.create')}</Button>} />
      <Group mb="md" gap="sm">
        <Select placeholder={t('common.allFarms')} clearable value={farmId} onChange={(v) => { setFarmId(v); setPage(1); }}
          data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} w={220} />
        <Select placeholder={t('seasons.allStatuses')} clearable value={status} onChange={(v) => { setStatus(v); setPage(1); }} data={L.seasonStatusOptions} w={200} />
      </Group>
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? (
            <EmptyState title={t('seasons.empty')} description={t('seasons.emptyDesc')}
              action={canCreateSeason && <Button onClick={open} leftSection={<IconPlus size={16} />}>{t('seasons.create')}</Button>} />
          ) : (
            <>
              <Table.ScrollContainer minWidth={760}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">{t('seasons.colCode')}</Table.Th><Table.Th>{t('seasons.colCropZone')}</Table.Th><Table.Th>{t('seasons.colStatus')}</Table.Th><Table.Th w={200}>{t('seasons.colProgress')}</Table.Th><Table.Th ta="right" pr="lg">{t('seasons.colYield')}</Table.Th></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((s) => (
                      <Table.Tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/seasons/${s.id}`)}>
                        <Table.Td pl="lg"><Text component={Link} to={`/seasons/${s.id}`} fw={600} c="leaf" onClick={(e) => e.stopPropagation()}>{s.seasonCode}</Text></Table.Td>
                        <Table.Td><Text fw={500}>{cropName(s.cropId)}</Text><Text fz="xs" c="dimmed">{zoneName(s.zoneId)}</Text></Table.Td>
                        <Table.Td><Badge color={seasonStatusColor[s.status]}>{L.seasonStatusLabel[s.status]}</Badge></Table.Td>
                        <Table.Td>
                          <Progress value={seasonProgress(s)} size="sm" radius="xl" />
                          <Text fz="xs" c="dimmed" mt={4}>{fmtDate(s.startDate)} → {fmtDate(s.actualHarvestDate ?? s.expectedHarvestDate)}</Text>
                        </Table.Td>
                        <Table.Td ta="right" pr="lg" className="tabular">
                          <Text fw={600}>{fmtNumber(s.actualYieldKg, 1)}</Text>
                          <Text fz="xs" c="dimmed">/ {fmtNumber(s.estimatedYieldKg)} {t('seasons.estimatedSuffix')}</Text>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              <Group justify="center" pb="md"><Pager page={page} total={data.totalPages} onChange={setPage} /></Group>
            </>
          )}
        </QueryView>
      </Card>
      <SeasonForm opened={opened} onClose={close} onSaved={(s) => navigate(`/seasons/${s.id}`)} />
    </>
  );
}
