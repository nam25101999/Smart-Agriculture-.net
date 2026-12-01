import { useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { AuditLog, Paged } from '../api/types';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader } from '../components/ui';
import { fmtDateTime } from '../utils/format';
import { Pager } from './AlertsPage';

const actionLabel = { Create: 'Tạo', Update: 'Sửa', Delete: 'Xóa' } as const;
const actionTone = { Create: 'good', Update: 'info', Delete: 'bad' } as const;
const entityTypes = ['Actuator', 'Farm', 'Zone', 'Crop', 'PlantingSeason', 'HarvestRecord', 'FarmActivity', 'IrrigationSchedule', 'AutomationRule', 'IotDevice', 'User', 'FileAttachment'];

export default function AuditPage() {
  const [filters, setFilters] = useState({ entityType: '', action: '', systemOnly: '' });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number | null>(null);
  const query = { ...filters, systemOnly: filters.systemOnly === '' ? undefined : filters.systemOnly, page, pageSize: 30 };
  const q = useQuery({ queryKey: ['audit', filters, page], queryFn: () => api.get<Paged<AuditLog>>('/api/audit-logs', query) });
  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLSelectElement>) => { setFilters({ ...filters, [k]: e.target.value }); setPage(1); };

  return (
    <>
      <PageHeader title="Nhật ký thao tác" subtitle="Ai đã làm gì, lúc nào – tự động ghi lại mọi thay đổi dữ liệu."
        actions={<button className="btn" onClick={async () => saveBlob(await api.blob('/api/audit-logs/export', { ...query, page: undefined, pageSize: undefined }), 'nhat-ky-thao-tac.csv')}>⬇ CSV</button>} />
      <div className="toolbar">
        <select value={filters.entityType} onChange={set('entityType')} aria-label="Loại dữ liệu">
          <option value="">Mọi loại dữ liệu</option>
          {entityTypes.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={filters.action} onChange={set('action')} aria-label="Thao tác">
          <option value="">Mọi thao tác</option>
          <option value="Create">Tạo</option><option value="Update">Sửa</option><option value="Delete">Xóa</option>
        </select>
        <select value={filters.systemOnly} onChange={set('systemOnly')} aria-label="Người thực hiện">
          <option value="">Người dùng + hệ thống</option>
          <option value="false">Chỉ người dùng</option>
          <option value="true">Chỉ hệ thống</option>
        </select>
      </div>
      <Card>
        {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.items.length === 0 ? <Empty>Không có thao tác nào</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Dữ liệu</th><th /></tr></thead>
              <tbody>
                {q.data.items.map((a) => (
                  <Fragment key={a.id}>
                    <tr>
                      <td className="nowrap">{fmtDateTime(a.createdAt)}</td>
                      <td>{a.userName ?? '–'}{a.ipAddress && <div className="muted small">{a.ipAddress}</div>}</td>
                      <td><Badge tone={actionTone[a.action]}>{actionLabel[a.action]}</Badge></td>
                      <td>{a.entityType} <span className="muted">#{a.entityId}</span></td>
                      <td className="actions">{a.changes && <button className="btn btn-sm btn-ghost" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>{expanded === a.id ? 'Ẩn' : 'Chi tiết'}</button>}</td>
                    </tr>
                    {expanded === a.id && a.changes && (
                      <tr className="detail-row"><td colSpan={5}><Changes json={a.changes} action={a.action} /></td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {q.data && q.data.totalPages > 1 && <Pager page={page} total={q.data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}

type Diff = { old: unknown; new: unknown };

function Changes({ json, action }: { json: string; action: string }) {
  let data: Record<string, unknown>;
  try { data = JSON.parse(json); } catch { return <pre className="mono small">{json}</pre>; }
  const show = (v: unknown) => (v === null || v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return (
    <dl className="changes">
      {Object.entries(data).map(([k, v]) => (
        <Fragment key={k}>
          <dt>{k}</dt>
          <dd>{action === 'Update' && v && typeof v === 'object' && 'old' in v
            ? <><span className="text-bad strike">{show((v as Diff).old)}</span> → <span className="text-good">{show((v as Diff).new)}</span></>
            : show(v)}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
