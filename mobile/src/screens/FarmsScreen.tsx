import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Farm, FarmSummary, Paged, Weather } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { FarmFormModal, ZoneFormModal } from '../components/crudModals';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, Stat, StatGrid, T } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams } from '../navigation';
import { fmtNumber, getLabels, timeAgo } from '../utils/format';

const farmRoleTone = (r?: string | null) => (r === 'Owner' ? 'good' : r === 'Worker' ? 'info' : 'neutral');

export function FarmsScreen({ navigation }: NativeStackScreenProps<FarmStackParams, 'Farms'>) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }) });
  if (q.isPending) return <Loading />;
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ alignItems: 'flex-end' }}>
        <Button small variant="primary" title={t('farm.add')} onPress={() => setAdding(true)} />
      </View>
      {adding && (
        <FarmFormModal onClose={() => setAdding(false)} onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['farms'] });
          void qc.invalidateQueries({ queryKey: ['overview'] });
        }} />
      )}
      {q.isError ? <ErrorText error={q.error} /> : q.data.items.length === 0 ? <Empty>{t('farms.empty')}</Empty> : (
        <Card>
          {q.data.items.map((f, i) => (
            <Row key={f.id} last={i === q.data.items.length - 1} onPress={() => navigation.navigate('FarmDetail', { id: f.id, name: f.name })}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <T bold>{f.name}</T>
                  {f.myRole && f.myRole !== 'Owner' && (
                    <Badge tone={farmRoleTone(f.myRole)}>{L.farmRoleLabel[f.myRole] ?? f.myRole}</Badge>
                  )}
                </View>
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
  const { canManage } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [addingZone, setAddingZone] = useState(false);
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const farm = useQuery({ queryKey: ['farm', id], queryFn: () => api.get<Farm>(`/api/farms/${id}`) });
  const summary = useQuery({ queryKey: ['farm-summary', id], queryFn: () => api.get<FarmSummary>(`/api/farms/${id}/summary`) });
  const hasCoords = farm.data?.latitude != null && farm.data?.longitude != null;
  const weather = useQuery({
    queryKey: ['weather', id], enabled: hasCoords, retry: false, staleTime: 15 * 60_000,
    queryFn: () => api.get<Weather>(`/api/farms/${id}/weather`),
  });

  if (summary.isPending) return <Loading />;
  const refresh = () => { void farm.refetch(); void summary.refetch(); void weather.refetch(); };
  const isOwner = canManage || farm.data?.myRole === 'Owner';

  return (
    <Screen refreshing={summary.isRefetching} onRefresh={refresh}>
      {summary.isError ? <ErrorText error={summary.error} /> : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View style={{ flex: 1 }}>
              {farm.data?.location ? <T muted small>📍 {farm.data.location}</T> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              {farm.data?.myRole && farm.data.myRole !== 'Owner' && (
                <Badge tone={farmRoleTone(farm.data.myRole)}>{L.farmRoleLabel[farm.data.myRole]}</Badge>
              )}
              {isOwner && farm.data && <Button small title={t('common.edit')} onPress={() => setEditing(true)} />}
              <Button
                small
                title={`👥 ${t('farms.membersBtn')}`}
                onPress={() => navigation.navigate('FarmMembers', { farmId: id, farmName: farm.data?.name ?? route.params.name, canManageFarm: isOwner })}
              />
            </View>
          </View>

          <StatGrid>
            <Stat label={t('dash.online')} value={`${summary.data.onlineDeviceCount}/${summary.data.deviceCount}`}
              tone={summary.data.onlineDeviceCount < summary.data.deviceCount ? 'warn' : 'good'} />
            <Stat label={t('dash.alerts')} value={summary.data.unresolvedAlertCount}
              tone={summary.data.unresolvedAlertCount ? 'warn' : 'good'} />
            <Stat label={t('farms.harvest')} value={`${fmtNumber(summary.data.totalHarvestKg, 1)} kg`}
              hint={summary.data.canViewFinance === false ? t('common.ownerOnly') : undefined} />
            <Stat label={t('farms.revenue')}
              value={summary.data.canViewFinance === false ? t('common.hidden') : `${fmtNumber(summary.data.totalRevenue)} ₫`} />
          </StatGrid>

          <Card title={t('farms.weather')} right={weather.data ? <T muted small>{t('farms.rain24h', { v: fmtNumber(weather.data.rainNext24hMm, 1) })}</T> : undefined}>
            {!hasCoords ? <T muted small>{t('farms.noCoords')}</T>
              : weather.isPending ? <Loading /> : weather.isError ? <ErrorText error={weather.error} /> : (
                <View style={{ gap: 8 }}>
                  {weather.data.current && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <T style={{ fontSize: 40, fontWeight: '700' }}>{fmtNumber(weather.data.current.temperatureC)}°</T>
                      <View>
                        <T bold>{weather.data.current.description}</T>
                        <T muted small>{t('farms.humidity', { v: fmtNumber(weather.data.current.humidityPercent) })}</T>
                      </View>
                    </View>
                  )}
                  {weather.data.daily.slice(0, 5).map((d) => (
                    <View key={d.date} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T small style={{ width: 70 }}>{new Date(`${d.date}T00:00`).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', { weekday: 'short', day: 'numeric' })}</T>
                      <T small muted style={{ flex: 1 }}>{d.description}</T>
                      <T small>{fmtNumber(d.temperatureMinC)}–{fmtNumber(d.temperatureMaxC)}°  💧{fmtNumber(d.precipitationMm, 1)}</T>
                    </View>
                  ))}
                </View>
              )}
          </Card>

          <Card title={t('farms.zones')} right={isOwner ? <Button small variant="primary" title={t('zone.add')} onPress={() => setAddingZone(true)} /> : undefined}>
            {summary.data.zones.length === 0 ? <Empty>{t('farms.noZones')}</Empty> : summary.data.zones.map((z, i) => (
              <Row key={z.zoneId} last={i === summary.data.zones.length - 1} onPress={() => navigation.navigate('Zone', { id: z.zoneId, name: z.zoneName })}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <T bold>{z.zoneName}</T>
                    {z.unresolvedAlerts > 0 && <Badge tone="warn">{t('farms.alertsCount', { n: z.unresolvedAlerts })}</Badge>}
                  </View>
                  <T muted small>{z.currentCrop ? `🌱 ${z.currentCrop}` : t('farms.notPlanted')}{z.latestReading ? ` · ${timeAgo(z.latestReading.recordedAt)}` : ''}</T>
                  <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                    {z.metrics.filter((m) => ['Temperature', 'Humidity', 'SoilMoisture'].includes(m.metric)).map((m) => (
                      <T key={m.metric} small style={{ fontWeight: m.status === 'High' || m.status === 'Low' ? '700' : '400' }}>
                        {L.metricLabel[m.metric]?.label}: {fmtNumber(m.value, 1)}{L.metricLabel[m.metric]?.unit}{m.status === 'High' ? ' ↑' : m.status === 'Low' ? ' ↓' : ''}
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
      {editing && farm.data && (
        <FarmFormModal
          farm={farm.data}
          onClose={() => setEditing(false)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ['farms'] });
            void qc.invalidateQueries({ queryKey: ['farm', id] });
            void qc.invalidateQueries({ queryKey: ['farm-summary', id] });
            void qc.invalidateQueries({ queryKey: ['weather', id] });
          }}
          onDeleted={() => {
            void qc.invalidateQueries({ queryKey: ['farms'] });
            void qc.invalidateQueries({ queryKey: ['overview'] });
            navigation.goBack();
          }}
        />
      )}
      {addingZone && (
        <ZoneFormModal farmId={id} onClose={() => setAddingZone(false)} onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['farm-summary', id] });
          void qc.invalidateQueries({ queryKey: ['zones'] });
        }} />
      )}
    </Screen>
  );
}
