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
import { FileGallery } from '../../components/FileGallery';
import { MetricGrid } from '../../components/MetricGrid';
import { SensorChart } from '../../components/SensorChart';
import { confirmDelete, EmptyState, PageHeader, QueryView } from '../../components/ui';
import {
  actuatorLabel, daysLabel, fmtDateTime, fmtNumber, fmtTime, metricLabel, operatorLabel, sourceLabel, timeAgo, zoneTypeLabel,
} from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { useActuators, useDevices } from '../../lib/queries';
import { ActuatorForm } from '../farms/DeviceForms';
import { RuleForm } from './RuleForm';
import { ScheduleForm } from './ScheduleForm';

export default function ZoneDetailPage() {
  const id = Number(useParams().id);
  const zone = useQuery({ queryKey: ['zone', id], queryFn: () => api.get<Zone>(`/api/zones/${id}`) });
  const farm = useQuery({ queryKey: ['farm', zone.data?.farmId], enabled: !!zone.data, queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`) });
  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });

  return (
    <QueryView query={zone} loaderHeight={320}>
      {(z) => (
        <>
          <PageHeader
            title={z.name}
            crumbs={[{ label: 'Nông trại', to: '/farms' }, { label: farm.data?.name ?? '…', to: `/farms/${z.farmId}` }, { label: z.name }]}
            description={`${zoneTypeLabel[z.zoneType]} · ${fmtNumber(z.areaM2)} m²${cond.data?.currentCrop ? ` · 🌱 ${cond.data.currentCrop} (${cond.data.activeSeasonCode})` : ''}`}
          />
          <Tabs defaultValue="monitor" keepMounted={false}>
            <Tabs.List mb="lg">
              <Tabs.Tab value="monitor" leftSection={<IconActivity size={16} />}>Giám sát</Tabs.Tab>
              <Tabs.Tab value="control" leftSection={<IconBolt size={16} />}>Điều khiển</Tabs.Tab>
              <Tabs.Tab value="schedules" leftSection={<IconCalendarTime size={16} />}>Lịch tưới</Tabs.Tab>
              <Tabs.Tab value="rules" leftSection={<IconRobot size={16} />}>Tự động hóa</Tabs.Tab>
              <Tabs.Tab value="photos" leftSection={<IconPhoto size={16} />}>Ảnh</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="monitor">
              <Stack gap="lg">
                <Card>
                  <Group justify="space-between" mb="md">
                    <Text fw={600}>Điều kiện hiện tại</Text>
                    {cond.data?.latestReading && <Text fz="sm" c="dimmed">Cập nhật {timeAgo(cond.data.latestReading.recordedAt)}</Text>}
                  </Group>
                  <QueryView query={cond}>{(c) => <MetricGrid metrics={c.metrics} />}</QueryView>
                </Card>
                <SensorChart zoneId={id} />
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="control"><ControlTab zone={z} /></Tabs.Panel>
            <Tabs.Panel value="schedules"><SchedulesTab zone={z} /></Tabs.Panel>
            <Tabs.Panel value="rules"><RulesTab zoneId={id} /></Tabs.Panel>
            <Tabs.Panel value="photos"><FileGallery ownerType="Zone" ownerId={id} title="Ảnh khu vực" /></Tabs.Panel>
          </Tabs>
        </>
      )}
    </QueryView>
  );
}

// ---------------------------------------------------------------- Điều khiển
function ControlTab({ zone }: { zone: Zone }) {
  const qc = useQueryClient();
  const actuators = useActuators(zone.id);
  const devices = useDevices({ zoneId: zone.id });
  const [editing, setEditing] = useState<Actuator | null | undefined>(undefined);
  const [minutes, setMinutes] = useState<number | string>(15);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['actuators'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); };
  const control = useMutation({
    mutationFn: ({ a, on, duration }: { a: Actuator; on: boolean; duration?: number | null }) =>
      api.post<Actuator>(`/api/actuators/${a.id}/control`, { turnOn: on, durationMinutes: on ? duration ?? undefined : undefined, reason: 'Điều khiển từ web' }),
    onSuccess: (a) => notifySuccess(a.isActive ? `${a.name} đã BẬT${a.autoOffAt ? `, tự tắt lúc ${fmtTime(a.autoOffAt)}` : ''}` : `${a.name} đã TẮT`),
    onError: (e) => notifyError(e, 'Không điều khiển được thiết bị'),
    onSettled: refresh,
  });
  const irrigate = useMutation({
    mutationFn: () => api.post(`/api/zones/${zone.id}/irrigate`, { durationMinutes: Number(minutes) }),
    onSuccess: () => notifySuccess(`Đã bắt đầu tưới ${minutes} phút`),
    onError: (e) => notifyError(e, 'Không tưới được'),
    onSettled: () => { refresh(); void qc.invalidateQueries({ queryKey: ['irrigation-logs'] }); },
  });
  const remove = useMutation({
    mutationFn: (a: Actuator) => api.del(`/api/actuators/${a.id}`),
    onSuccess: () => notifySuccess('Đã xóa thiết bị'),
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
              <Text fw={600}>Tưới ngay</Text>
              <Text fz="sm" c="dimmed">Bật toàn bộ máy bơm và van tưới của khu vực, tự tắt khi hết giờ</Text>
            </div>
          </Group>
          <Group gap="xs">
            <NumberInput value={minutes} onChange={setMinutes} min={1} max={240} w={110} suffix=" phút" aria-label="Số phút tưới" />
            <Button leftSection={<IconPlayerPlay size={16} />} loading={irrigate.isPending} onClick={() => irrigate.mutate()}>Bắt đầu tưới</Button>
          </Group>
        </Group>
      </Card>

      <Card>
        <Group justify="space-between" mb="md">
          <Text fw={600}>Thiết bị chấp hành</Text>
          <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>Thêm</Button>
        </Group>
        <QueryView query={actuators}>
          {(data) => data.items.length === 0 ? (
            <EmptyState title="Chưa có bơm, van, quạt…" description="Thêm thiết bị chấp hành gắn với bộ điều khiển của khu vực." />
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
              {data.items.map((a) => (
                <Card key={a.id} withBorder padding="md" radius="md"
                  style={a.isActive ? { borderColor: 'var(--mantine-color-leaf-5)', background: 'var(--mantine-color-leaf-light)' } : undefined}>
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <div style={{ minWidth: 0 }}>
                      <Text fw={600} truncate>{a.name}</Text>
                      <Text fz="xs" c="dimmed">{actuatorLabel[a.actuatorType]} · kênh {a.channelPin}</Text>
                    </div>
                    <Menu position="bottom-end">
                      <Menu.Target><ActionIcon variant="subtle" color="gray" aria-label="Tùy chọn"><IconDots size={16} /></ActionIcon></Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Label>Bật trong</Menu.Label>
                        {[15, 30, 60].map((m) => <Menu.Item key={m} onClick={() => control.mutate({ a, on: true, duration: m })}>{m} phút</Menu.Item>)}
                        <Menu.Item onClick={() => control.mutate({ a, on: true, duration: null })}>Không tự tắt</Menu.Item>
                        <Menu.Divider />
                        <Menu.Item leftSection={<IconEdit size={15} />} onClick={() => setEditing(a)}>Sửa</Menu.Item>
                        <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={() => confirmDelete(a.name, () => remove.mutate(a))}>Xóa</Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </Group>
                  <Group justify="space-between" mt="md">
                    {a.isActive ? <Badge color="leaf" variant="filled">Đang chạy{a.autoOffAt ? ` · tắt ${fmtTime(a.autoOffAt)}` : ''}</Badge> : <Badge color="gray">Đang tắt</Badge>}
                    <Switch size="lg" checked={a.isActive} aria-label={`Bật/tắt ${a.name}`}
                      disabled={control.isPending && control.variables?.a.id === a.id}
                      onChange={(e) => control.mutate({ a, on: e.currentTarget.checked, duration: 30 })} />
                  </Group>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </QueryView>
        <Text fz="xs" c="dimmed" mt="sm">Bật bằng công tắc sẽ tự tắt sau 30 phút. Dùng menu ⋯ để chọn thời gian khác.</Text>
      </Card>
      {editing !== undefined && devices.data && (
        <ActuatorForm devices={devices.data.items} actuator={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Stack>
  );
}

// ---------------------------------------------------------------- Lịch tưới
function SchedulesTab({ zone }: { zone: Zone }) {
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
    onSuccess: () => notifySuccess('Đã chạy lịch tưới ngay'),
    onError: (e) => notifyError(e),
    onSettled: () => qc.invalidateQueries({ queryKey: ['irrigation-logs'] }),
  });
  const remove = useMutation({
    mutationFn: (s: IrrigationSchedule) => api.del(`/api/irrigation-schedules/${s.id}`),
    onSuccess: () => notifySuccess('Đã xóa lịch tưới'), onError: (e) => notifyError(e), onSettled: refresh,
  });

  return (
    <Stack gap="lg">
      <Card>
        <Group justify="space-between" mb="md">
          <Text fw={600}>Lịch tưới tự động</Text>
          <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>Thêm lịch</Button>
        </Group>
        <QueryView query={schedules}>
          {(data) => data.items.length === 0 ? <EmptyState title="Chưa có lịch tưới" description="Tạo lịch để hệ thống tự bật bơm vào giờ cố định." /> : (
            <Table.ScrollContainer minWidth={640}>
              <Table>
                <Table.Thead><Table.Tr><Table.Th>Giờ</Table.Th><Table.Th>Lịch</Table.Th><Table.Th>Điều kiện bỏ qua</Table.Th><Table.Th>Lần chạy cuối</Table.Th><Table.Th>Bật</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {data.items.map((s) => (
                    <Table.Tr key={s.id}>
                      <Table.Td><Text fw={700} fz="lg" className="tabular">{s.startTime.slice(0, 5)}</Text></Table.Td>
                      <Table.Td><Text fw={600}>{s.title}</Text><Text fz="xs" c="dimmed">{daysLabel(s.daysOfWeek)} · {s.durationMinutes} phút{s.waterVolumeLiters ? ` · ${fmtNumber(s.waterVolumeLiters)} lít` : ''}</Text></Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {s.skipIfSoilMoistureAbove != null && <Badge color="leaf">Đất ≥ {s.skipIfSoilMoistureAbove}%</Badge>}
                          {s.skipIfRainMm != null && <Badge color="blue">Mưa ≥ {s.skipIfRainMm} mm</Badge>}
                          {s.skipIfSoilMoistureAbove == null && s.skipIfRainMm == null && <Text fz="sm" c="dimmed">–</Text>}
                        </Group>
                      </Table.Td>
                      <Table.Td><Text fz="sm">{timeAgo(s.lastRunAt)}</Text></Table.Td>
                      <Table.Td><Switch checked={s.isEnabled} onChange={(e) => toggle.mutate({ s, on: e.currentTarget.checked })} aria-label="Bật/tắt lịch" /></Table.Td>
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <Tooltip label="Chạy ngay"><ActionIcon variant="subtle" color="blue" onClick={() => run.mutate(s)} aria-label="Chạy ngay"><IconPlayerPlay size={17} /></ActionIcon></Tooltip>
                          <Tooltip label="Sửa"><ActionIcon variant="subtle" onClick={() => setEditing(s)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon></Tooltip>
                          <Tooltip label="Xóa"><ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(s.title, () => remove.mutate(s))} aria-label="Xóa"><IconTrash size={17} /></ActionIcon></Tooltip>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </QueryView>
      </Card>

      <Card>
        <Text fw={600} mb="md">Nhật ký tưới</Text>
        <QueryView query={logs}>
          {(data) => data.items.length === 0 ? <EmptyState title="Chưa có lần tưới nào" /> : (
            <Table.ScrollContainer minWidth={520}>
              <Table>
                <Table.Thead><Table.Tr><Table.Th>Thời điểm</Table.Th><Table.Th>Nguồn</Table.Th><Table.Th>Kết quả</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {data.items.map((l) => (
                    <Table.Tr key={l.id}>
                      <Table.Td className="tabular">{fmtDateTime(l.startedAt)}</Table.Td>
                      <Table.Td><Badge variant="default">{sourceLabel[l.source] ?? l.source}</Badge></Table.Td>
                      <Table.Td>
                        {l.actuatorCount > 0
                          ? <Text fz="sm">Tưới {l.durationMinutes} phút · {l.actuatorCount} thiết bị{l.waterVolumeLiters ? ` · ${fmtNumber(l.waterVolumeLiters)} lít` : ''}</Text>
                          : <Text fz="sm" c={l.notes?.startsWith('Thất bại') ? 'red' : 'dimmed'}>{l.notes}</Text>}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </QueryView>
      </Card>
      {editing !== undefined && (
        <ScheduleForm zoneId={zone.id} isOpenField={zone.zoneType === 'OpenField'} schedule={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Stack>
  );
}

// ---------------------------------------------------------------- Luật tự động
function RulesTab({ zoneId }: { zoneId: number }) {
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
    onSuccess: () => notifySuccess('Đã xóa luật'), onError: (e) => notifyError(e), onSettled: refresh,
  });
  const actuatorName = (id: number) => actuators.data?.items.find((a) => a.id === id)?.name ?? `#${id}`;

  return (
    <Card>
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={600}>Luật tự động</Text>
          <Text fz="xs" c="dimmed">Hệ thống tự bật/tắt thiết bị khi số đo cảm biến vượt ngưỡng</Text>
        </div>
        <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!actuators.data?.items.length}>Thêm luật</Button>
      </Group>
      <QueryView query={rules}>
        {(data) => data.items.length === 0 ? <EmptyState title="Chưa có luật tự động" description="Ví dụ: nhiệt độ > 30°C thì bật quạt 20 phút." /> : (
          <Stack gap="sm">
            {data.items.map((r) => (
              <Group key={r.id} justify="space-between" wrap="nowrap" p="sm" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10 }}>
                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                  <ThemeIcon variant="light" color={r.isEnabled ? 'leaf' : 'gray'} radius="md"><IconRobot size={18} /></ThemeIcon>
                  <div style={{ minWidth: 0 }}>
                    <Text fw={600} truncate>{r.name}</Text>
                    <Text fz="sm" c="dimmed">
                      Nếu {metricLabel[r.metric]?.label.toLowerCase()} {operatorLabel[r.operator]} {r.threshold}{metricLabel[r.metric]?.unit} → {r.turnOn ? 'bật' : 'tắt'} {actuatorName(r.actuatorId)}
                      {r.turnOn && r.durationMinutes ? ` ${r.durationMinutes} phút` : ''} · chờ {r.cooldownMinutes} phút
                    </Text>
                    {r.lastTriggeredAt && <Text fz="xs" c="dimmed">Kích hoạt lần cuối {timeAgo(r.lastTriggeredAt)}</Text>}
                  </div>
                </Group>
                <Group gap={4} wrap="nowrap">
                  <Switch checked={r.isEnabled} onChange={(e) => toggle.mutate({ r, on: e.currentTarget.checked })} aria-label="Bật/tắt luật" />
                  <ActionIcon variant="subtle" onClick={() => setEditing(r)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon>
                  <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(r.name, () => remove.mutate(r))} aria-label="Xóa"><IconTrash size={17} /></ActionIcon>
                </Group>
              </Group>
            ))}
          </Stack>
        )}
      </QueryView>
      {editing !== undefined && actuators.data && (
        <RuleForm zoneId={zoneId} actuators={actuators.data.items} rule={editing ?? undefined} opened onClose={() => setEditing(undefined)} />
      )}
    </Card>
  );
}

