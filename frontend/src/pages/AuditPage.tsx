import { Badge, Button, Card, Code, Group, Select, Table, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { AuditLog, Paged } from '../api/types';
import { EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { fmtDateTime } from '../lib/format';
import { notifyError } from '../lib/notify';

const actionLabel = { Create: 'Tạo', Update: 'Sửa', Delete: 'Xóa' } as const;
const actionColor = { Create: 'leaf', Update: 'blue', Delete: 'red' } as const;
const entityLabel: Record<string, string> = {
  Actuator: 'Thiết bị chấp hành', Farm: 'Nông trại', Zone: 'Khu vực', Crop: 'Cây trồng', PlantingSeason: 'Vụ mùa',
  HarvestRecord: 'Thu hoạch', FarmActivity: 'Nhật ký canh tác', IrrigationSchedule: 'Lịch tưới', AutomationRule: 'Luật tự động',
  IotDevice: 'Thiết bị IoT', User: 'Người dùng', FileAttachment: 'File', Alert: 'Cảnh báo',
};

type Diff = { old: unknown; new: unknown };

export default function AuditPage() {
  const [entityType, setEntityType] = useState<string | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number | null>(null);
  const filter = { entityType: entityType ?? undefined, action: action ?? undefined, systemOnly: who ?? undefined };
  const q = useQuery({ queryKey: ['audit', filter, page], queryFn: () => api.get<Paged<AuditLog>>('/api/audit-logs', { ...filter, page, pageSize: 30 }) });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <>
      <PageHeader title="Nhật ký thao tác" description="Ai đã làm gì, lúc nào – tự động ghi lại mọi thay đổi dữ liệu"
        actions={<Button variant="default" leftSection={<IconDownload size={16} />}
          onClick={async () => { try { saveBlob(await api.blob('/api/audit-logs/export', filter), 'nhat-ky-thao-tac.csv'); } catch (e) { notifyError(e); } }}>Xuất CSV</Button>} />
      <Group mb="md" gap="sm">
        <Select placeholder="Mọi loại dữ liệu" clearable searchable value={entityType} onChange={reset(setEntityType)} w={210}
          data={Object.entries(entityLabel).map(([value, label]) => ({ value, label }))} />
        <Select placeholder="Mọi thao tác" clearable value={action} onChange={reset(setAction)} w={150}
          data={[{ value: 'Create', label: 'Tạo' }, { value: 'Update', label: 'Sửa' }, { value: 'Delete', label: 'Xóa' }]} />
        <Select placeholder="Người dùng + hệ thống" clearable value={who} onChange={reset(setWho)} w={200}
          data={[{ value: 'false', label: 'Chỉ người dùng' }, { value: 'true', label: 'Chỉ hệ thống' }]} />
      </Group>
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? <EmptyState title="Không có thao tác nào" /> : (
            <>
              <Table.ScrollContainer minWidth={720}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">Thời gian</Table.Th><Table.Th>Người thực hiện</Table.Th><Table.Th>Thao tác</Table.Th><Table.Th>Dữ liệu</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((a) => (
                      <Fragment key={a.id}>
                        <Table.Tr>
                          <Table.Td pl="lg" className="tabular" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.createdAt)}</Table.Td>
                          <Table.Td><Text fz="sm" fw={500}>{a.userName ?? '–'}</Text>{a.ipAddress && <Text fz="xs" c="dimmed">{a.ipAddress}</Text>}</Table.Td>
                          <Table.Td><Badge color={actionColor[a.action]}>{actionLabel[a.action]}</Badge></Table.Td>
                          <Table.Td>{entityLabel[a.entityType] ?? a.entityType} <Text span c="dimmed">#{a.entityId}</Text></Table.Td>
                          <Table.Td pr="lg" ta="right">
                            {a.changes && <Button size="compact-xs" variant="subtle" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>{expanded === a.id ? 'Ẩn' : 'Chi tiết'}</Button>}
                          </Table.Td>
                        </Table.Tr>
                        {expanded === a.id && a.changes && (
                          <Table.Tr><Table.Td colSpan={5} px="lg" bg="var(--mantine-color-default-hover)"><Changes json={a.changes} action={a.action} /></Table.Td></Table.Tr>
                        )}
                      </Fragment>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              <Group justify="center" pb="md"><Pager page={page} total={data.totalPages} onChange={setPage} /></Group>
            </>
          )}
        </QueryView>
      </Card>
    </>
  );
}

function Changes({ json, action }: { json: string; action: string }) {
  let data: Record<string, unknown>;
  try { data = JSON.parse(json); } catch { return <Code block>{json}</Code>; }
  const show = (v: unknown) => (v === null || v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return (
    <Table withRowBorders={false} verticalSpacing={2} fz="sm">
      <Table.Tbody>
        {Object.entries(data).map(([k, v]) => (
          <Table.Tr key={k}>
            <Table.Td w={220} c="dimmed">{k}</Table.Td>
            <Table.Td style={{ wordBreak: 'break-word' }}>
              {action === 'Update' && v && typeof v === 'object' && 'old' in v ? (
                <><Text span c="red" td="line-through">{show((v as Diff).old)}</Text> → <Text span c="leaf" fw={600}>{show((v as Diff).new)}</Text></>
              ) : show(v)}
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
