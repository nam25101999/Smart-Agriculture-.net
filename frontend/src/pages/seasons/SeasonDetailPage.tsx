import { DonutChart } from '@mantine/charts';
import {
  ActionIcon, Alert, Badge, Button, Card, Grid, Group, Menu, Progress, SimpleGrid, Stack, Table, Tabs, Text, Tooltip,
} from '@mantine/core';
import {
  IconChevronDown, IconClipboardList, IconEdit, IconFiles, IconLock, IconPlus, IconQrcode, IconScale, IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Farm, FarmActivity, HarvestRecord, Paged, PlantingSeason, SeasonStatus, SeasonSummary, Zone } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { FileGallery } from '../../components/FileGallery';
import { confirmAction, confirmDelete, EmptyState, PageHeader, QueryView, StatCard } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import {
  fmtDate, fmtMoney, fmtMoneyShort, fmtNumber, getLabels, seasonStatusColor,
} from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { useFarms } from '../../lib/queries';
import { ActivityForm, HarvestForm, QrModal, SeasonForm } from './SeasonForms';

const transitions: Record<SeasonStatus, SeasonStatus[]> = {
  Planned: ['Growing', 'Failed'], Growing: ['Harvesting', 'Completed', 'Failed'], Harvesting: ['Completed', 'Failed'], Completed: [], Failed: [],
};
const palette = ['leaf.6', 'blue.6', 'orange.6', 'grape.6', 'teal.6', 'red.6', 'yellow.6', 'gray.6'];

