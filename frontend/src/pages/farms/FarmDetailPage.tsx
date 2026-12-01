import {
  ActionIcon, Badge, Button, Card, Group, Menu, SimpleGrid, Stack, Table, Tabs, Text, Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconDeviceDesktopAnalytics, IconDots, IconEdit, IconFiles, IconKey, IconLayoutDashboard, IconMapPin, IconPlus, IconTrash,
  IconVectorTriangle,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { DeviceCredentials, Farm, FarmSummary, IotDevice, Paged, Zone } from '../../api/types';
import { FileGallery } from '../../components/FileGallery';
import { MetricGrid } from '../../components/MetricGrid';
import { confirmAction, confirmDelete, EmptyState, PageHeader, QueryView, StatCard } from '../../components/ui';
import { WeatherCard } from '../../components/WeatherCard';
import {
  deviceStatusColor, deviceStatusLabel, deviceTypeLabel, fmtMoneyShort, fmtNumber, timeAgo, zoneTypeLabel,
} from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { useDevices } from '../../lib/queries';
import { CredentialsModal, DeviceForm } from './DeviceForms';
import { FarmForm } from './FarmForm';
import { ZoneForm } from './ZoneForm';

export default function FarmDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editOpen, edit] = useDisclosure();
  const farm = useQuery({ queryKey: ['farm', id], queryFn: () => api.get<Farm>(`/api/farms/${id}`) });

  const remove = useMutation({
    mutationFn: () => api.del(`/api/farms/${id}`),
    onSuccess: () => { notifySuccess('Đã xóa nông trại'); void qc.invalidateQueries({ queryKey: ['farms'] }); navigate('/farms'); },
    onError: (e) => notifyError(e, 'Không xóa được nông trại'),
  });

  return (
    <QueryView query={farm} loaderHeight={320}>
      {(f) => (
        <>
          <PageHeader
            title={f.name}
            crumbs={[{ label: 'Nông trại', to: '/farms' }, { label: f.name }]}
            description={<Group gap={4} component="span"><IconMapPin size={14} />{f.location} · {fmtNumber(f.areaM2)} m²</Group>}
            actions={
              <>
                <Button variant="default" leftSection={<IconEdit size={16} />} onClick={edit.open}>Sửa</Button>
                <Menu position="bottom-end">
                  <Menu.Target><ActionIcon variant="default" size="lg" aria-label="Thêm thao tác"><IconDots size={18} /></ActionIcon></Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item color="red" leftSection={<IconTrash size={16} />}
                      onClick={() => confirmDelete(f.name, () => remove.mutate(), 'Phải xóa hết vụ mùa trước khi xóa nông trại.')}>Xóa nông trại</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </>
            }
          />
          <Tabs defaultValue="overview" keepMounted={false}>
            <Tabs.List mb="lg">
              <Tabs.Tab value="overview" leftSection={<IconLayoutDashboard size={16} />}>Tổng quan</Tabs.Tab>
              <Tabs.Tab value="zones" leftSection={<IconVectorTriangle size={16} />}>Khu vực</Tabs.Tab>
              <Tabs.Tab value="devices" leftSection={<IconDeviceDesktopAnalytics size={16} />}>Thiết bị IoT</Tabs.Tab>
              <Tabs.Tab value="files" leftSection={<IconFiles size={16} />}>Ảnh & tài liệu</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="overview"><OverviewTab farm={f} /></Tabs.Panel>

            <Tabs.Panel value="zones"><ZonesTab farmId={id} /></Tabs.Panel>
            <Tabs.Panel value="devices"><DevicesTab farmId={id} /></Tabs.Panel>
            <Tabs.Panel value="files"><FileGallery ownerType="Farm" ownerId={id} /></Tabs.Panel>
          </Tabs>
          <FarmForm farm={f} opened={editOpen} onClose={edit.close} />
        </>
      )}
    </QueryView>
  );
}

