import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Farm, FarmSummary, Paged, Weather } from '../api/types';
import { Badge, Card, Empty, ErrorText, Loading, Row, Screen, Stat, StatGrid, T } from '../components/ui';
import type { FarmStackParams } from '../navigation';
import { fmtNumber, metricLabel, timeAgo } from '../utils/format';

export function FarmsScreen({ navigation }: NativeStackScreenProps<FarmStackParams, 'Farms'>) {
  const q = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }) });
  if (q.isPending) return <Loading />;
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.isError ? <ErrorText error={q.error} /> : q.data.items.length === 0 ? <Empty>Chưa có nông trại</Empty> : (
        <Card>
          {q.data.items.map((f, i) => (
            <Row key={f.id} last={i === q.data.items.length - 1} onPress={() => navigation.navigate('FarmDetail', { id: f.id, name: f.name })}>
              <View style={{ flex: 1 }}>
                <T bold>{f.name}</T>
                <T muted small>{f.location} · {fmtNumber(f.areaM2)} m²</T>
              </View>
              <T muted style={{ fontSize: 20 }}>›</T>
            </Row>
          ))}
        </Card>
      )}
    </Screen>
  );
}

export function FarmDetailScreen({ route, navigation }: NativeStackScreenProps<FarmStackParams, 'FarmDetail'>) {
  const { id } = route.params;
  const farm = useQuery({ queryKey: ['farm', id], queryFn: () => api.get<Farm>(`/api/farms/${id}`) });
  const summary = useQuery({ queryKey: ['farm-summary', id], queryFn: () => api.get<FarmSummary>(`/api/farms/${id}/summary`) });
  const hasCoords = farm.data?.latitude != null && farm.data?.longitude != null;
  const weather = useQuery({
    queryKey: ['weather', id], enabled: hasCoords, retry: false, staleTime: 15 * 60_000,
    queryFn: () => api.get<Weather>(`/api/farms/${id}/weather`),
  });

  if (summary.isPending) return <Loading />;
  const refresh = () => { void summary.refetch(); void weather.refetch(); };
  return (
    <Screen refreshing={summary.isRefetching} onRefresh={refresh}>
      {summary.isError ? <ErrorText error={summary.error} /> : (
        <>
          {farm.data?.location ? <T muted small>📍 {farm.data.location}</T> : null}
          <StatGrid>
            <Stat label="Thiết bị online" value={`${summary.data.onlineDeviceCount}/${summary.data.deviceCount}`} tone={summary.data.onlineDeviceCount < summary.data.deviceCount ? 'warn' : 'good'} />
            <Stat label="Cảnh báo" value={summary.data.unresolvedAlertCount} tone={summary.data.unresolvedAlertCount ? 'warn' : 'good'} />
          </StatGrid>

          <Card title="Thời tiết" right={weather.data ? <T muted small>Mưa 24h: {fmtNumber(weather.data.rainNext24hMm, 1)} mm</T> : undefined}>
            {!hasCoords ? <T muted small>Nông trại chưa có tọa độ – thêm trên web để xem dự báo.</T>
              : weather.isPending ? <Loading /> : weather.isError ? <ErrorText error={weather.error} /> : (
                <View style={{ gap: 8 }}>
                  {weather.data.current && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <T style={{ fontSize: 40, fontWeight: '700' }}>{fmtNumber(weather.data.current.temperatureC)}°</T>
                      <View>
                        <T bold>{weather.data.current.description}</T>
                        <T muted small>Độ ẩm {fmtNumber(weather.data.current.humidityPercent)}%</T>
                      </View>
                    </View>
                  )}
                  {weather.data.daily.slice(0, 5).map((d) => (
                    <View key={d.date} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T small style={{ width: 70 }}>{new Date(`${d.date}T00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric' })}</T>
                      <T small muted style={{ flex: 1 }}>{d.description}</T>
                      <T small>{fmtNumber(d.temperatureMinC)}–{fmtNumber(d.temperatureMaxC)}°  💧{fmtNumber(d.precipitationMm, 1)}</T>
                    </View>
                  ))}
                </View>
              )}
          </Card>

          <Card title="Khu vực canh tác">
            {summary.data.zones.length === 0 ? <Empty>Chưa có khu vực</Empty> : summary.data.zones.map((z, i) => (
              <Row key={z.zoneId} last={i === summary.data.zones.length - 1} onPress={() => navigation.navigate('Zone', { id: z.zoneId, name: z.zoneName })}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <T bold>{z.zoneName}</T>
                    {z.unresolvedAlerts > 0 && <Badge tone="warn">{`${z.unresolvedAlerts} cảnh báo`}</Badge>}
                  </View>
                  <T muted small>{z.currentCrop ? `🌱 ${z.currentCrop}` : 'Chưa trồng'}{z.latestReading ? ` · ${timeAgo(z.latestReading.recordedAt)}` : ''}</T>
                  <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                    {z.metrics.filter((m) => ['Temperature', 'Humidity', 'SoilMoisture'].includes(m.metric)).map((m) => (
                      <T key={m.metric} small style={{ fontWeight: m.status === 'High' || m.status === 'Low' ? '700' : '400' }}>
                        {metricLabel[m.metric]?.label}: {fmtNumber(m.value, 1)}{metricLabel[m.metric]?.unit}{m.status === 'High' ? ' ↑' : m.status === 'Low' ? ' ↓' : ''}
                      </T>
                    ))}
                  </View>
                </View>
                <T muted style={{ fontSize: 20 }}>›</T>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
