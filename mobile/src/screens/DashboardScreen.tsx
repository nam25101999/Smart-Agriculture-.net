import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Overview } from '../api/types';
import { Badge, Card, Empty, ErrorText, Loading, Progress, Row, Screen, Stat, StatGrid, T, severityTone } from '../components/ui';
import { fmtDate, fmtMoneyShort, fmtNumber, severityLabel, timeAgo } from '../utils/format';

export default function DashboardScreen() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/dashboard/overview'), refetchInterval: 60_000 });
  if (q.isPending) return <Loading />;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.isError ? <ErrorText error={q.error} /> : (() => {
        const o = q.data;
        const a = o.unresolvedAlerts;
        return (
          <>
            <T muted small>{`${o.farmCount} nông trại · ${o.zoneCount} khu vực · ${fmtNumber(o.totalAreaM2)} m²`}</T>
            <StatGrid>
              <Stat label="Thiết bị online" value={`${o.onlineDevices}/${o.deviceCount}`} tone={o.offlineDevices ? 'warn' : 'good'} />
              <Stat label="Cảnh báo" value={a.total} tone={a.critical ? 'bad' : a.total ? 'warn' : 'good'} hint={a.total ? `${a.critical} khẩn cấp` : 'Không có'} />
              <Stat label="Đang chạy" value={o.activeActuators} hint="bơm, van, quạt…" />
              <Stat label="Tưới hôm nay" value={`${o.irrigationRunsToday} lần`} hint={`${fmtNumber(o.waterUsedLitersToday)} lít`} />
              <Stat label="Thu hoạch tháng" value={`${fmtNumber(o.harvestKgThisMonth, 1)} kg`} />
              <Stat label="Lợi nhuận tháng" value={fmtMoneyShort(o.revenueThisMonth - o.costThisMonth)} />
            </StatGrid>

            <Card title="Cảnh báo gần đây">
              {o.recentAlerts.length === 0 ? <Empty>Không có cảnh báo 🎉</Empty> : o.recentAlerts.map((al, i) => (
                <Row key={al.id} last={i === o.recentAlerts.length - 1}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Badge tone={severityTone(al.severity)}>{severityLabel[al.severity]}</Badge>
                      <T muted small>{timeAgo(al.createdAt)}</T>
                    </View>
                    <T bold>{al.title}</T>
                    <T muted small>{al.message}</T>
                  </View>
                </Row>
              ))}
            </Card>

            <Card title="Sắp thu hoạch">
              {o.upcomingHarvests.length === 0 ? <Empty>Chưa có vụ đang trồng</Empty> : o.upcomingHarvests.map((s, i) => (
                <Row key={s.seasonId} last={i === o.upcomingHarvests.length - 1}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T bold>{s.cropName} <T muted>· {s.zoneName}</T></T>
                      <T muted small>{s.daysToHarvest != null ? (s.daysToHarvest >= 0 ? `còn ${s.daysToHarvest} ngày` : 'đã đến hạn') : ''}</T>
                    </View>
                    <Progress value={s.progressPercent} />
                    <T muted small>Dự kiến {fmtDate(s.expectedHarvestDate)}</T>
                  </View>
                </Row>
              ))}
            </Card>
          </>
        );
      })()}
    </Screen>
  );
}
