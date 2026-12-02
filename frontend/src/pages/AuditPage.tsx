import { Badge, Button, Card, Code, Group, Select, Table, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { AuditLog, Paged } from '../api/types';
import { EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtDateTime } from '../lib/format';
import { notifyError } from '../lib/notify';

const actionColor = { Create: 'leaf', Update: 'blue', Delete: 'red' } as const;

type Diff = { old: unknown; new: unknown };

export default function AuditPage() {
  const { lang, t } = useI18n();
  const actionLabel = lang === 'en'
    ? { Create: 'Create', Update: 'Update', Delete: 'Delete' } as const
    : { Create: 'Tạo', Update: 'Sửa', Delete: 'Xóa' } as const;
  const entityLabel: Record<string, string> = lang === 'en' ? {
    Actuator: 'Actuator', Farm: 'Farm', Zone: 'Zone', Crop: 'Crop', PlantingSeason: 'Season',
    HarvestRecord: 'Harvest', FarmActivity: 'Activity Log', IrrigationSchedule: 'Schedule', AutomationRule: 'Automation Rule',
    IotDevice: 'IoT Device', User: 'User', FileAttachment: 'File', Alert: 'Alert', FarmMember: 'Farm Member',
  } : {
    Actuator: 'Thiết bị chấp hành', Farm: 'Nông trại', Zone: 'Khu vực', Crop: 'Cây trồng', PlantingSeason: 'Vụ mùa',
    HarvestRecord: 'Thu hoạch', FarmActivity: 'Nhật ký canh tác', IrrigationSchedule: 'Lịch tưới', AutomationRule: 'Luật tự động',
    IotDevice: 'Thiết bị IoT', User: 'Người dùng', FileAttachment: 'File', Alert: 'Cảnh báo', FarmMember: 'Thành viên nông trại',
  };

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
      <PageHeader title={t('audit.title')} description={t('audit.desc')}
        actions={<Button variant="default" leftSection={<IconDownload size={16} />}
          onClick={async () => { try { saveBlob(await api.blob('/api/audit-logs/export', filter), 'audit-logs.csv'); } catch (e) { notifyError(e); } }}>{t('common.exportCsv')}</Button>} />
      <Group mb="md" gap="sm">
        <Select placeholder={t('audit.allEntities')} clearable searchable value={entityType} onChange={reset(setEntityType)} w={210}
          data={Object.entries(entityLabel).map(([value, label]) => ({ value, label }))} />
        <Select placeholder={t('audit.allActions')} clearable value={action} onChange={reset(setAction)} w={150}
          data={[
            { value: 'Create', label: actionLabel.Create },
            { value: 'Update', label: actionLabel.Update },
            { value: 'Delete', label: actionLabel.Delete },
          ]} />
        <Select placeholder={t('audit.whoAll')} clearable value={who} onChange={reset(setWho)} w={200}
          data={[{ value: 'false', label: t('audit.whoUsers') }, { value: 'true', label: t('audit.whoSystem') }]} />
      </Group>
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? <EmptyState title={t('audit.empty')} /> : (
            <>
              <Table.ScrollContainer minWidth={720}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">{t('audit.colTime')}</Table.Th><Table.Th>{t('audit.colActor')}</Table.Th><Table.Th>{t('audit.colAction')}</Table.Th><Table.Th>{t('audit.colEntity')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((a) => (
                      <Fragment key={a.id}>
                        <Table.Tr>
                          <Table.Td pl="lg" className="tabular" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.createdAt)}</Table.Td>
                          <Table.Td><Text fz="sm" fw={500}>{a.userName ?? '–'}</Text>{a.ipAddress && <Text fz="xs" c="dimmed">{a.ipAddress}</Text>}</Table.Td>
                          <Table.Td><Badge color={actionColor[a.action]}>{actionLabel[a.action]}</Badge></Table.Td>
                          <Table.Td>{entityLabel[a.entityType] ?? a.entityType} <Text span c="dimmed">#{a.entityId}</Text></Table.Td>
                          <Table.Td pr="lg" ta="right">
                            {a.changes && <Button size="compact-xs" variant="subtle" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>{expanded === a.id ? t('common.hide') : t('common.details')}</Button>}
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
