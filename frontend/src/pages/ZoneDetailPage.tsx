import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import type { Actuator, IrrigationLog, IrrigationSchedule, Paged, SensorAggregate, Zone, ZoneConditions } from '../api/types';
import { FileGallery } from '../components/FileGallery';
import { MetricTiles } from '../components/MetricTiles';
import { useToast } from '../components/Toast';
import { Badge, Card, Empty, ErrorBox, Loading, Modal, PageHeader, Switch } from '../components/ui';
import { actuatorLabel, daysLabel, fmtDateTime, fmtNumber, fmtTime, timeAgo, zoneTypeLabel } from '../utils/format';

export default function ZoneDetailPage() {
  const id = Number(useParams().id);
  const zone = useQuery({ queryKey: ['zone', id], queryFn: () => api.get<Zone>(`/api/zones/${id}`) });
  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });

  if (zone.isPending || cond.isPending) return <Loading />;
  if (zone.isError) return <ErrorBox error={zone.error} />;
  if (cond.isError) return <ErrorBox error={cond.error} />;
  const z = zone.data, c = cond.data;

  return (
    <>
      <p className="breadcrumb"><Link to={`/farms/${z.farmId}`} className="link">← Nông trại</Link></p>
      <PageHeader title={z.name}
        subtitle={`${zoneTypeLabel[z.zoneType]} · ${fmtNumber(z.areaM2)} m²${c.currentCrop ? ` · 🌱 ${c.currentCrop} (${c.activeSeasonCode})` : ''}`} />

      <Card title="Điều kiện hiện tại" actions={c.latestReading && <span className="muted small">Cập nhật {timeAgo(c.latestReading.recordedAt)}</span>}>
        <MetricTiles metrics={c.metrics} />
      </Card>

      <SensorChart zoneId={id} />

      <div className="grid-2">
        <ActuatorsCard zoneId={id} />
        <IrrigationCard zoneId={id} isOpenField={z.zoneType === 'OpenField'} />
      </div>

      <FileGallery ownerType="Zone" ownerId={id} title="Ảnh khu vực" />
    </>
  );
}

