import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert as RNAlert, Modal, Pressable, ScrollView, View } from 'react-native';
import { api } from '../api/client';
import type { Actuator, Alert, Farm, IotDevice, Paged, SensorReading, Zone } from '../api/types';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, severityTone } from '../components/ui';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { fmtDateTime, fmtNumber, getLabels, timeAgo } from '../utils/format';

export default function AlertsScreen() {
  const theme = useTheme();
  const qc = useQueryClient();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [resolved, setResolved] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const q = useQuery({ queryKey: ['alerts', resolved], queryFn: () => api.get<Paged<Alert>>('/api/alerts', { isResolved: resolved, pageSize: 50 }) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['alerts'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); };
  const resolve = useMutation({ mutationFn: (id: number) => api.post(`/api/alerts/${id}/resolve`), onSettled: refresh });
  const resolveAll = useMutation({ mutationFn: () => api.post('/api/alerts/resolve-all'), onSettled: refresh });

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: theme.card2, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: theme.line }}>
          {[false, true].map((v) => (
            <Pressable key={String(v)} onPress={() => setResolved(v)} style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: resolved === v ? theme.card : 'transparent' }}>
              <T bold={resolved === v} muted={resolved !== v}>{v ? t('alerts.done') : t('alerts.open')}</T>
            </Pressable>
          ))}
        </View>
        {!resolved && (q.data?.items.length ?? 0) > 0 && (
          <Button
            small
            title={t('alerts.resolveAll')}
            disabled={resolveAll.isPending}
            onPress={() => RNAlert.alert(t('alerts.resolveAll'), t('alerts.resolveAllConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.confirm'), onPress: () => resolveAll.mutate() },
            ])}
          />
        )}
      </View>

      {q.isPending ? <Loading /> : q.isError ? <ErrorText error={q.error} /> : (
        <Card>
          {q.data.items.length === 0 ? <Empty>{t('alerts.empty')}</Empty> : q.data.items.map((a, i) => (
            <Row key={a.id} last={i === q.data.items.length - 1} onPress={() => setOpenId(a.id)}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Badge tone={severityTone(a.severity)}>{L.severityLabel[a.severity] ?? a.severity}</Badge>
                  <T muted small>{timeAgo(a.createdAt)}</T>
                </View>
                <T bold>{a.title}</T>
                <T muted small>{a.message}</T>
                {a.isResolved && <T muted small>{t('alerts.resolvedBy', { by: a.resolvedBy ?? '–', at: fmtDateTime(a.resolvedAt) })}</T>}
                {!a.isResolved && (
                  <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                    <Button small title={t('alerts.resolve')} onPress={() => resolve.mutate(a.id)} disabled={resolve.isPending} />
                  </View>
                )}
              </View>
            </Row>
          ))}
        </Card>
      )}
      {openId != null && (
        <AlertDetailModal alertId={openId} onClose={() => setOpenId(null)}
          onResolve={(id) => resolve.mutate(id, { onSuccess: () => setOpenId(null) })} resolving={resolve.isPending} />
      )}
    </Screen>
  );
}

const statusTone = (s: string) => (s === 'Online' ? 'good' : s === 'Error' ? 'bad' : s === 'Maintenance' ? 'warn' : 'neutral');