export default function SeasonDetailPage() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { canManage } = useAuth();
  const [editing, setEditing] = useState(false);
  const season = useQuery({ queryKey: ['season', id], queryFn: () => api.get<PlantingSeason>(`/api/planting-seasons/${id}`) });
  const summary = useQuery({ queryKey: ['season-summary', id], queryFn: () => api.get<SeasonSummary>(`/api/planting-seasons/${id}/summary`) });
  const zone = useQuery({ queryKey: ['zone', season.data?.zoneId], enabled: !!season.data, queryFn: () => api.get<Zone>(`/api/zones/${season.data!.zoneId}`) });
  const farms = useFarms();
  const farm: Farm | undefined = farms.data?.items.find((f) => f.id === zone.data?.farmId);

  const refresh = () => ['season', 'season-summary', 'seasons', 'overview'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const changeStatus = useMutation({
    mutationFn: (status: SeasonStatus) => api.patch(`/api/planting-seasons/${id}/status`, { status, actualHarvestDate: status === 'Completed' ? new Date().toISOString() : null }),
    onSuccess: () => notifySuccess(t('seasons.statusUpdated')), onError: (e) => notifyError(e), onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api.del(`/api/planting-seasons/${id}`),
    onSuccess: () => { notifySuccess(t('seasons.deletedMsg')); void qc.invalidateQueries({ queryKey: ['seasons'] }); navigate('/seasons'); },
    onError: (e) => notifyError(e),
  });

  return (
    <QueryView query={season} loaderHeight={320}>
      {(s) => {
        const isFarmOwner = canManage || (summary.data?.canViewFinance ?? farm?.myRole === 'Owner');
        const isViewer = !canManage && farm?.myRole === 'Viewer';
        const isLockedForFarmer = !canManage && (s.status === 'Completed' || s.status === 'Failed');
        const canEditFinance = summary.data?.canEditFinance ?? (isFarmOwner && !isLockedForFarmer);
        const canOperateSeason = !isViewer && !isLockedForFarmer;

        return (
          <>
            <PageHeader
              title={<Group gap="sm" component="span">{s.seasonCode}<Badge size="lg" color={seasonStatusColor[s.status]}>{L.seasonStatusLabel[s.status]}</Badge></Group>}
              crumbs={[{ label: t('seasons.title'), to: '/seasons' }, { label: s.seasonCode }]}
              description={summary.data ? `${summary.data.cropName} · ${summary.data.zoneName} · ${t('seasons.startedPrefix')} ${fmtDate(s.startDate)}` : undefined}
              actions={
                isFarmOwner && (
                  <>
                    {transitions[s.status].length > 0 && (
                      <Menu position="bottom-end">
                        <Menu.Target><Button variant="light" rightSection={<IconChevronDown size={15} />}>{t('seasons.changeStatus')}</Button></Menu.Target>
                        <Menu.Dropdown>
                          {transitions[s.status].map((st) => (
                            <Menu.Item key={st} color={st === 'Failed' ? 'red' : undefined}
                              onClick={() => confirmAction(t('seasons.changeStatusTitle'), t('seasons.changeStatusMsg', { code: s.seasonCode, status: L.seasonStatusLabel[st] }), t('common.confirmBtn'), () => changeStatus.mutate(st), st === 'Failed' ? 'red' : 'leaf')}>
                              {L.seasonStatusLabel[st]}
                            </Menu.Item>
                          ))}
                        </Menu.Dropdown>
                      </Menu>
                    )}
                    <Button variant="default" leftSection={<IconEdit size={16} />} onClick={() => setEditing(true)}>{t('common.edit')}</Button>
                    <Tooltip label={t('seasons.deleteSeason')}><ActionIcon variant="default" size="lg" color="red" aria-label={t('seasons.deleteSeason')}
                      onClick={() => confirmDelete(s.seasonCode, () => remove.mutate(), t('seasons.deleteExtra'))}><IconTrash size={17} /></ActionIcon></Tooltip>
                  </>
                )
              }
            />
            <Stack gap="lg">
              {isLockedForFarmer && (
                <Alert color="blue" variant="light" icon={<IconLock size={16} />}>
                  {t('seasons.lockedNotice')}
                </Alert>
              )}

              <QueryView query={summary}>
                {(sum) => (
                  <Grid gap="md">
                    <Grid.Col span={{ base: 12, md: 8 }}>
                      <SimpleGrid cols={{ base: 2, sm: 3 }}>
                        <StatCard label={t('seasons.revenue')} value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.revenue)}
                          hint={sum.canViewFinance === false ? t('common.ownerOnlyHint') : undefined} />
                        <StatCard label={t('seasons.cost')} value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.totalCost)} color="orange"
                          hint={sum.canViewFinance === false ? t('common.ownerOnlyHint') : undefined} />
                        <StatCard label={t('seasons.profit')} value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.profit)}
                          color={sum.canViewFinance === false ? 'gray' : sum.profit < 0 ? 'red' : 'leaf'}
                          hint={sum.canViewFinance === false ? t('common.ownerOnlyHint') : undefined} />
                        <StatCard label={t('seasons.yield')} value={`${fmtNumber(sum.actualYieldKg, 1)} kg`} hint={t('seasons.harvestCountHint', { n: sum.harvestCount })} />
                        <StatCard label={t('seasons.productivity')} value={`${fmtNumber(sum.yieldPerM2, 2)} kg/m²`} />
                        <StatCard label={sum.daysToHarvest != null && sum.daysToHarvest >= 0 ? t('seasons.daysRemaining') : t('seasons.daysElapsed')}
                          value={t('seasons.daysVal', { n: sum.daysToHarvest != null && sum.daysToHarvest >= 0 ? sum.daysToHarvest : sum.daysSinceStart })} />
                      </SimpleGrid>
                      <Card mt="md">
                        <Group justify="space-between" mb={6}>
                          <Text fw={600}>{t('seasons.achievementTitle')}</Text>
                          <Text fw={700}>{fmtNumber(sum.yieldAchievementPercent, 1)}%</Text>
                        </Group>
                        <Progress value={Math.min(100, sum.yieldAchievementPercent)} size="lg" radius="xl" />
                        <Text fz="xs" c="dimmed" mt={6}>{fmtNumber(sum.actualYieldKg, 1)} / {fmtNumber(sum.estimatedYieldKg)} kg · {t('seasons.expectedHarvestLower')} {fmtDate(sum.expectedHarvestDate)}</Text>
                      </Card>
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, md: 4 }}>
                      <Card h="100%">
                        <Text fw={600} mb="sm">{t('seasons.costBreakdown')}</Text>
                        {sum.canViewFinance === false ? (
                          <EmptyState title={t('seasons.costPrivateTitle')} description={t('seasons.costPrivateDesc')} />
                        ) : Object.keys(sum.costByActivity).length === 0 ? <EmptyState title={t('seasons.noCost')} /> : (
                          <Stack align="center">
                            <DonutChart size={150} thickness={22} withTooltip
                              data={Object.entries(sum.costByActivity).map(([k, v], i) => ({ name: L.activityLabel[k] ?? k, value: v, color: palette[i % palette.length] }))}
                              valueFormatter={(v) => fmtMoney(v)} />
                            <Stack gap={4} w="100%">
                              {Object.entries(sum.costByActivity).map(([k, v]) => (
                                <Group key={k} justify="space-between"><Text fz="sm">{L.activityLabel[k] ?? k}</Text><Text fz="sm" fw={600}>{fmtMoney(v)}</Text></Group>
                              ))}
                            </Stack>
                          </Stack>
                        )}
                      </Card>
                    </Grid.Col>
                  </Grid>
                )}
              </QueryView>

              <Tabs defaultValue="harvests" keepMounted={false}>
                <Tabs.List mb="md">
                  <Tabs.Tab value="harvests" leftSection={<IconScale size={16} />}>{t('seasons.tabHarvests')}</Tabs.Tab>
                  <Tabs.Tab value="activities" leftSection={<IconClipboardList size={16} />}>{t('seasons.tabActivities')}</Tabs.Tab>
                  <Tabs.Tab value="files" leftSection={<IconFiles size={16} />}>{t('farms.tabFiles')}</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="harvests">
                  <HarvestsTab season={s} canViewFinance={isFarmOwner} canEditRecords={canEditFinance} canCreate={canOperateSeason} canAdminOverride={canManage} />
                </Tabs.Panel>
                <Tabs.Panel value="activities">
                  <ActivitiesTab seasonId={id} canViewFinance={isFarmOwner} canEditRecords={canEditFinance} canCreate={canOperateSeason} />
                </Tabs.Panel>
                <Tabs.Panel value="files"><FileGallery ownerType="PlantingSeason" ownerId={id} readOnly={isViewer} /></Tabs.Panel>
              </Tabs>
            </Stack>
            {isFarmOwner && <SeasonForm season={s} opened={editing} onClose={() => setEditing(false)} />}
          </>
        );
      }}
    </QueryView>
  );
}

