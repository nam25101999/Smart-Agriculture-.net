import {
  ActionIcon, Alert, Avatar, Badge, Button, Card, Group, Menu, Select, SimpleGrid, Stack, Table, Tabs, Text, TextInput, Tooltip,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import {
  IconDatabaseOff, IconDeviceDesktopAnalytics, IconDots, IconEdit, IconFiles, IconKey, IconLayoutDashboard, IconLogout, IconMapPin, IconPlus,
  IconTrash, IconUserPlus, IconUsers, IconVectorTriangle,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { DeviceCredentials, Farm, FarmMember, FarmRole, FarmSummary, IotDevice, Paged, TelemetryResetResult, Zone } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { FileGallery } from '../../components/FileGallery';
import { MetricGrid } from '../../components/MetricGrid';
import { confirmAction, confirmDelete, EmptyState, PageHeader, QueryView, StatCard } from '../../components/ui';
import { WeatherCard } from '../../components/WeatherCard';
import { useI18n } from '../../i18n/I18nContext';
import {
  deviceStatusColor, farmRoleColor, fmtDate, fmtMoneyShort, fmtNumber, getLabels, timeAgo,
} from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { useDevices } from '../../lib/queries';
import { CredentialsModal, DeviceForm } from './DeviceForms';
import { FarmForm } from './FarmForm';
import { ZoneForm } from './ZoneForm';

export default function FarmDetailPage() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, canManage } = useAuth();
  const [editOpen, edit] = useDisclosure();
  const farm = useQuery({ queryKey: ['farm', id], queryFn: () => api.get<Farm>(`/api/farms/${id}`) });

  const remove = useMutation({
    mutationFn: () => api.del(`/api/farms/${id}`),
    onSuccess: () => { notifySuccess(t('farms.deletedMsg')); void qc.invalidateQueries({ queryKey: ['farms'] }); navigate('/farms'); },
    onError: (e) => notifyError(e, t('farms.deleteError')),
  });

  return (
    <QueryView query={farm} loaderHeight={320}>
      {(f) => {
        const isOwner = canManage || f.myRole === 'Owner';
        const canOperate = isOwner || f.myRole === 'Worker';
        const canDeleteFarm = canManage || f.userId === user?.id;
        return (
          <>
            <PageHeader
              title={
                <Group gap="sm" component="span">
                  {f.name}
                  {f.myRole && f.myRole !== 'Owner' && (
                    <Badge size="md" color={farmRoleColor[f.myRole]} variant="light">{L.farmRoleLabel[f.myRole]}</Badge>
                  )}
                </Group>
              }
              crumbs={[{ label: t('farms.title'), to: '/farms' }, { label: f.name }]}
              description={<Group gap={4} component="span"><IconMapPin size={14} />{f.location} · {fmtNumber(f.areaM2)} m²</Group>}
              actions={
                isOwner && (
                  <>
                    <Button variant="default" leftSection={<IconEdit size={16} />} onClick={edit.open}>{t('common.edit')}</Button>
                    {canDeleteFarm && (
                      <Menu position="bottom-end">
                        <Menu.Target><ActionIcon variant="default" size="lg" aria-label={t('common.moreActions')}><IconDots size={18} /></ActionIcon></Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item color="red" leftSection={<IconTrash size={16} />}
                            onClick={() => confirmDelete(f.name, () => remove.mutate(), t('farms.deleteExtra'))}>{t('farms.deleteMenu')}</Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </>
                )
              }
            />
            <Tabs defaultValue="overview" keepMounted={false}>
              <Tabs.List mb="lg">
                <Tabs.Tab value="overview" leftSection={<IconLayoutDashboard size={16} />}>{t('farms.tabOverview')}</Tabs.Tab>
                <Tabs.Tab value="zones" leftSection={<IconVectorTriangle size={16} />}>{t('farms.tabZones')}</Tabs.Tab>
                <Tabs.Tab value="devices" leftSection={<IconDeviceDesktopAnalytics size={16} />}>{t('farms.tabDevices')}</Tabs.Tab>
                <Tabs.Tab value="members" leftSection={<IconUsers size={16} />}>{t('farms.tabMembers')}</Tabs.Tab>
                <Tabs.Tab value="files" leftSection={<IconFiles size={16} />}>{t('farms.tabFiles')}</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="overview"><OverviewTab farm={f} /></Tabs.Panel>
              <Tabs.Panel value="zones"><ZonesTab farmId={id} canManageFarm={isOwner} /></Tabs.Panel>
              <Tabs.Panel value="devices"><DevicesTab farmId={id} canManageFarm={isOwner} /></Tabs.Panel>
              <Tabs.Panel value="members"><MembersTab farm={f} canManageFarm={isOwner} /></Tabs.Panel>
              <Tabs.Panel value="files"><FileGallery ownerType="Farm" ownerId={id} readOnly={!canOperate} /></Tabs.Panel>
            </Tabs>
            {isOwner && <FarmForm farm={f} opened={editOpen} onClose={edit.close} />}
          </>
        );
      }}
    </QueryView>
  );
}

/** Tab tổng quan: tự tải lại khi mở tab nếu dữ liệu đã cũ (vd. vừa thêm khu vực / thiết bị) */
function OverviewTab({ farm }: { farm: Farm }) {
  const { t } = useI18n();
  const summary = useQuery({
    queryKey: ['farm-summary', farm.id], refetchInterval: 60_000, staleTime: 0,
    queryFn: () => api.get<FarmSummary>(`/api/farms/${farm.id}/summary`),
  });
  return (
    <QueryView query={summary}>
      {(s) => (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 2, md: 4 }}>
            <StatCard label={t('dash.onlineDevices')} value={`${s.onlineDeviceCount}/${s.deviceCount}`} />
            <StatCard label={t('dash.activeSeasons')} value={s.activeSeasonCount} />
            <StatCard label={t('alerts.title')} value={s.unresolvedAlertCount} color={s.unresolvedAlertCount ? 'orange' : 'leaf'} />
            <StatCard label={t('farms.totalHarvest')} value={`${fmtNumber(s.totalHarvestKg, 1)} kg`}
              hint={s.canViewFinance === false ? t('farms.revenueHidden') : fmtMoneyShort(s.totalRevenue)} />
          </SimpleGrid>
          <WeatherCard farm={farm} />
          <Text fw={600} fz="lg">{t('farms.zoneConditions')}</Text>
          {s.zones.length === 0 ? <Card><EmptyState title={t('farms.noZonesTitle')} description={t('farms.noZonesDesc')} /></Card> : (
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {s.zones.map((z) => (
                <Card key={z.zoneId} component={Link} to={`/zones/${z.zoneId}`} className="card-link">
                  <Group justify="space-between" mb={4} wrap="nowrap">
                    <Text fw={700} truncate>{z.zoneName}</Text>
                    <Group gap={6}>
                      {z.activeActuators > 0 && <Badge color="yellow">{t('farms.runningCount', { n: z.activeActuators })}</Badge>}
                      {z.unresolvedAlerts > 0 && <Badge color="orange">{t('farms.alertsCount', { n: z.unresolvedAlerts })}</Badge>}
                    </Group>
                  </Group>
                  <Text c="dimmed" fz="sm" mb="sm">
                    {z.currentCrop ? `🌱 ${z.currentCrop} · ${z.activeSeasonCode}` : t('farms.noActiveCrop')}
                    {z.latestReading && ` · ${t('farms.updatedAgo', { t: timeAgo(z.latestReading.recordedAt) })}`}
                  </Text>
                  <MetricGrid compact metrics={z.metrics.filter((m) => ['Temperature', 'Humidity', 'SoilMoisture'].includes(m.metric))} />
                </Card>
              ))}
            </SimpleGrid>
          )}
        </Stack>
      )}
    </QueryView>
  );
}

