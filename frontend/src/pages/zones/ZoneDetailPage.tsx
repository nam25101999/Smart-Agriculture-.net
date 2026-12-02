import {
  ActionIcon, Badge, Button, Card, Group, Menu, NumberInput, SimpleGrid, Stack, Switch, Table, Tabs, Text,
  ThemeIcon, Tooltip,
} from '@mantine/core';
import {
  IconActivity, IconBolt, IconCalendarTime, IconDots, IconDroplet, IconEdit, IconPhoto, IconPlayerPlay, IconPlus,
  IconRobot, IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Actuator, AutomationRule, Farm, IrrigationLog, IrrigationSchedule, Paged, Zone, ZoneConditions } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { FileGallery } from '../../components/FileGallery';
import { MetricGrid } from '../../components/MetricGrid';
import { SensorChart } from '../../components/SensorChart';
import { confirmDelete, EmptyState, PageHeader, QueryView } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { daysLabel, fmtDateTime, fmtNumber, fmtTime, getLabels, timeAgo } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { useActuators, useDevices } from '../../lib/queries';
import { ActuatorForm } from '../farms/DeviceForms';
import { RuleForm } from './RuleForm';
import { ScheduleForm } from './ScheduleForm';

export default function ZoneDetailPage() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const id = Number(useParams().id);
  const { canManage } = useAuth();
  const zone = useQuery({ queryKey: ['zone', id], queryFn: () => api.get<Zone>(`/api/zones/${id}`) });
  const farm = useQuery({ queryKey: ['farm', zone.data?.farmId], enabled: !!zone.data, queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`) });
  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });

  const canManageFarm = canManage || farm.data?.myRole === 'Owner';
  const canOperate = canManageFarm || farm.data?.myRole !== 'Viewer';

  return (
    <QueryView query={zone} loaderHeight={320}>
      {(z) => (
        <>
          <PageHeader
            title={z.name}
            crumbs={[{ label: t('farms.title'), to: '/farms' }, { label: farm.data?.name ?? '…', to: `/farms/${z.farmId}` }, { label: z.name }]}
            description={`${L.zoneTypeLabel[z.zoneType]} · ${fmtNumber(z.areaM2)} m²${cond.data?.currentCrop ? ` · 🌱 ${cond.data.currentCrop} (${cond.data.activeSeasonCode})` : ''}`}
          />
          <Tabs defaultValue="monitor" keepMounted={false}>
            <Tabs.List mb="lg">
              <Tabs.Tab value="monitor" leftSection={<IconActivity size={16} />}>{t('zones.tabMonitor')}</Tabs.Tab>
              <Tabs.Tab value="control" leftSection={<IconBolt size={16} />}>{t('zones.tabControl')}</Tabs.Tab>
              <Tabs.Tab value="schedules" leftSection={<IconCalendarTime size={16} />}>{t('zones.tabSchedules')}</Tabs.Tab>
              <Tabs.Tab value="rules" leftSection={<IconRobot size={16} />}>{t('zones.tabRules')}</Tabs.Tab>
              <Tabs.Tab value="photos" leftSection={<IconPhoto size={16} />}>{t('zones.tabPhotos')}</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="monitor">
              <Stack gap="lg">
                <Card>
                  <Group justify="space-between" mb="md">
                    <Text fw={600}>{t('zones.currentConditions')}</Text>
                    {cond.data?.latestReading && <Text fz="sm" c="dimmed">{t('farms.updatedAgo', { t: timeAgo(cond.data.latestReading.recordedAt) })}</Text>}
                  </Group>
                  <QueryView query={cond}>{(c) => <MetricGrid metrics={c.metrics} />}</QueryView>
                </Card>
                <SensorChart zoneId={id} />
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="control"><ControlTab zone={z} canOperate={canOperate} canManageFarm={canManageFarm} /></Tabs.Panel>
            <Tabs.Panel value="schedules"><SchedulesTab zone={z} canOperate={canOperate} /></Tabs.Panel>
            <Tabs.Panel value="rules"><RulesTab zoneId={id} canOperate={canOperate} /></Tabs.Panel>
            <Tabs.Panel value="photos"><FileGallery ownerType="Zone" ownerId={id} title={t('zones.photosTitle')} readOnly={!canOperate} /></Tabs.Panel>
          </Tabs>
        </>
      )}
    </QueryView>
  );
}

// ---------------------------------------------------------------- Điều khiển
function ControlTab({ zone, canOperate, canManageFarm }: { zone: Zone; canOperate: boolean; canManageFarm: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const actuators = useActuators(zone.id);
  const devices = useDevices({ zoneId: zone.id });
  const [editing, setEditing] = useState<Actuator | null | undefined>(undefined);
  const [minutes, setMinutes] = useState<number | string>(15);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['actuators'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); };
  const control = useMutation({
    mutationFn: ({ a, on, duration }: { a: Actuator; on: boolean; duration?: number | null }) =>
      api.post<Actuator>(`/api/actuators/${a.id}/control`, { turnOn: on, durationMinutes: on ? duration ?? undefined : undefined, reason: t('zones.controlReason') }),
    onSuccess: (a) => notifySuccess(a.isActive
      ? `${t('zones.turnedOnMsg', { name: a.name })}${a.autoOffAt ? t('zones.autoOffMsg', { t: fmtTime(a.autoOffAt) }) : ''}`
      : t('zones.turnedOffMsg', { name: a.name })),
    onError: (e) => notifyError(e, t('zones.controlFailed')),
    onSettled: refresh,
  });
  const irrigate = useMutation({
    mutationFn: () => api.post(`/api/zones/${zone.id}/irrigate`, { durationMinutes: Number(minutes) }),
    onSuccess: () => notifySuccess(t('zones.irrigateStarted', { m: minutes })),
    onError: (e) => notifyError(e, t('zones.irrigateFailed')),
    onSettled: () => { refresh(); void qc.invalidateQueries({ queryKey: ['irrigation-logs'] }); },
  });
  const remove = useMutation({
    mutationFn: (a: Actuator) => api.del(`/api/actuators/${a.id}`),
    onSuccess: () => notifySuccess(t('devices.deletedMsg')),
    onError: (e) => notifyError(e),
    onSettled: refresh,
  });

  return (
    <Stack gap="lg">
      <Card>
        <Group justify="space-between" wrap="wrap">
          <Group>
            <ThemeIcon size={44} radius="md" color="blue" variant="light"><IconDroplet size={24} /></ThemeIcon>
            <div>
              <Text fw={600}>{t('zones.irrigateNow')}</Text>
              <Text fz="sm" c="dimmed">{t('zones.irrigateDesc')}</Text>
            </div>
          </Group>
          <Group gap="xs">
            <NumberInput value={minutes} onChange={setMinutes} min={1} max={240} w={110} suffix={` ${t('common.minutes')}`} aria-label={t('common.minutes')} disabled={!canOperate} />
            <Button leftSection={<IconPlayerPlay size={16} />} loading={irrigate.isPending} disabled={!canOperate} onClick={() => irrigate.mutate()}>{t('zones.irrigateStart')}</Button>
          </Group>
        </Group>
      </Card>

      <Card>
        <Group justify="space-between" mb="md">
          <Text fw={600}>{t('zones.actuators')}</Text>
          {canManageFarm && <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>{t('common.add')}</Button>}
        </Group>
        <QueryView query={actuators}>
          {(data) => data.items.length === 0 ? (
            <EmptyState title={t('zones.noActuators')} description={t('zones.noActuatorsDesc')} />
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
              {data.items.map((a) => (
                <Card key={a.id} withBorder padding="md" radius="md"
                  style={a.isActive ? { borderColor: 'var(--mantine-color-leaf-5)', background: 'var(--mantine-color-leaf-light)' } : undefined}>
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <div style={{ minWidth: 0 }}>
                      <Text fw={600} truncate>{a.name}</Text>
                      <Text fz="xs" c="dimmed">{L.actuatorLabel[a.actuatorType]} · {t('zones.channelPin', { p: a.channelPin })}</Text>
                    </div>
                    {canOperate && (
                      <Menu position="bottom-end">
                        <Menu.Target><ActionIcon variant="subtle" color="gray" aria-label={t('common.options')}><IconDots size={16} /></ActionIcon></Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Label>{t('zones.turnOnFor')}</Menu.Label>
                          {[15, 30, 60].map((m) => <Menu.Item key={m} onClick={() => control.mutate({ a, on: true, duration: m })}>{m} {t('common.minutes')}</Menu.Item>)}
                          <Menu.Item onClick={() => control.mutate({ a, on: true, duration: null })}>{t('zones.noAutoOff')}</Menu.Item>
                          {canManageFarm && (
                            <>
                              <Menu.Divider />
                              <Menu.Item leftSection={<IconEdit size={15} />} onClick={() => setEditing(a)}>{t('common.edit')}</Menu.Item>
                              <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={() => confirmDelete(a.name, () => remove.mutate(a))}>{t('common.delete')}</Menu.Item>
                            </>
                          )}
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </Group>
                  <Group justify="space-between" mt="md">
                    {a.isActive ? <Badge color="leaf" variant="filled">{t('zones.runningStatus')}{a.autoOffAt ? ` · ${t('zones.offAt', { t: fmtTime(a.autoOffAt) })}` : ''}</Badge> : <Badge color="gray">{t('zones.stoppedStatus')}</Badge>}
                    <Switch size="lg" checked={a.isActive} aria-label={`${t('common.on')}/${t('common.off')} ${a.name}`}
                      disabled={!canOperate || (control.isPending && control.variables?.a.id === a.id)}
                      onChange={(e) => control.mutate({ a, on: e.currentTarget.checked, duration: 30 })} />
                  </Group>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </QueryView>
        <Text fz="xs" c="dimmed" mt="sm">{t('zones.switchHint')}</Text>
      </Card>
      {canManageFarm && editing !== undefined && devices.data && (
        <ActuatorForm devices={devices.data.items} actuator={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Stack>
  );
}

// ---------------------------------------------------------------- Lịch tưới
function SchedulesTab({ zone, canOperate }: { zone: Zone; canOperate: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<IrrigationSchedule | null | undefined>(undefined);
  const schedules = useQuery({ queryKey: ['schedules', zone.id], queryFn: () => api.get<Paged<IrrigationSchedule>>('/api/irrigation-schedules', { zoneId: zone.id, pageSize: 100 }) });
  const logs = useQuery({ queryKey: ['irrigation-logs', zone.id], queryFn: () => api.get<Paged<IrrigationLog>>('/api/irrigation-schedules/logs', { zoneId: zone.id, pageSize: 15 }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['schedules', zone.id] });
  const toggle = useMutation({
    mutationFn: ({ s, on }: { s: IrrigationSchedule; on: boolean }) => api.post(`/api/irrigation-schedules/${s.id}/${on ? 'enable' : 'disable'}`),
    onError: (e) => notifyError(e), onSettled: refresh,
  });
  const run = useMutation({
    mutationFn: (s: IrrigationSchedule) => api.post(`/api/irrigation-schedules/${s.id}/run`, { durationMinutes: s.durationMinutes }),
    onSuccess: () => notifySuccess(t('zones.ranNowMsg')),
    onError: (e) => notifyError(e),
    onSettled: () => qc.invalidateQueries({ queryKey: ['irrigation-logs'] }),
  });
  const remove = useMutation({
    mutationFn: (s: IrrigationSchedule) => api.del(`/api/irrigation-schedules/${s.id}`),
    onSuccess: () => notifySuccess(t('zones.scheduleDeletedMsg')), onError: (e) => notifyError(e), onSettled: refresh,
  });

  return (
    <Stack gap="lg">
      <Card>
        <Group justify="space-between" mb="md">
          <Text fw={600}>{t('zones.schedules')}</Text>
          {canOperate && <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>{t('zones.addSchedule')}</Button>}
        </Group>
        <QueryView query={schedules}>
          {(data) => data.items.length === 0 ? <EmptyState title={t('zones.noSchedules')} description={t('zones.noSchedulesDesc')} /> : (
            <Table.ScrollContainer minWidth={640}>
              <Table>
                <Table.Thead><Table.Tr><Table.Th>{t('zones.scheduleColTime')}</Table.Th><Table.Th>{t('zones.scheduleColTitle')}</Table.Th><Table.Th>{t('zones.scheduleColSkip')}</Table.Th><Table.Th>{t('zones.scheduleColLastRun')}</Table.Th><Table.Th>{t('zones.scheduleColEnabled')}</Table.Th>{canOperate && <Table.Th />}</Table.Tr></Table.Thead>
                <Table.Tbody>
                  {data.items.map((s) => (
                    <Table.Tr key={s.id}>
                      <Table.Td><Text fw={700} fz="lg" className="tabular">{s.startTime.slice(0, 5)}</Text></Table.Td>
                      <Table.Td><Text fw={600}>{s.title}</Text><Text fz="xs" c="dimmed">{daysLabel(s.daysOfWeek)} · {s.durationMinutes} {t('common.minutes')}{s.waterVolumeLiters ? ` · ${fmtNumber(s.waterVolumeLiters)} ${t('common.liters')}` : ''}</Text></Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {s.skipIfSoilMoistureAbove != null && <Badge color="leaf">{t('zones.skipSoil', { v: s.skipIfSoilMoistureAbove })}</Badge>}
                          {s.skipIfRainMm != null && <Badge color="blue">{t('zones.skipRain', { v: s.skipIfRainMm })}</Badge>}
                          {s.skipIfSoilMoistureAbove == null && s.skipIfRainMm == null && <Text fz="sm" c="dimmed">–</Text>}
                        </Group>
                      </Table.Td>
                      <Table.Td><Text fz="sm">{timeAgo(s.lastRunAt)}</Text></Table.Td>
                      <Table.Td><Switch checked={s.isEnabled} disabled={!canOperate} onChange={(e) => toggle.mutate({ s, on: e.currentTarget.checked })} aria-label={t('zones.scheduleColEnabled')} /></Table.Td>
                      {canOperate && (
                        <Table.Td>
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Tooltip label={t('zones.runNow')}><ActionIcon variant="subtle" color="blue" onClick={() => run.mutate(s)} aria-label={t('zones.runNow')}><IconPlayerPlay size={17} /></ActionIcon></Tooltip>
                            <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(s)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                            <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(s.title, () => remove.mutate(s))} aria-label={t('common.delete')}><IconTrash size={17} /></ActionIcon></Tooltip>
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
      </Card>

      <Card>
        <Text fw={600} mb="md">{t('zones.irrigationLogs')}</Text>
        <QueryView query={logs}>
          {(data) => data.items.length === 0 ? <EmptyState title={t('zones.noIrrigationLogs')} /> : (
            <Table.ScrollContainer minWidth={520}>
              <Table>
                <Table.Thead><Table.Tr><Table.Th>{t('zones.logTime')}</Table.Th><Table.Th>{t('zones.logSource')}</Table.Th><Table.Th>{t('zones.logResult')}</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {data.items.map((l) => (
                    <Table.Tr key={l.id}>
                      <Table.Td className="tabular">{fmtDateTime(l.startedAt)}</Table.Td>
                      <Table.Td><Badge variant="default">{L.sourceLabel[l.source] ?? l.source}</Badge></Table.Td>
                      <Table.Td>
                        {l.actuatorCount > 0
                          ? <Text fz="sm">{t('zones.logSummary', { m: l.durationMinutes, c: l.actuatorCount })}{l.waterVolumeLiters ? ` · ${fmtNumber(l.waterVolumeLiters)} ${t('common.liters')}` : ''}</Text>
                          : <Text fz="sm" c={l.notes?.startsWith('Thất bại') || l.notes?.startsWith('Failed') ? 'red' : 'dimmed'}>{l.notes}</Text>}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </QueryView>
      </Card>
      {canOperate && editing !== undefined && (
        <ScheduleForm zoneId={zone.id} isOpenField={zone.zoneType === 'OpenField'} schedule={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Stack>
  );
}

// ---------------------------------------------------------------- Luật tự động
function RulesTab({ zoneId, canOperate }: { zoneId: number; canOperate: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const actuators = useActuators(zoneId);
  const [editing, setEditing] = useState<AutomationRule | null | undefined>(undefined);
  const rules = useQuery({ queryKey: ['rules', zoneId], queryFn: () => api.get<Paged<AutomationRule>>('/api/automation-rules', { zoneId, pageSize: 100 }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['rules', zoneId] });
  const toggle = useMutation({
    mutationFn: ({ r, on }: { r: AutomationRule; on: boolean }) => api.post(`/api/automation-rules/${r.id}/${on ? 'enable' : 'disable'}`),
    onError: (e) => notifyError(e), onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (r: AutomationRule) => api.del(`/api/automation-rules/${r.id}`),
    onSuccess: () => notifySuccess(t('zones.ruleDeletedMsg')), onError: (e) => notifyError(e), onSettled: refresh,
  });
  const actuatorName = (id: number) => actuators.data?.items.find((a) => a.id === id)?.name ?? `#${id}`;

  return (
    <Card>
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={600}>{t('zones.rules')}</Text>
          <Text fz="xs" c="dimmed">{t('zones.rulesDesc')}</Text>
        </div>
        {canOperate && (
          <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!actuators.data?.items.length}>{t('zones.addRule')}</Button>
        )}
      </Group>
      <QueryView query={rules}>
        {(data) => data.items.length === 0 ? <EmptyState title={t('zones.noRules')} description={t('zones.noRulesDesc')} /> : (
          <Stack gap="sm">
            {data.items.map((r) => (
              <Group key={r.id} justify="space-between" wrap="nowrap" p="sm" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10 }}>
                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                  <ThemeIcon variant="light" color={r.isEnabled ? 'leaf' : 'gray'} radius="md"><IconRobot size={18} /></ThemeIcon>
                  <div style={{ minWidth: 0 }}>
                    <Text fw={600} truncate>{r.name}</Text>
                    <Text fz="sm" c="dimmed">
                      {t('zones.ruleIf', {
                        metric: L.metricLabel[r.metric]?.label.toLowerCase() ?? r.metric,
                        op: L.operatorLabel[r.operator] ?? r.operator,
                        val: r.threshold,
                        unit: L.metricLabel[r.metric]?.unit ?? '',
                        action: r.turnOn ? t('common.on').toLowerCase() : t('common.off').toLowerCase(),
                        actuator: actuatorName(r.actuatorId),
                      })}
                      {r.turnOn && r.durationMinutes ? t('zones.ruleDuration', { m: r.durationMinutes }) : ''}
                      {t('zones.ruleCooldown', { m: r.cooldownMinutes })}
                    </Text>
                    {r.lastTriggeredAt && <Text fz="xs" c="dimmed">{t('zones.ruleLastRun', { t: timeAgo(r.lastTriggeredAt) })}</Text>}
                  </div>
                </Group>
                <Group gap={4} wrap="nowrap">
                  <Switch checked={r.isEnabled} disabled={!canOperate} onChange={(e) => toggle.mutate({ r, on: e.currentTarget.checked })} aria-label={t('zones.rules')} />
                  {canOperate && (
                    <>
                      <ActionIcon variant="subtle" onClick={() => setEditing(r)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(r.name, () => remove.mutate(r))} aria-label={t('common.delete')}><IconTrash size={17} /></ActionIcon>
                    </>
                  )}
                </Group>
              </Group>
            ))}
          </Stack>
        )}
      </QueryView>
      {canOperate && editing !== undefined && actuators.data && (
        <RuleForm zoneId={zoneId} actuators={actuators.data.items} rule={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Card>
  );
}