function HarvestsTab({ season, canViewFinance, canEditRecords, canCreate, canAdminOverride }: {
  season: PlantingSeason; canViewFinance: boolean; canEditRecords: boolean; canCreate: boolean; canAdminOverride: boolean;
}) {
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<HarvestRecord | null | undefined>(undefined);
  const [qr, setQr] = useState<HarvestRecord | null>(null);
  const q = useQuery({ queryKey: ['harvests', 'season', season.id], queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { plantingSeasonId: season.id, pageSize: 200 }) });
  const canHarvest = canCreate && (season.status === 'Growing' || season.status === 'Harvesting' || (canAdminOverride && season.status === 'Completed'));
  const remove = useMutation({
    mutationFn: (h: HarvestRecord) => api.del(`/api/harvest-records/${h.id}`),
    onSuccess: () => notifySuccess(t('common.deleted')), onError: (e) => notifyError(e),
    onSettled: () => ['harvests', 'season', 'season-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t('seasons.harvestList')}</Text>
        {canCreate && (
          <Tooltip label={t('seasons.harvestDisabledHint')} disabled={canHarvest}>
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!canHarvest}>{t('seasons.recordHarvest')}</Button>
          </Tooltip>
        )}
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title={t('seasons.noHarvests')} /> : (
          <Table.ScrollContainer minWidth={680}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('seasons.colDate')}</Table.Th><Table.Th ta="right">{t('seasons.colQty')}</Table.Th><Table.Th>{t('seasons.colGrade')}</Table.Th>
                  {canViewFinance && <><Table.Th ta="right">{t('seasons.colUnitPrice')}</Table.Th><Table.Th ta="right">{t('seasons.colAmount')}</Table.Th></>}
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data.items.map((h) => (
                  <Table.Tr key={h.id}>
                    <Table.Td>{fmtDate(h.harvestDate)}</Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtNumber(h.quantityKg, 2)} kg</Table.Td>
                    <Table.Td><Badge variant="default">{h.qualityGrade}</Badge></Table.Td>
                    {canViewFinance && (
                      <>
                        <Table.Td ta="right" className="tabular">{fmtMoney(h.unitPrice)}</Table.Td>
                        <Table.Td ta="right" className="tabular" fw={600}>{fmtMoney(h.quantityKg * (h.unitPrice ?? 0))}</Table.Td>
                      </>
                    )}
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Tooltip label={t('harvests.qrBtn')}><ActionIcon variant="subtle" onClick={() => setQr(h)} aria-label={t('harvests.qrBtn')}><IconQrcode size={17} /></ActionIcon></Tooltip>
                        {canEditRecords && (
                          <>
                            <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(h)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                            <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" aria-label={t('common.delete')}
                              onClick={() => confirmDelete(lang === 'en' ? `harvest on ${fmtDate(h.harvestDate)}` : `lần thu hoạch ngày ${fmtDate(h.harvestDate)}`, () => remove.mutate(h))}><IconTrash size={17} /></ActionIcon></Tooltip>
                          </>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && (
        <HarvestForm seasonId={season.id} harvest={editing ?? undefined} canEditFinance={canEditRecords} opened onClose={() => setEditing(undefined)} />
      )}
      <QrModal harvest={qr} onClose={() => setQr(null)} />
    </Card>
  );
}

function ActivitiesTab({ seasonId, canViewFinance, canEditRecords, canCreate }: {
  seasonId: number; canViewFinance: boolean; canEditRecords: boolean; canCreate: boolean;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<FarmActivity | null | undefined>(undefined);
  const q = useQuery({ queryKey: ['activities', seasonId], queryFn: () => api.get<Paged<FarmActivity>>('/api/farm-activities', { plantingSeasonId: seasonId, pageSize: 300 }) });
  const remove = useMutation({
    mutationFn: (a: FarmActivity) => api.del(`/api/farm-activities/${a.id}`),
    onSuccess: () => notifySuccess(t('common.deleted')), onError: (e) => notifyError(e),
    onSettled: () => ['activities', 'season-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t('seasons.activityList')}</Text>
        {canCreate && <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>{t('seasons.logActivity')}</Button>}
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title={t('seasons.noActivities')} description={t('seasons.noActivitiesDesc')} /> : (
          <Table.ScrollContainer minWidth={720}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('seasons.colDate')}</Table.Th><Table.Th>{t('seasons.colTask')}</Table.Th><Table.Th>{t('seasons.colMaterial')}</Table.Th>
                  {canViewFinance && <Table.Th ta="right">{t('seasons.colCost')}</Table.Th>}
                  <Table.Th>{t('seasons.colWorker')}</Table.Th>
                  {canEditRecords && <Table.Th />}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data.items.map((a) => (
                  <Table.Tr key={a.id}>
                    <Table.Td>{fmtDate(a.performedAt)}</Table.Td>
                    <Table.Td><Text fw={500}>{L.activityLabel[a.activityType]}</Text>{a.notes && <Text fz="xs" c="dimmed" lineClamp={1}>{a.notes}</Text>}</Table.Td>
                    <Table.Td>{a.material ?? '–'}{a.quantity != null && <Text span c="dimmed" fz="sm"> · {fmtNumber(a.quantity, 2)} {a.unit}</Text>}</Table.Td>
                    {canViewFinance && <Table.Td ta="right" className="tabular">{fmtMoney(a.cost)}</Table.Td>}
                    <Table.Td>{a.performedBy ?? '–'}</Table.Td>
                    {canEditRecords && (
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <ActionIcon variant="subtle" onClick={() => setEditing(a)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon>
                          <ActionIcon variant="subtle" color="red" aria-label={t('common.delete')} onClick={() => confirmDelete(L.activityLabel[a.activityType] ?? a.activityType, () => remove.mutate(a))}><IconTrash size={17} /></ActionIcon>
                        </Group>
                      </Table.Td>
                    )}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && (
        <ActivityForm seasonId={seasonId} activity={editing ?? undefined} canEditFinance={canEditRecords} opened onClose={() => setEditing(undefined)} />
      )}
    </Card>
  );
}
