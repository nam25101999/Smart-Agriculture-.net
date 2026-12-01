import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, saveBlob } from '../api/client';
import type { Farm, Paged, ProductionReport } from '../api/types';
import { useToast } from '../components/Toast';
import { Card, Empty, ErrorBox, Loading, PageHeader, Stat } from '../components/ui';
import { fmtMoney, fmtMoneyShort, fmtNumber, seasonStatusLabel } from '../utils/format';

export default function ReportsPage() {
  const toast = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | ''>('');
  const [farmId, setFarmId] = useState<number | ''>('');
  const [busy, setBusy] = useState<'' | 'excel' | 'pdf'>('');
  const params = { year, month: month || undefined, farmId: farmId || undefined };

  const farms = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }) });
  const q = useQuery({ queryKey: ['report', year, month, farmId], queryFn: () => api.get<ProductionReport>('/api/reports/production', params) });

  async function download(kind: 'excel' | 'pdf') {
    setBusy(kind);
    try {
      const blob = await api.blob(`/api/reports/production/${kind}`, params);
      saveBlob(blob, `bao-cao-${year}${month ? `-${String(month).padStart(2, '0')}` : ''}.${kind === 'excel' ? 'xlsx' : 'pdf'}`);
    } catch (e) {
      toast.show((e as Error).message, 'error');
    } finally {
      setBusy('');
    }
  }

  const r = q.data;
  const chart = r?.byMonth.map((m) => ({ name: `T${m.month}`, 'Doanh thu': m.revenue, 'Chi phí': m.cost, 'Lợi nhuận': m.profit })) ?? [];

  return (
    <>
      <PageHeader title="Báo cáo sản xuất" actions={
        <>
          <button className="btn" onClick={() => download('excel')} disabled={!!busy}>{busy === 'excel' ? 'Đang tạo…' : '⬇ Excel'}</button>
          <button className="btn btn-primary" onClick={() => download('pdf')} disabled={!!busy}>{busy === 'pdf' ? 'Đang tạo…' : '⬇ PDF'}</button>
        </>
      } />
      <div className="toolbar">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Năm">
          {Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map((y) => <option key={y} value={y}>Năm {y}</option>)}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value ? Number(e.target.value) : '')} aria-label="Tháng">
          <option value="">Cả năm</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Tháng {m}</option>)}
        </select>
        <select value={farmId} onChange={(e) => setFarmId(e.target.value ? Number(e.target.value) : '')} aria-label="Nông trại">
          <option value="">Tất cả nông trại</option>
          {farms.data?.items.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>

      {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : r && (
        <>
          <div className="stats">
            <Stat label="Sản lượng" value={`${fmtNumber(r.totals.harvestKg, 1)} kg`} hint={`${r.totals.harvestCount} lần thu hoạch`} />
            <Stat label="Doanh thu" value={fmtMoneyShort(r.totals.revenue)} />
            <Stat label="Chi phí" value={fmtMoneyShort(r.totals.cost)} hint={`${r.totals.activityCount} công việc`} />
            <Stat label="Lợi nhuận" value={fmtMoneyShort(r.totals.profit)} tone={r.totals.profit < 0 ? 'bad' : 'good'}
              hint={r.totals.profitMarginPercent != null ? `Tỷ suất ${fmtNumber(r.totals.profitMarginPercent, 1)}%` : undefined} />
          </div>

          {!month && (
            <Card title="Theo tháng">
              <div className="chart">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={chart} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
                    <YAxis tickFormatter={fmtMoneyShort} tick={{ fontSize: 12, fill: 'var(--muted)' }} tickLine={false} axisLine={false} width={56} />
                    <Tooltip formatter={(v) => fmtMoney(Number(v))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8 }} />
                    <Legend wrapperStyle={{ fontSize: 13 }} />
                    <Bar dataKey="Doanh thu" fill="var(--chart-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Chi phí" fill="var(--chart-4)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Lợi nhuận" fill="var(--chart-3)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <div className="grid-2">
            <Card title="Theo vụ mùa">
              {r.bySeason.length === 0 ? <Empty>Không có số liệu trong kỳ</Empty> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Vụ</th><th>Trạng thái</th><th className="num">Sản lượng</th><th className="num">Lợi nhuận</th></tr></thead>
                    <tbody>
                      {r.bySeason.map((s) => (
                        <tr key={s.seasonId}>
                          <td><div className="strong">{s.seasonCode}</div><div className="muted small">{s.cropName} · {s.zoneName}</div></td>
                          <td>{seasonStatusLabel[s.status]}</td>
                          <td className="num">{fmtNumber(s.harvestKg, 1)} kg</td>
                          <td className={`num ${s.profit < 0 ? 'text-bad' : ''}`}>{fmtMoney(s.profit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <Card title="Chi phí theo công việc">
              {r.costByActivity.length === 0 ? <Empty>Không có chi phí trong kỳ</Empty> : (
                <ul className="list compact">
                  {r.costByActivity.map((c) => (
                    <li key={c.activityType} className="list-item">
                      <span className="grow">{c.label} <span className="muted small">× {c.count}</span></span>
                      <span className="strong">{fmtMoney(c.cost)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