function ZonesTab({ farmId, canManageFarm }: { farmId: number; canManageFarm: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Zone | null | undefined>(undefined); // undefined = đóng, null = thêm mới
  const q = useQuery({ queryKey: ['zones', farmId], queryFn: () => api.get<Paged<Zone>>('/api/zones', { farmId, pageSize: 200 }) });
  const remove = useMutation({
    mutationFn: (z: Zone) => api.del(`/api/zones/${z.id}`),
    onSuccess: () => { notifySuccess(t('zones.deletedMsg')); ['zones', 'farm-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); },
    onError: (e) => notifyError(e, t('zones.deleteError')),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t('zones.title')}</Text>
        {canManageFarm && <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>{t('zones.add')}</Button>}
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title={t('zones.empty')} /> : (
          <Table.ScrollContainer minWidth={560}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>{t('zones.nameCol')}</Table.Th><Table.Th>{t('zones.typeCol')}</Table.Th><Table.Th ta="right">{t('zones.areaCol')}</Table.Th><Table.Th>{t('zones.soilType')}</Table.Th><Table.Th>{t('zones.statusCol')}</Table.Th>{canManageFarm && <Table.Th />}</Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((z) => (
                  <Table.Tr key={z.id}>
                    <Table.Td><Text component={Link} to={`/zones/${z.id}`} fw={600} c="leaf">{z.name}</Text></Table.Td>
                    <Table.Td>{L.zoneTypeLabel[z.zoneType]}</Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtNumber(z.areaM2)} m²</Table.Td>
                    <Table.Td>{z.soilType ?? '–'}</Table.Td>
                    <Table.Td>{z.isActive ? <Badge color="leaf">{t('common.active')}</Badge> : <Badge color="gray">{t('common.paused')}</Badge>}</Table.Td>
                    {canManageFarm && (
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(z)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                          <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" aria-label={t('common.delete')}
                            onClick={() => confirmDelete(z.name, () => remove.mutate(z))}><IconTrash size={17} /></ActionIcon></Tooltip>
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
      {canManageFarm && editing !== undefined && <ZoneForm farmId={farmId} zone={editing ?? undefined} opened onClose={() => setEditing(undefined)} />}
    </Card>
  );
}

function DevicesTab({ farmId, canManageFarm }: { farmId: number; canManageFarm: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const zones = useQuery({ queryKey: ['zones', farmId], queryFn: () => api.get<Paged<Zone>>('/api/zones', { farmId, pageSize: 200 }) });
  const devices = useDevices({ farmId });
  const [editing, setEditing] = useState<IotDevice | null | undefined>(undefined);
  const [creds, setCreds] = useState<DeviceCredentials | null>(null);
  const zoneName = (id: number) => zones.data?.items.find((z) => z.id === id)?.name ?? `#${id}`;

  const regenerate = useMutation({
    mutationFn: (d: IotDevice) => api.post<DeviceCredentials>(`/api/iot-devices/${d.id}/regenerate-key`),
    onSuccess: setCreds,
    onError: (e) => notifyError(e),
  });
  const remove = useMutation({
    mutationFn: (d: IotDevice) => api.del(`/api/iot-devices/${d.id}`),
    onSuccess: () => { notifySuccess(t('devices.deletedMsg')); void qc.invalidateQueries({ queryKey: ['devices'] }); },
    onError: (e) => notifyError(e),
  });
  const resetData = useMutation({
    mutationFn: () => api.post<TelemetryResetResult>(`/api/iot-devices/reset-data?farmId=${farmId}`),
    onSuccess: (r) => {
      notifySuccess(t('devices.resetDone', { readings: r.sensorDataDeleted, alerts: r.alertsDeleted }));
      void qc.invalidateQueries();
    },
    onError: (e) => notifyError(e),
  });

  return (
    <Card>
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={600}>{t('devices.title')}</Text>
          <Text fz="xs" c="dimmed">{t('devices.desc')}</Text>
        </div>
        {canManageFarm && (
          <Group gap="xs">
            <Button size="xs" variant="default" color="red" leftSection={<IconDatabaseOff size={14} />} loading={resetData.isPending}
              disabled={!devices.data?.items.length}
              onClick={() => confirmAction(t('devices.resetTitle'), t('devices.resetMsg'), t('devices.resetConfirm'), () => resetData.mutate(), 'red')}>
              {t('devices.reset')}
            </Button>
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!zones.data?.items.length}>{t('devices.add')}</Button>
          </Group>
        )}
      </Group>
      <QueryView query={devices}>
        {(data) => data.items.length === 0 ? (
          <EmptyState title={t('devices.empty')} description={zones.data?.items.length ? t('devices.emptyHasZones') : t('devices.emptyNoZones')} />
        ) : (
          <Table.ScrollContainer minWidth={720}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>{t('devices.colDevice')}</Table.Th><Table.Th>{t('devices.colType')}</Table.Th><Table.Th>{t('devices.colZone')}</Table.Th><Table.Th>{t('devices.colStatus')}</Table.Th><Table.Th>{t('devices.colLastPing')}</Table.Th>{canManageFarm && <Table.Th />}</Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((d) => (
                  <Table.Tr key={d.id}>
                    <Table.Td><Text fw={600}>{d.name}</Text><Text fz="xs" c="dimmed" ff="monospace">{d.deviceCode}</Text></Table.Td>
                    <Table.Td>{L.deviceTypeLabel[d.deviceType]}</Table.Td>
                    <Table.Td>{zoneName(d.zoneId)}</Table.Td>
                    <Table.Td><Badge color={deviceStatusColor[d.status]} variant="dot">{L.deviceStatusLabel[d.status]}</Badge></Table.Td>
                    <Table.Td><Text fz="sm">{timeAgo(d.lastPingAt)}</Text>{d.firmwareVersion && <Text fz="xs" c="dimmed">FW {d.firmwareVersion}</Text>}</Table.Td>
                    {canManageFarm && (
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(d)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                          <Tooltip label={t('devices.regenKeyTooltip')}><ActionIcon variant="subtle" color="orange" aria-label={t('devices.regenKeyTooltip')}
                            onClick={() => confirmAction(t('devices.regenKeyTitle'), t('devices.regenKeyMsg', { name: d.name }), t('devices.regenKeyConfirm'), () => regenerate.mutate(d), 'orange')}>
                            <IconKey size={17} /></ActionIcon></Tooltip>
                          <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" aria-label={t('common.delete')}
                            onClick={() => confirmDelete(d.name, () => remove.mutate(d), t('devices.deleteExtra'))}><IconTrash size={17} /></ActionIcon></Tooltip>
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
      {canManageFarm && editing !== undefined && zones.data && (
        <DeviceForm zones={zones.data.items} device={editing ?? undefined} opened onClose={() => setEditing(undefined)} onCreated={setCreds} />
      )}
      <CredentialsModal creds={creds} onClose={() => setCreds(null)} />
    </Card>
  );
}

/** Tab thành viên: chia sẻ nông trại cho nhiều Farmer với vai trò Owner / Worker / Viewer */
function MembersTab({ farm, canManageFarm }: { farm: Farm; canManageFarm: boolean }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ['farm-members', farm.id],
    queryFn: () => api.get<FarmMember[]>(`/api/farms/${farm.id}/members`),
  });
  const form = useForm({
    initialValues: { email: '', role: 'Worker' as FarmRole },
    validate: { email: (v) => (/\S+@\S+\.\S+/.test(v.trim()) ? null : t('auth.invalidEmail')) },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['farm-members', farm.id] });
  const add = useMutation({
    mutationFn: (v: typeof form.values) => api.post<FarmMember>(`/api/farms/${farm.id}/members`, { email: v.email.trim(), role: v.role }),
    onSuccess: (m) => { notifySuccess(t('members.addedMsg', { name: m.fullName })); form.reset(); void refresh(); },
    onError: (e) => notifyError(e),
  });
  const updateRole = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: FarmRole }) =>
      api.put(`/api/farms/${farm.id}/members/${userId}`, { role }),
    onSuccess: () => { notifySuccess(t('members.roleUpdatedMsg')); void refresh(); },
    onError: (e) => notifyError(e),
  });
  const remove = useMutation({
    mutationFn: (userId: number) => api.del(`/api/farms/${farm.id}/members/${userId}`),
    onSuccess: (_, userId) => {
      if (userId === user?.id) {
        notifySuccess(t('members.leftMsg'));
        void qc.invalidateQueries({ queryKey: ['farms'] });
        navigate('/farms');
      } else {
        notifySuccess(t('members.removedMsg'));
        void refresh();
      }
    },
    onError: (e) => notifyError(e),
  });

  return (
    <Stack gap="md">
      <Alert color="blue" variant="light">
        {t('members.guide')}
      </Alert>

      {canManageFarm && (
        <Card>
          <Text fw={600} mb="sm">{t('members.inviteTitle')}</Text>
          <form onSubmit={form.onSubmit((v) => add.mutate(v))}>
            <Group align="flex-end" wrap="wrap">
              <TextInput label={t('members.emailLabel')} placeholder={t('members.emailPlaceholder')} style={{ flex: 1, minWidth: 240 }}
                {...form.getInputProps('email')} />
              <Select label={t('members.roleLabel')} data={L.farmRoleOptions} w={210} {...form.getInputProps('role')} />
              <Button type="submit" leftSection={<IconUserPlus size={16} />} loading={add.isPending}>{t('members.addBtn')}</Button>
            </Group>
          </form>
        </Card>
      )}

      <Card>
        <Text fw={600} mb="md">{t('members.listTitle')}</Text>
        <QueryView query={q}>
          {(members) => members.length === 0 ? <EmptyState title={t('members.empty')} /> : (
            <Table.ScrollContainer minWidth={640}>
              <Table>
                <Table.Thead>
                  <Table.Tr><Table.Th>{t('members.colMember')}</Table.Th><Table.Th>{t('members.colSysRole')}</Table.Th><Table.Th>{t('members.colFarmRole')}</Table.Th><Table.Th>{t('members.colJoined')}</Table.Th><Table.Th /></Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {members.map((m) => (
                    <Table.Tr key={m.userId}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar color={farmRoleColor[m.role]} radius="xl">{m.fullName.split(' ').pop()?.[0]}</Avatar>
                          <div>
                            <Group gap={6}>
                              <Text fw={600}>{m.fullName}</Text>
                              {m.isPrimaryOwner && <Badge size="xs" color="leaf" variant="filled">{t('members.primaryOwnerBadge')}</Badge>}
                              {m.userId === user?.id && <Badge size="xs" variant="default">{t('common.you')}</Badge>}
                            </Group>
                            <Text fz="xs" c="dimmed">{m.email}</Text>
                          </div>
                        </Group>
                      </Table.Td>
                      <Table.Td>{L.roleLabel[m.systemRole] ?? m.systemRole}</Table.Td>
                      <Table.Td>
                        {canManageFarm && !m.isPrimaryOwner ? (
                          <Select size="xs" w={190} value={m.role} data={L.farmRoleOptions}
                            onChange={(v) => v && v !== m.role && updateRole.mutate({ userId: m.userId, role: v as FarmRole })} />
                        ) : (
                          <Badge color={farmRoleColor[m.role]} variant="light">{L.farmRoleLabel[m.role]}</Badge>
                        )}
                      </Table.Td>
                      <Table.Td>{fmtDate(m.addedAt)}</Table.Td>
                      <Table.Td>
                        {!m.isPrimaryOwner && (canManageFarm || m.userId === user?.id) && (
                          <Group justify="flex-end">
                            {m.userId === user?.id ? (
                              <Button size="xs" variant="subtle" color="red" leftSection={<IconLogout size={14} />}
                                onClick={() => confirmAction(t('members.leaveTitle'), t('members.leaveMsg', { name: farm.name }), t('members.leaveConfirm'), () => remove.mutate(m.userId), 'red')}>
                                {t('members.leaveBtn')}
                              </Button>
                            ) : (
                              <Tooltip label={t('members.removeTooltip')}>
                                <ActionIcon variant="subtle" color="red" aria-label={t('members.removeTooltip')}
                                  onClick={() => confirmDelete(m.fullName, () => remove.mutate(m.userId))}>
                                  <IconTrash size={17} />
                                </ActionIcon>
                              </Tooltip>
                            )}
                          </Group>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </QueryView>
      </Card>
    </Stack>
  );
}