/** Chi tiết cảnh báo + thiết bị đã phát sinh cảnh báo (trạng thái, số đo mới nhất, bộ chấp hành). */
function AlertDetailModal({ alertId, onClose, onResolve, resolving }: {
  alertId: number; onClose: () => void; onResolve: (id: number) => void; resolving: boolean;
}) {
  const theme = useTheme();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();

  const alert = useQuery({ queryKey: ['alert', alertId], queryFn: () => api.get<Alert>(`/api/alerts/${alertId}`) });
  const deviceId = alert.data?.iotDeviceId ?? null;
  const zoneId = alert.data?.zoneId;
  const device = useQuery({ queryKey: ['device', deviceId], enabled: deviceId != null, retry: false, queryFn: () => api.get<IotDevice>(`/api/iot-devices/${deviceId}`) });
  const zone = useQuery({ queryKey: ['zone', zoneId], enabled: zoneId != null, queryFn: () => api.get<Zone>(`/api/zones/${zoneId}`) });
  const farm = useQuery({ queryKey: ['farm', zone.data?.farmId], enabled: !!zone.data, queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`) });
  const reading = useQuery({
    queryKey: ['sensor-data', 'device-latest', deviceId], enabled: deviceId != null,
    queryFn: () => api.get<Paged<SensorReading>>('/api/sensor-data', { deviceId, pageSize: 1 }),
  });
  const actuators = useQuery({
    queryKey: ['actuators', 'device', deviceId], enabled: deviceId != null,
    queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { deviceId, pageSize: 50 }),
  });

  const a = alert.data;
  const r = reading.data?.items[0];
  const m = L.metricLabel;
  const line = (label: string, value: string) => (
    <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 3 }}>
      <T muted small>{label}</T>
      <T small style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
    </View>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 18 }}>
        <View style={{ backgroundColor: theme.card, borderColor: theme.line, borderWidth: 1, borderRadius: 16, padding: 18, gap: 12, maxHeight: '90%' }}>
          <T bold style={{ fontSize: 17 }}>{t('alertDetail.title')}</T>
          {alert.isPending ? <Loading /> : alert.isError || !a ? <ErrorText error={alert.error} /> : (
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Badge tone={severityTone(a.severity)}>{L.severityLabel[a.severity] ?? a.severity}</Badge>
                  <T muted small>{fmtDateTime(a.createdAt)}</T>
                </View>
                <T bold>{a.title}</T>
                <T muted small>{a.message}</T>
                <T small>📍 {farm.data?.name ?? '…'} › {zone.data?.name ?? `#${a.zoneId}`}</T>
              </View>

              <View style={{ height: 1, backgroundColor: theme.line }} />
              <T bold>📟 {t('alertDetail.device')}</T>
              {deviceId == null ? <T muted small>{t('alertDetail.noDevice')}</T>
                : device.isPending ? <Loading />
                  : device.isError ? <T muted small>{t('alertDetail.deviceGone')}</T> : (
                    <View style={{ gap: 2 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <T bold style={{ flex: 1 }}>{device.data.name}</T>
                        <Badge tone={statusTone(device.data.status)}>{L.deviceStatusLabel[device.data.status] ?? device.data.status}</Badge>
                      </View>
                      {line(t('alertDetail.code'), device.data.deviceCode)}
                      {line(t('alertDetail.type'), L.deviceTypeLabel[device.data.deviceType] ?? device.data.deviceType)}
                      {line(t('alertDetail.lastPing'), device.data.lastPingAt ? `${timeAgo(device.data.lastPingAt)} · ${fmtDateTime(device.data.lastPingAt)}` : t('alertDetail.never'))}
                      {line(t('alertDetail.ip'), device.data.ipAddress || '–')}
                      {line('Firmware', device.data.firmwareVersion || '–')}

                      <View style={{ backgroundColor: theme.card2, borderRadius: 10, padding: 10, marginTop: 8, gap: 2 }}>
                        <T small bold>{t('alertDetail.latest')}{r ? ` · ${timeAgo(r.recordedAt)}` : ''}</T>
                        {!r ? <T muted small>{t('alertDetail.noReading')}</T> : (
                          <>
                            {line(m.Temperature.label, `${fmtNumber(r.temperature, 1)} ${m.Temperature.unit}`)}
                            {line(m.Humidity.label, `${fmtNumber(r.humidity, 1)} ${m.Humidity.unit}`)}
                            {line(m.SoilMoisture.label, `${fmtNumber(r.soilMoisture, 1)} ${m.SoilMoisture.unit}`)}
                            {r.soilPh != null && line(m.SoilPh.label, fmtNumber(r.soilPh, 2))}
                            {r.lightLux != null && line(m.LightLux.label, `${fmtNumber(r.lightLux)} ${m.LightLux.unit}`)}
                            {r.co2Ppm != null && line(m.Co2Ppm.label, `${fmtNumber(r.co2Ppm)} ${m.Co2Ppm.unit}`)}
                          </>
                        )}
                      </View>

                      {(actuators.data?.items.length ?? 0) > 0 && (
                        <View style={{ gap: 4, marginTop: 8 }}>
                          <T small bold>{t('alertDetail.actuators')}</T>
                          {actuators.data!.items.map((x) => (
                            <View key={x.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <T small style={{ flex: 1 }}>{x.name} <T muted small>· CH{x.channelPin}</T></T>
                              <Badge tone={x.isActive ? 'good' : 'neutral'}>{x.isActive ? t('alertDetail.on') : t('alertDetail.off')}</Badge>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
            </ScrollView>
          )}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {a && (
              <View style={{ flex: 1, minWidth: 120 }}>
                <Button title={t('alertDetail.openZone')} onPress={() => {
                  onClose();
                  navigation.navigate('FarmsTab', { screen: 'Zone', params: { id: a.zoneId, name: zone.data?.name ?? '' } });
                }} />
              </View>
            )}
            {a && !a.isResolved && (
              <View style={{ flex: 1, minWidth: 120 }}>
                <Button variant="primary" title={t('alerts.resolve')} disabled={resolving} onPress={() => onResolve(a.id)} />
              </View>
            )}
          </View>
          <Button title={t('common.close')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