/** Tab tổng quan: tự tải lại khi mở tab nếu dữ liệu đã cũ (vd. vừa thêm khu vực / thiết bị) */
function OverviewTab({ farm }: { farm: Farm }) {
  const summary = useQuery({
    queryKey: ['farm-summary', farm.id], refetchInterval: 60_000, staleTime: 0,
    queryFn: () => api.get<FarmSummary>(`/api/farms/${farm.id}/summary`),
  });
  return (
    <QueryView query={summary}>
      {(s) => (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 2, md: 4 }}>
            <StatCard label="Thiết bị online" value={`${s.onlineDeviceCount}/${s.deviceCount}`} />
            <StatCard label="Vụ đang trồng" value={s.activeSeasonCount} />
            <StatCard label="Cảnh báo" value={s.unresolvedAlertCount} color={s.unresolvedAlertCount ? 'orange' : 'leaf'} />
            <StatCard label="Tổng thu hoạch" value={`${fmtNumber(s.totalHarvestKg, 1)} kg`} hint={fmtMoneyShort(s.totalRevenue)} />
          </SimpleGrid>
          <WeatherCard farm={farm} />
          <Text fw={600} fz="lg">Điều kiện các khu vực</Text>
          {s.zones.length === 0 ? <Card><EmptyState title="Chưa có khu vực" description="Vào tab “Khu vực” để thêm khu vực canh tác." /></Card> : (
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {s.zones.map((z) => (
                <Card key={z.zoneId} component={Link} to={`/zones/${z.zoneId}`} className="card-link">
                  <Group justify="space-between" mb={4} wrap="nowrap">
                    <Text fw={700} truncate>{z.zoneName}</Text>
                    <Group gap={6}>
                      {z.activeActuators > 0 && <Badge color="yellow">{z.activeActuators} đang chạy</Badge>}
                      {z.unresolvedAlerts > 0 && <Badge color="orange">{z.unresolvedAlerts} cảnh báo</Badge>}
                    </Group>
                  </Group>
                  <Text c="dimmed" fz="sm" mb="sm">
                    {z.currentCrop ? `🌱 ${z.currentCrop} · ${z.activeSeasonCode}` : 'Chưa có vụ đang trồng'}
                    {z.latestReading && ` · cập nhật ${timeAgo(z.latestReading.recordedAt)}`}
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

function ZonesTab({ farmId }: { farmId: number }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Zone | null | undefined>(undefined); // undefined = đóng, null = thêm mới
  const q = useQuery({ queryKey: ['zones', farmId], queryFn: () => api.get<Paged<Zone>>('/api/zones', { farmId, pageSize: 200 }) });
  const remove = useMutation({
    mutationFn: (z: Zone) => api.del(`/api/zones/${z.id}`),
    onSuccess: () => { notifySuccess('Đã xóa khu vực'); ['zones', 'farm-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); },
    onError: (e) => notifyError(e, 'Không xóa được khu vực'),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>Khu vực canh tác</Text>
        <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>Thêm khu vực</Button>
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title="Chưa có khu vực nào" /> : (
          <Table.ScrollContainer minWidth={560}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>Tên</Table.Th><Table.Th>Loại</Table.Th><Table.Th ta="right">Diện tích</Table.Th><Table.Th>Loại đất</Table.Th><Table.Th>Trạng thái</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((z) => (
                  <Table.Tr key={z.id}>
                    <Table.Td><Text component={Link} to={`/zones/${z.id}`} fw={600} c="leaf">{z.name}</Text></Table.Td>
                    <Table.Td>{zoneTypeLabel[z.zoneType]}</Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtNumber(z.areaM2)} m²</Table.Td>
                    <Table.Td>{z.soilType ?? '–'}</Table.Td>
                    <Table.Td>{z.isActive ? <Badge color="leaf">Hoạt động</Badge> : <Badge color="gray">Tạm dừng</Badge>}</Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Tooltip label="Sửa"><ActionIcon variant="subtle" onClick={() => setEditing(z)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon></Tooltip>
                        <Tooltip label="Xóa"><ActionIcon variant="subtle" color="red" aria-label="Xóa"
                          onClick={() => confirmDelete(z.name, () => remove.mutate(z))}><IconTrash size={17} /></ActionIcon></Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && <ZoneForm farmId={farmId} zone={editing ?? undefined} opened onClose={() => setEditing(undefined)} />}
    </Card>
  );
}

function DevicesTab({ farmId }: { farmId: number }) {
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
    onSuccess: () => { notifySuccess('Đã xóa thiết bị'); void qc.invalidateQueries({ queryKey: ['devices'] }); },
    onError: (e) => notifyError(e),
  });

  return (
    <Card>
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={600}>Thiết bị IoT</Text>
          <Text fz="xs" c="dimmed">Trạm cảm biến gửi số đo; bộ điều khiển bật/tắt bơm, van, quạt. Thêm bơm/van trong trang khu vực.</Text>
        </div>
        <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!zones.data?.items.length}>Thêm thiết bị</Button>
      </Group>
      <QueryView query={devices}>
        {(data) => data.items.length === 0 ? (
          <EmptyState title="Chưa có thiết bị" description={zones.data?.items.length ? 'Thêm trạm cảm biến hoặc bộ điều khiển (ESP32, Raspberry Pi…).' : 'Hãy thêm khu vực trước.'} />
        ) : (
          <Table.ScrollContainer minWidth={720}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>Thiết bị</Table.Th><Table.Th>Loại</Table.Th><Table.Th>Khu vực</Table.Th><Table.Th>Trạng thái</Table.Th><Table.Th>Tín hiệu cuối</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((d) => (
                  <Table.Tr key={d.id}>
                    <Table.Td><Text fw={600}>{d.name}</Text><Text fz="xs" c="dimmed" ff="monospace">{d.deviceCode}</Text></Table.Td>
                    <Table.Td>{deviceTypeLabel[d.deviceType]}</Table.Td>
                    <Table.Td>{zoneName(d.zoneId)}</Table.Td>
                    <Table.Td><Badge color={deviceStatusColor[d.status]} variant="dot">{deviceStatusLabel[d.status]}</Badge></Table.Td>
                    <Table.Td><Text fz="sm">{timeAgo(d.lastPingAt)}</Text>{d.firmwareVersion && <Text fz="xs" c="dimmed">FW {d.firmwareVersion}</Text>}</Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Tooltip label="Sửa"><ActionIcon variant="subtle" onClick={() => setEditing(d)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon></Tooltip>
                        <Tooltip label="Cấp API key mới"><ActionIcon variant="subtle" color="orange" aria-label="Cấp API key mới"
                          onClick={() => confirmAction('Cấp API key mới', `Khóa cũ của “${d.name}” sẽ ngừng hoạt động ngay. Thiết bị cần nạp khóa mới để tiếp tục gửi dữ liệu.`, 'Cấp khóa mới', () => regenerate.mutate(d), 'orange')}>
                          <IconKey size={17} /></ActionIcon></Tooltip>
                        <Tooltip label="Xóa"><ActionIcon variant="subtle" color="red" aria-label="Xóa"
                          onClick={() => confirmDelete(d.name, () => remove.mutate(d), 'Bơm/van gắn với thiết bị cũng bị xóa.')}><IconTrash size={17} /></ActionIcon></Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && zones.data && (
        <DeviceForm zones={zones.data.items} device={editing ?? undefined} opened onClose={() => setEditing(undefined)} onCreated={setCreds} />
      )}
      <CredentialsModal creds={creds} onClose={() => setCreds(null)} />
    </Card>
  );
}
