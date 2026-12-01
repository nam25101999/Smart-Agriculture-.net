import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Overview } from '../api/types';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, Progress, Stat, severityTone } from '../components/ui';
import { fmtDate, fmtMoneyShort, fmtNumber, severityLabel, timeAgo } from '../utils/format';

export default function DashboardPage() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/dashboard/overview'), refetchInterval: 60_000 });
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox error={q.error} />;
  const o = q.data;
  const a = o.unresolvedAlerts;

  return (
    <>
      <PageHeader title="Tổng quan" subtitle={`${o.farmCount} nông trại · ${o.zoneCount} khu vực · ${fmtNumber(o.totalAreaM2)} m²`} />

      <div className="stats">
        <Stat label="Thiết bị trực tuyến" value={`${o.onlineDevices}/${o.deviceCount}`}
          tone={o.offlineDevices > 0 ? 'warn' : 'good'} hint={o.offlineDevices > 0 ? `${o.offlineDevices} thiết bị mất kết nối` : 'Tất cả hoạt động'} />
        <Stat label="Cảnh báo chưa xử lý" value={a.total} tone={a.critical > 0 ? 'bad' : a.total > 0 ? 'warn' : 'good'}
          hint={a.total > 0 ? `${a.critical} khẩn cấp · ${a.warning} cảnh báo` : 'Không có cảnh báo'} />
        <Stat label="Thiết bị đang chạy" value={o.activeActuators} hint="Bơm, van, quạt, đèn…" />
        <Stat label="Tưới hôm nay" value={`${o.irrigationRunsToday} lần`} hint={`${fmtNumber(o.waterUsedLitersToday)} lít nước`} />
        <Stat label="Vụ đang trồng" value={o.activeSeasons} />
        <Stat label="Thu hoạch tháng này" value={`${fmtNumber(o.harvestKgThisMonth, 1)} kg`} />
        <Stat label="Doanh thu tháng" value={fmtMoneyShort(o.revenueThisMonth)} />
        <Stat label="Lợi nhuận tháng" value={fmtMoneyShort(o.revenueThisMonth - o.costThisMonth)}
          tone={o.revenueThisMonth - o.costThisMonth < 0 ? 'bad' : undefined} hint={`Chi phí ${fmtMoneyShort(o.costThisMonth)}`} />
      </div>

      <div className="grid-2">
        <Card title="Cảnh báo gần đây" actions={<Link to="/alerts" className="link">Xem tất cả</Link>}>
          {o.recentAlerts.length === 0 ? <Empty>Không có cảnh báo nào 🎉</Empty> : (
            <ul className="list">
              {o.recentAlerts.map((al) => (
                <li key={al.id} className="list-item">
                  <Badge tone={severityTone(al.severity)}>{severityLabel[al.severity]}</Badge>
                  <div className="grow">
                    <div className="strong">{al.title}</div>
                    <div className="muted small">{al.message}</div>
                  </div>
                  <span className="muted small nowrap">{timeAgo(al.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Sắp thu hoạch">
          {o.upcomingHarvests.length === 0 ? <Empty>Chưa có vụ mùa đang trồng</Empty> : (
            <ul className="list">
              {o.upcomingHarvests.map((s) => (
                <li key={s.seasonId} className="list-item column">
                  <div className="row-between">
                    <span className="strong">{s.cropName} <span className="muted">· {s.zoneName}</span></span>
                    <span className="muted small">{s.daysToHarvest != null ? (s.daysToHarvest >= 0 ? `còn ${s.daysToHarvest} ngày` : `trễ ${-s.daysToHarvest} ngày`) : '–'}</span>
                  </div>
                  <Progress value={s.progressPercent} />
                  <div className="muted small">{s.seasonCode} · dự kiến {fmtDate(s.expectedHarvestDate)}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
