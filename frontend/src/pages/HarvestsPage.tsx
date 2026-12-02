import { ActionIcon, Badge, Button, Card, Group, Modal, Select, Table, Text, Tooltip } from '@mantine/core';
import { IconDownload, IconPhoto, IconQrcode } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, saveBlob } from '../api/client';
import type { HarvestRecord, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { FileGallery } from '../components/FileGallery';
import { EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtDate, fmtMoney, fmtNumber } from '../lib/format';
import { notifyError } from '../lib/notify';
import { toOptions, useFarms, useSeasons, useZones } from '../lib/queries';
import { QrModal } from './seasons/SeasonForms';

export default function HarvestsPage() {
  const { canManage } = useAuth();
  const { t } = useI18n();
  const [farmId, setFarmId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [qr, setQr] = useState<HarvestRecord | null>(null);
  const [photos, setPhotos] = useState<HarvestRecord | null>(null);
  const farms = useFarms();
  const zones = useZones();
  const seasons = useSeasons();
  const q = useQuery({
    queryKey: ['harvests', farmId, page],
    queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { farmId: farmId ?? undefined, page, pageSize: 20 }),
  });
  const season = (id: number) => seasons.data?.items.find((s) => s.id === id);
  const farmRoleOf = (seasonId: number) => {
    const zId = season(seasonId)?.zoneId;
    const fId = zones.data?.items.find((z) => z.id === zId)?.farmId;
    return farms.data?.items.find((f) => f.id === fId)?.myRole;
  };
  const canSeeMoney = (seasonId: number) => canManage || farmRoleOf(seasonId) === 'Owner';
  const canEditPhotos = (seasonId: number) => canManage || farmRoleOf(seasonId) !== 'Viewer';

  async function exportCsv() {
    try { saveBlob(await api.blob('/api/harvest-records/export', { farmId: farmId ?? undefined }), 'harvests.csv'); }
    catch (e) { notifyError(e); }
  }

  return (
    <>
      <PageHeader title={t('harvests.title')} description={t('harvests.desc')}
        actions={<Button variant="default" leftSection={<IconDownload size={16} />} onClick={exportCsv}>{t('common.exportCsv')}</Button>} />
      <Select placeholder={t('common.allFarms')} clearable value={farmId} onChange={(v) => { setFarmId(v); setPage(1); }}
        data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} w={240} mb="md" />
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? (
            <EmptyState title={t('seasons.noHarvests')} description={t('harvests.emptyDesc')} />
          ) : (
            <>
              <Table.ScrollContainer minWidth={760}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">{t('seasons.colDate')}</Table.Th><Table.Th>{t('reports.colSeason')}</Table.Th><Table.Th ta="right">{t('seasons.colQty')}</Table.Th><Table.Th>{t('seasons.colGrade')}</Table.Th><Table.Th ta="right">{t('seasons.colAmount')}</Table.Th><Table.Th>{t('harvests.traceCode')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((h) => (
                      <Table.Tr key={h.id}>
                        <Table.Td pl="lg">{fmtDate(h.harvestDate)}</Table.Td>
                        <Table.Td><Text component={Link} to={`/seasons/${h.plantingSeasonId}`} c="leaf" fw={500}>{season(h.plantingSeasonId)?.seasonCode ?? `#${h.plantingSeasonId}`}</Text></Table.Td>
                        <Table.Td ta="right" className="tabular">{fmtNumber(h.quantityKg, 2)} kg</Table.Td>
                        <Table.Td><Badge variant="default">{h.qualityGrade}</Badge></Table.Td>
                        <Table.Td ta="right" className="tabular">
                          {canSeeMoney(h.plantingSeasonId) ? fmtMoney(h.quantityKg * (h.unitPrice ?? 0)) : <Text c="dimmed" fz="sm">{t('common.hidden')}</Text>}
                        </Table.Td>
                        <Table.Td>{h.traceCode ? <Text ff="monospace" fz="sm">{h.traceCode.toUpperCase()}</Text> : <Text c="dimmed" fz="sm">{t('harvests.traceOnOpen')}</Text>}</Table.Td>
                        <Table.Td pr="lg">
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Tooltip label={t('harvests.photosTooltip')}><ActionIcon variant="subtle" onClick={() => setPhotos(h)} aria-label={t('harvests.photosTooltip')}><IconPhoto size={17} /></ActionIcon></Tooltip>
                            <Button size="xs" variant="light" leftSection={<IconQrcode size={14} />} onClick={() => setQr(h)}>{t('harvests.qrBtn')}</Button>
                          </Group>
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
      <QrModal harvest={qr} onClose={() => setQr(null)} />
      <Modal opened={!!photos} onClose={() => setPhotos(null)} title={t('harvests.photosTitle', { date: photos ? fmtDate(photos.harvestDate) : '' })} size="xl">
        <Text fz="sm" c="dimmed" mb="md">{t('harvests.photosDesc')}</Text>
        {photos && <FileGallery ownerType="HarvestRecord" ownerId={photos.id} bare readOnly={!canEditPhotos(photos.plantingSeasonId)} />}
      </Modal>
    </>
  );
}
