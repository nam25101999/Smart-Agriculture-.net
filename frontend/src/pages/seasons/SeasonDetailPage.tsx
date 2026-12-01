import { DonutChart } from '@mantine/charts';
import {
  ActionIcon, Badge, Button, Card, Grid, Group, Menu, Progress, SimpleGrid, Stack, Table, Tabs, Text, Tooltip,
} from '@mantine/core';
import {
  IconChevronDown, IconClipboardList, IconEdit, IconFiles, IconPlus, IconQrcode, IconScale, IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { FarmActivity, HarvestRecord, Paged, PlantingSeason, SeasonStatus, SeasonSummary } from '../../api/types';
import { FileGallery } from '../../components/FileGallery';
import { confirmAction, confirmDelete, EmptyState, PageHeader, QueryView, StatCard } from '../../components/ui';
import {
  activityLabel, fmtDate, fmtMoney, fmtMoneyShort, fmtNumber, seasonStatusColor, seasonStatusLabel,
} from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { ActivityForm, HarvestForm, QrModal, SeasonForm } from './SeasonForms';

const transitions: Record<SeasonStatus, SeasonStatus[]> = {
  Planned: ['Growing', 'Failed'], Growing: ['Harvesting', 'Completed', 'Failed'], Harvesting: ['Completed', 'Failed'], Completed: [], Failed: [],
};
const palette = ['leaf.6', 'blue.6', 'orange.6', 'grape.6', 'teal.6', 'red.6', 'yellow.6', 'gray.6'];

export default function SeasonDetailPage() {
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const season = useQuery({ queryKey: ['season', id], queryFn: () => api.get<PlantingSeason>(`/api/planting-seasons/${id}`) });
  const summary = useQuery({ queryKey: ['season-summary', id], queryFn: () => api.get<SeasonSummary>(`/api/planting-seasons/${id}/summary`) });

  const refresh = () => ['season', 'season-summary', 'seasons', 'overview'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const changeStatus = useMutation({
    mutationFn: (status: SeasonStatus) => api.patch(`/api/planting-seasons/${id}/status`, { status, actualHarvestDate: status === 'Completed' ? new Date().toISOString() : null }),
    onSuccess: () => notifySuccess('Đã cập nhật trạng thái'), onError: (e) => notifyError(e), onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api.del(`/api/planting-seasons/${id}`),
    onSuccess: () => { notifySuccess('Đã xóa vụ mùa'); void qc.invalidateQueries({ queryKey: ['seasons'] }); navigate('/seasons'); },
    onError: (e) => notifyError(e),
  });

  return (
    <QueryView query={season} loaderHeight={320}>
      {(s) => (
        <>
          <PageHeader
            title={<Group gap="sm" component="span">{s.seasonCode}<Badge size="lg" color={seasonStatusColor[s.status]}>{seasonStatusLabel[s.status]}</Badge></Group>}
            crumbs={[{ label: 'Vụ mùa', to: '/seasons' }, { label: s.seasonCode }]}
            description={summary.data ? `${summary.data.cropName} · ${summary.data.zoneName} · bắt đầu ${fmtDate(s.startDate)}` : undefined}
            actions={
              <>
                {transitions[s.status].length > 0 && (
                  <Menu position="bottom-end">
                    <Menu.Target><Button variant="light" rightSection={<IconChevronDown size={15} />}>Chuyển trạng thái</Button></Menu.Target>
                    <Menu.Dropdown>
                      {transitions[s.status].map((t) => (
                        <Menu.Item key={t} color={t === 'Failed' ? 'red' : undefined}
                          onClick={() => confirmAction('Chuyển trạng thái', `Chuyển vụ ${s.seasonCode} sang “${seasonStatusLabel[t]}”?`, 'Xác nhận', () => changeStatus.mutate(t), t === 'Failed' ? 'red' : 'leaf')}>
                          {seasonStatusLabel[t]}
                        </Menu.Item>
                      ))}
                    </Menu.Dropdown>
                  </Menu>
                )}
                <Button variant="default" leftSection={<IconEdit size={16} />} onClick={() => setEditing(true)}>Sửa</Button>
                <Tooltip label="Xóa vụ mùa"><ActionIcon variant="default" size="lg" color="red" aria-label="Xóa vụ mùa"
                  onClick={() => confirmDelete(`vụ ${s.seasonCode}`, () => remove.mutate(), 'Nhật ký canh tác và thu hoạch của vụ cũng bị xóa.')}><IconTrash size={17} /></ActionIcon></Tooltip>
              </>
            }
          />
          <Stack gap="lg">
            <QueryView query={summary}>
              {(sum) => (
                <Grid gap="md">
                  <Grid.Col span={{ base: 12, md: 8 }}>
                    <SimpleGrid cols={{ base: 2, sm: 3 }}>
                      <StatCard label="Doanh thu" value={fmtMoneyShort(sum.revenue)} />
                      <StatCard label="Chi phí" value={fmtMoneyShort(sum.totalCost)} color="orange" />
                      <StatCard label="Lợi nhuận" value={fmtMoneyShort(sum.profit)} color={sum.profit < 0 ? 'red' : 'leaf'} />
                      <StatCard label="Sản lượng" value={`${fmtNumber(sum.actualYieldKg, 1)} kg`} hint={`${sum.harvestCount} lần thu hoạch`} />
                      <StatCard label="Năng suất" value={`${fmtNumber(sum.yieldPerM2, 2)} kg/m²`} />
                      <StatCard label={sum.daysToHarvest != null && sum.daysToHarvest >= 0 ? 'Còn lại' : 'Đã trồng'}
                        value={sum.daysToHarvest != null && sum.daysToHarvest >= 0 ? `${sum.daysToHarvest} ngày` : `${sum.daysSinceStart} ngày`} />
                    </SimpleGrid>
                    <Card mt="md">
                      <Group justify="space-between" mb={6}>
                        <Text fw={600}>Đạt so với dự kiến</Text>
                        <Text fw={700}>{fmtNumber(sum.yieldAchievementPercent, 1)}%</Text>
                      </Group>
                      <Progress value={Math.min(100, sum.yieldAchievementPercent)} size="lg" radius="xl" />
                      <Text fz="xs" c="dimmed" mt={6}>{fmtNumber(sum.actualYieldKg, 1)} / {fmtNumber(sum.estimatedYieldKg)} kg · dự kiến thu hoạch {fmtDate(sum.expectedHarvestDate)}</Text>
                    </Card>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, md: 4 }}>
                    <Card h="100%">
                      <Text fw={600} mb="sm">Cơ cấu chi phí</Text>
                      {Object.keys(sum.costByActivity).length === 0 ? <EmptyState title="Chưa có chi phí" /> : (
                        <Stack align="center">
                          <DonutChart size={150} thickness={22} withTooltip
                            data={Object.entries(sum.costByActivity).map(([k, v], i) => ({ name: activityLabel[k] ?? k, value: v, color: palette[i % palette.length] }))}
                            valueFormatter={(v) => fmtMoney(v)} />
                          <Stack gap={4} w="100%">
                            {Object.entries(sum.costByActivity).map(([k, v]) => (
                              <Group key={k} justify="space-between"><Text fz="sm">{activityLabel[k] ?? k}</Text><Text fz="sm" fw={600}>{fmtMoney(v)}</Text></Group>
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
                <Tabs.Tab value="harvests" leftSection={<IconScale size={16} />}>Thu hoạch</Tabs.Tab>
                <Tabs.Tab value="activities" leftSection={<IconClipboardList size={16} />}>Nhật ký canh tác</Tabs.Tab>
                <Tabs.Tab value="files" leftSection={<IconFiles size={16} />}>Ảnh & tài liệu</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="harvests"><HarvestsTab season={s} /></Tabs.Panel>
              <Tabs.Panel value="activities"><ActivitiesTab seasonId={id} /></Tabs.Panel>
              <Tabs.Panel value="files"><FileGallery ownerType="PlantingSeason" ownerId={id} /></Tabs.Panel>
            </Tabs>
          </Stack>
          <SeasonForm season={s} opened={editing} onClose={() => setEditing(false)} />
        </>
      )}
    </QueryView>
  );
}

function HarvestsTab({ season }: { season: PlantingSeason }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<HarvestRecord | null | undefined>(undefined);
  const [qr, setQr] = useState<HarvestRecord | null>(null);
  const q = useQuery({ queryKey: ['harvests', 'season', season.id], queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { plantingSeasonId: season.id, pageSize: 200 }) });
  const canHarvest = season.status === 'Growing' || season.status === 'Harvesting';
  const remove = useMutation({
    mutationFn: (h: HarvestRecord) => api.del(`/api/harvest-records/${h.id}`),
    onSuccess: () => notifySuccess('Đã xóa'), onError: (e) => notifyError(e),
    onSettled: () => ['harvests', 'season', 'season-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>Các lần thu hoạch</Text>
        <Tooltip label="Chuyển vụ sang “Đang sinh trưởng” để ghi nhận thu hoạch" disabled={canHarvest}>
          <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)} disabled={!canHarvest}>Ghi nhận thu hoạch</Button>
        </Tooltip>
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title="Chưa có lần thu hoạch nào" /> : (
          <Table.ScrollContainer minWidth={680}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>Ngày</Table.Th><Table.Th ta="right">Khối lượng</Table.Th><Table.Th>Phân loại</Table.Th><Table.Th ta="right">Đơn giá</Table.Th><Table.Th ta="right">Thành tiền</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((h) => (
                  <Table.Tr key={h.id}>
                    <Table.Td>{fmtDate(h.harvestDate)}</Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtNumber(h.quantityKg, 2)} kg</Table.Td>
                    <Table.Td><Badge variant="default">{h.qualityGrade}</Badge></Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtMoney(h.unitPrice)}</Table.Td>
                    <Table.Td ta="right" className="tabular" fw={600}>{fmtMoney(h.quantityKg * (h.unitPrice ?? 0))}</Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Tooltip label="Mã QR"><ActionIcon variant="subtle" onClick={() => setQr(h)} aria-label="Mã QR"><IconQrcode size={17} /></ActionIcon></Tooltip>
                        <Tooltip label="Sửa"><ActionIcon variant="subtle" onClick={() => setEditing(h)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon></Tooltip>
                        <Tooltip label="Xóa"><ActionIcon variant="subtle" color="red" aria-label="Xóa"
                          onClick={() => confirmDelete(`lần thu hoạch ngày ${fmtDate(h.harvestDate)}`, () => remove.mutate(h))}><IconTrash size={17} /></ActionIcon></Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && <HarvestForm seasonId={season.id} harvest={editing ?? undefined} opened onClose={() => setEditing(undefined)} />}
      <QrModal harvest={qr} onClose={() => setQr(null)} />
    </Card>
  );
}

function ActivitiesTab({ seasonId }: { seasonId: number }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<FarmActivity | null | undefined>(undefined);
  const q = useQuery({ queryKey: ['activities', seasonId], queryFn: () => api.get<Paged<FarmActivity>>('/api/farm-activities', { plantingSeasonId: seasonId, pageSize: 300 }) });
  const remove = useMutation({
    mutationFn: (a: FarmActivity) => api.del(`/api/farm-activities/${a.id}`),
    onSuccess: () => notifySuccess('Đã xóa'), onError: (e) => notifyError(e),
    onSettled: () => ['activities', 'season-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>Nhật ký canh tác</Text>
        <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing(null)}>Ghi công việc</Button>
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? <EmptyState title="Chưa có công việc nào" description="Ghi lại bón phân, phun thuốc, làm cỏ… để tính chi phí và hiện trên trang truy xuất nguồn gốc." /> : (
          <Table.ScrollContainer minWidth={720}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>Ngày</Table.Th><Table.Th>Công việc</Table.Th><Table.Th>Vật tư</Table.Th><Table.Th ta="right">Chi phí</Table.Th><Table.Th>Người làm</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {data.items.map((a) => (
                  <Table.Tr key={a.id}>
                    <Table.Td>{fmtDate(a.performedAt)}</Table.Td>
                    <Table.Td><Text fw={500}>{activityLabel[a.activityType]}</Text>{a.notes && <Text fz="xs" c="dimmed" lineClamp={1}>{a.notes}</Text>}</Table.Td>
                    <Table.Td>{a.material ?? '–'}{a.quantity != null && <Text span c="dimmed" fz="sm"> · {fmtNumber(a.quantity, 2)} {a.unit}</Text>}</Table.Td>
                    <Table.Td ta="right" className="tabular">{fmtMoney(a.cost)}</Table.Td>
                    <Table.Td>{a.performedBy ?? '–'}</Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <ActionIcon variant="subtle" onClick={() => setEditing(a)} aria-label="Sửa"><IconEdit size={17} /></ActionIcon>
                        <ActionIcon variant="subtle" color="red" aria-label="Xóa" onClick={() => confirmDelete(`công việc “${activityLabel[a.activityType]}”`, () => remove.mutate(a))}><IconTrash size={17} /></ActionIcon>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </QueryView>
      {editing !== undefined && <ActivityForm seasonId={seasonId} activity={editing ?? undefined} opened onClose={() => setEditing(undefined)} />}
    </Card>
  );
}