function SensorChart({ zoneId }: { zoneId: number }) {
  const [hours, setHours] = useState(24);
  const from = useMemo(() => new Date(Date.now() - hours * 3600_000).toISOString(), [hours]);
  const q = useQuery({
    queryKey: ['sensor-stats', zoneId, hours],
    queryFn: () => api.get<SensorAggregate[]>('/api/sensor-data/statistics', { zoneId, from, interval: hours > 48 ? 'Day' : 'Hour' }),
  });
  const data = (q.data ?? []).map((d) => ({
    time: hours > 48 ? new Date(d.periodStart).toLocaleDateString('vi-VN') : fmtTime(d.periodStart),
    'Nhiệt độ (°C)': d.avgTemperature, 'Độ ẩm KK (%)': d.avgHumidity, 'Độ ẩm đất (%)': d.avgSoilMoisture,
  }));

  return (
    <Card title="Diễn biến cảm biến" actions={
      <div className="segmented" role="group" aria-label="Khoảng thời gian">
        {[24, 72, 168].map((h) => (
          <button key={h} className={hours === h ? 'active' : ''} onClick={() => setHours(h)}>{h === 24 ? '24 giờ' : h === 72 ? '3 ngày' : '7 ngày'}</button>
        ))}
      </div>
    }>
      {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : data.length === 0 ? <Empty>Chưa có dữ liệu trong khoảng này</Empty> : (
        <div className="chart">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 12, fill: 'var(--muted)' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Line type="monotone" dataKey="Nhiệt độ (°C)" stroke="var(--chart-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="Độ ẩm KK (%)" stroke="var(--chart-2)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="Độ ẩm đất (%)" stroke="var(--chart-3)" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function ActuatorsCard({ zoneId }: { zoneId: number }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['actuators', zoneId], queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId, pageSize: 100 }) });
  const control = useMutation({
    mutationFn: ({ id, turnOn }: { id: number; turnOn: boolean }) =>
      api.post<Actuator>(`/api/actuators/${id}/control`, { turnOn, durationMinutes: turnOn ? 30 : undefined, reason: 'Điều khiển từ web' }),
    onSuccess: (a) => toast.show(`${a.name}: ${a.isActive ? 'đã BẬT (tự tắt sau 30 phút)' : 'đã TẮT'}`, 'success'),
    onError: (e) => toast.show(e.message, 'error'),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['actuators', zoneId] }),
  });

  return (
    <Card title="Thiết bị điều khiển">
      {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.items.length === 0 ? <Empty>Chưa có thiết bị</Empty> : (
        <ul className="list">
          {q.data.items.map((a) => (
            <li key={a.id} className="list-item">
              <div className="grow">
                <div className="strong">{a.name}</div>
                <div className="muted small">
                  {actuatorLabel[a.actuatorType]}
                  {a.isActive && a.autoOffAt && ` · tự tắt lúc ${fmtTime(a.autoOffAt)}`}
                </div>
              </div>
              {a.isActive && <Badge tone="good">Đang chạy</Badge>}
              <Switch label={`Bật/tắt ${a.name}`} checked={a.isActive}
                disabled={control.isPending && control.variables?.id === a.id}
                onChange={(on) => control.mutate({ id: a.id, turnOn: on })} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function IrrigationCard({ zoneId, isOpenField }: { zoneId: number; isOpenField: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [runOpen, setRunOpen] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const schedules = useQuery({ queryKey: ['schedules', zoneId], queryFn: () => api.get<Paged<IrrigationSchedule>>('/api/irrigation-schedules', { zoneId, pageSize: 100 }) });
  const logs = useQuery({ queryKey: ['irrigation-logs', zoneId], queryFn: () => api.get<Paged<IrrigationLog>>('/api/irrigation-schedules/logs', { zoneId, pageSize: 8 }) });

  const run = useMutation({
    mutationFn: () => api.post(`/api/zones/${zoneId}/irrigate`, { durationMinutes: minutes }),
    onSuccess: () => { toast.show(`Đã bắt đầu tưới ${minutes} phút`, 'success'); setRunOpen(false); },
    onError: (e) => toast.show(e.message, 'error'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['irrigation-logs', zoneId] }); void qc.invalidateQueries({ queryKey: ['actuators', zoneId] }); },
  });
  const toggle = useMutation({
    mutationFn: ({ id, enable }: { id: number; enable: boolean }) => api.post(`/api/irrigation-schedules/${id}/${enable ? 'enable' : 'disable'}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['schedules', zoneId] }),
  });

  return (
    <Card title="Tưới tiêu" actions={<button className="btn btn-primary btn-sm" onClick={() => setRunOpen(true)}>💧 Tưới ngay</button>}>
      <h3 className="subhead">Lịch tưới</h3>
      {schedules.isPending ? <Loading /> : schedules.isError ? <ErrorBox error={schedules.error} /> : schedules.data.items.length === 0 ? <Empty>Chưa có lịch tưới</Empty> : (
        <ul className="list">
          {schedules.data.items.map((s) => (
            <li key={s.id} className="list-item">
              <div className="grow">
                <div className="strong">{s.startTime.slice(0, 5)} · {s.title}</div>
                <div className="muted small">
                  {daysLabel(s.daysOfWeek)} · {s.durationMinutes} phút
                  {s.skipIfSoilMoistureAbove != null && ` · bỏ qua nếu đất ≥ ${s.skipIfSoilMoistureAbove}%`}
                  {s.skipIfRainMm != null && (isOpenField ? ` · hoãn nếu mưa ≥ ${s.skipIfRainMm} mm` : ' · (ngưỡng mưa chỉ áp dụng ngoài trời)')}
                </div>
              </div>
              <Switch label={`Bật/tắt lịch ${s.title}`} checked={s.isEnabled} onChange={(on) => toggle.mutate({ id: s.id, enable: on })} />
            </li>
          ))}
        </ul>
      )}

      <h3 className="subhead">Lần tưới gần đây</h3>
      {logs.isPending ? <Loading /> : logs.isError ? <ErrorBox error={logs.error} /> : logs.data.items.length === 0 ? <Empty>Chưa có lần tưới nào</Empty> : (
        <ul className="list compact">
          {logs.data.items.map((l) => (
            <li key={l.id} className="list-item">
              <span className="muted small nowrap">{fmtDateTime(l.startedAt)}</span>
              <span className="grow small">
                {l.actuatorCount > 0 ? `Tưới ${l.durationMinutes} phút${l.waterVolumeLiters ? ` · ${fmtNumber(l.waterVolumeLiters)} lít` : ''}` : l.notes}
              </span>
              <Badge tone={l.actuatorCount > 0 ? 'good' : 'neutral'}>{l.source === 'Schedule' ? 'Theo lịch' : l.source === 'Manual' ? 'Thủ công' : 'Tự động'}</Badge>
            </li>
          ))}
        </ul>
      )}

      {runOpen && (
        <Modal title="Tưới ngay" onClose={() => setRunOpen(false)}
          footer={<><button className="btn btn-ghost" onClick={() => setRunOpen(false)}>Hủy</button>
            <button className="btn btn-primary" onClick={() => run.mutate()} disabled={run.isPending}>Bắt đầu tưới</button></>}>
          <label className="field">
            <span>Thời gian tưới (phút)</span>
            <input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label>
          <p className="muted small">Toàn bộ máy bơm và van tưới của khu vực sẽ bật, rồi tự tắt sau {minutes} phút.</p>
        </Modal>
      )}
    </Card>
  );
}
