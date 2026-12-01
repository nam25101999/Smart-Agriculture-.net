import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Farm, FarmSummary, Weather } from '../api/types';
import { FileGallery } from '../components/FileGallery';
import { MetricTiles } from '../components/MetricTiles';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, Stat } from '../components/ui';
import { fmtMoneyShort, fmtNumber, timeAgo } from '../utils/format';
import { FarmForm } from './FarmsPage';

export default function FarmDetailPage() {
  const id = Number(useParams().id);
  const [editing, setEditing] = useState(false);
  const farm = useQuery({ queryKey: ['farm', id], queryFn: () => api.get<Farm>(`/api/farms/${id}`) });
  const summary = useQuery({ queryKey: ['farm-summary', id], queryFn: () => api.get<FarmSummary>(`/api/farms/${id}/summary`), refetchInterval: 60_000 });

  if (farm.isPending || summary.isPending) return <Loading />;
  if (farm.isError) return <ErrorBox error={farm.error} />;
  if (summary.isError) return <ErrorBox error={summary.error} />;
  const f = farm.data, s = summary.data;

  return (
    <>
      <PageHeader title={f.name} subtitle={`${f.location} · ${fmtNumber(f.areaM2)} m²`}
        actions={<button className="btn" onClick={() => setEditing(true)}>Sửa</button>} />

      <div className="stats">
        <Stat label="Khu vực" value={s.zoneCount} />
        <Stat label="Thiết bị trực tuyến" value={`${s.onlineDeviceCount}/${s.deviceCount}`} tone={s.onlineDeviceCount < s.deviceCount ? 'warn' : 'good'} />
        <Stat label="Vụ đang trồng" value={s.activeSeasonCount} />
        <Stat label="Cảnh báo" value={s.unresolvedAlertCount} tone={s.unresolvedAlertCount > 0 ? 'warn' : 'good'} />
        <Stat label="Tổng thu hoạch" value={`${fmtNumber(s.totalHarvestKg, 1)} kg`} hint={fmtMoneyShort(s.totalRevenue)} />
      </div>

      <WeatherCard farm={f} />

      <h2 className="section-title">Khu vực canh tác</h2>
      {s.zones.length === 0 ? <Card><Empty>Nông trại chưa có khu vực nào</Empty></Card> : (
        <div className="cards">
          {s.zones.map((z) => (
            <Link key={z.zoneId} to={`/zones/${z.zoneId}`} className="card card-link">
              <div className="row-between">
                <h2>{z.zoneName}</h2>
                {z.unresolvedAlerts > 0 && <Badge tone="warn">{z.unresolvedAlerts} cảnh báo</Badge>}
              </div>
              <p className="muted small">
                {z.currentCrop ? `🌱 ${z.currentCrop} · ${z.activeSeasonCode}` : 'Chưa trồng'}
                {z.activeActuators > 0 && ` · ${z.activeActuators} thiết bị đang chạy`}
              </p>
              <MetricTiles metrics={z.metrics.filter((m) => ['Temperature', 'Humidity', 'SoilMoisture'].includes(m.metric))} />
              {z.latestReading && <p className="muted small">Cập nhật {timeAgo(z.latestReading.recordedAt)}</p>}
            </Link>
          ))}
        </div>
      )}

      <div className="spacer" />
      <FileGallery ownerType="Farm" ownerId={id} />
      {editing && <FarmForm farm={f} onClose={() => setEditing(false)} />}
    </>
  );
}

function WeatherCard({ farm }: { farm: Farm }) {
  const hasCoords = farm.latitude != null && farm.longitude != null;
  const q = useQuery({
    queryKey: ['weather', farm.id], enabled: hasCoords, staleTime: 15 * 60_000, retry: false,
    queryFn: () => api.get<Weather>(`/api/farms/${farm.id}/weather`),
  });

  if (!hasCoords) return <Card title="Thời tiết"><p className="muted">Thêm tọa độ cho nông trại (nút “Sửa”) để xem dự báo và tự hoãn tưới khi trời mưa.</p></Card>;
  if (q.isPending) return <Card title="Thời tiết"><Loading /></Card>;
  if (q.isError) return <Card title="Thời tiết"><ErrorBox error={q.error} /></Card>;
  const w = q.data;
  return (
    <Card title="Thời tiết" actions={<span className="muted small">Mưa 24h tới: <strong>{fmtNumber(w.rainNext24hMm, 1)} mm</strong></span>}>
      <div className="weather">
        {w.current && (
          <div className="weather-now">
            <div className="weather-temp">{fmtNumber(w.current.temperatureC, 0)}°</div>
            <div>
              <div className="strong">{w.current.description}</div>
              <div className="muted small">Độ ẩm {fmtNumber(w.current.humidityPercent)}% · Gió {fmtNumber(w.current.windSpeedKmh)} km/h</div>
            </div>
          </div>
        )}
        <div className="forecast">
          {w.daily.map((d) => (
            <div key={d.date} className="forecast-day">
              <div className="small strong">{new Date(`${d.date}T00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric' })}</div>
              <div className="small muted">{d.description}</div>
              <div className="small">{fmtNumber(d.temperatureMinC)}°–{fmtNumber(d.temperatureMaxC)}°</div>
              <div className={`small ${(d.precipitationMm ?? 0) >= 5 ? 'text-info strong' : 'muted'}`}>💧 {fmtNumber(d.precipitationMm, 1)} mm</div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
