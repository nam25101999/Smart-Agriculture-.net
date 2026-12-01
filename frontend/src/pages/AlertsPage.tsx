import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import type { Alert, Paged } from '../api/types';
import { useToast } from '../components/Toast';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, severityTone } from '../components/ui';
import { fmtDateTime, severityLabel } from '../utils/format';

export default function AlertsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [resolved, setResolved] = useState(false);
  const [severity, setSeverity] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['alerts', resolved, severity, page],
    queryFn: () => api.get<Paged<Alert>>('/api/alerts', { isResolved: resolved, severity: severity || undefined, page, pageSize: 20 }),
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['alerts'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); };
  const resolve = useMutation({ mutationFn: (id: number) => api.post(`/api/alerts/${id}/resolve`), onSettled: refresh });
  const resolveAll = useMutation({
    mutationFn: () => api.post('/api/alerts/resolve-all'),
    onSuccess: () => toast.show('Đã xử lý tất cả cảnh báo', 'success'),
    onSettled: refresh,
  });

  return (
    <>
      <PageHeader title="Cảnh báo" actions={!resolved && (q.data?.totalCount ?? 0) > 0 &&
        <button className="btn" onClick={() => confirm('Đánh dấu tất cả cảnh báo là đã xử lý?') && resolveAll.mutate()}>Xử lý tất cả</button>} />
      <div className="toolbar">
        <div className="segmented">
          <button className={!resolved ? 'active' : ''} onClick={() => { setResolved(false); setPage(1); }}>Chưa xử lý</button>
          <button className={resolved ? 'active' : ''} onClick={() => { setResolved(true); setPage(1); }}>Đã xử lý</button>
        </div>
        <select value={severity} onChange={(e) => { setSeverity(e.target.value); setPage(1); }} aria-label="Mức độ">
          <option value="">Mọi mức độ</option>
          <option value="Critical">Khẩn cấp</option>
          <option value="Warning">Cảnh báo</option>
          <option value="Info">Thông tin</option>
        </select>
      </div>
      <Card>
        {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.items.length === 0 ? <Empty>Không có cảnh báo</Empty> : (
          <ul className="list">
            {q.data.items.map((a) => (
              <li key={a.id} className="list-item">
                <Badge tone={severityTone(a.severity)}>{severityLabel[a.severity]}</Badge>
                <div className="grow">
                  <div className="strong">{a.title}</div>
                  <div className="muted small">{a.message}</div>
                  <div className="muted small">{fmtDateTime(a.createdAt)}{a.isResolved && ` · xử lý bởi ${a.resolvedBy ?? '–'} lúc ${fmtDateTime(a.resolvedAt)}`}</div>
                </div>
                {!a.isResolved && <button className="btn btn-sm" disabled={resolve.isPending} onClick={() => resolve.mutate(a.id)}>Đã xử lý</button>}
              </li>
            ))}
          </ul>
        )}
        {q.data && q.data.totalPages > 1 && <Pager page={page} total={q.data.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}

export function Pager({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  return (
    <div className="pager">
      <button className="btn btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Trước</button>
      <span className="muted small">Trang {page}/{total}</span>
      <button className="btn btn-sm" disabled={page >= total} onClick={() => onChange(page + 1)}>Sau ›</button>
    </div>
  );
}
