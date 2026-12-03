import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { absoluteUrl, api } from '../api/client';
import type { Actuator, Farm, FileItem, IotDevice, IrrigationSchedule, Paged, Zone, ZoneConditions } from '../api/types';
import { ActuatorFormModal, DeviceFormModal, ScheduleFormModal, ZoneFormModal } from '../components/crudModals';
import { useAuth } from '../auth/AuthContext';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, Toggle } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams } from '../navigation';
import { useTheme } from '../theme';
import { daysLabel, fmtNumber, fmtTime, getLabels, timeAgo } from '../utils/format';

type Editing =
  | { kind: 'zone' }
  | { kind: 'device'; item?: IotDevice }
  | { kind: 'actuator'; item?: Actuator }
  | { kind: 'schedule'; item?: IrrigationSchedule };

export default function ZoneScreen({ route, navigation }: NativeStackScreenProps<FarmStackParams, 'Zone'>) {
  const { id } = route.params;
  const theme = useTheme();
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);

  const zone = useQuery({ queryKey: ['zone', id], queryFn: () => api.get<Zone>(`/api/zones/${id}`) });
  const farm = useQuery({
    queryKey: ['farm', zone.data?.farmId],
    enabled: !!zone.data,
    queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`),
  });
  const canOperate = canManage || (farm.data ? farm.data.myRole !== 'Viewer' : true);
  const canManageFarm = canManage || farm.data?.myRole === 'Owner';
  const [editing, setEditing] = useState<Editing | null>(null);

  useEffect(() => {
    if (zone.data?.name) navigation.setOptions({ title: zone.data.name });
  }, [navigation, zone.data?.name]);

  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });
  const actuators = useQuery({ queryKey: ['actuators', id], queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId: id, pageSize: 100 }) });
  const schedules = useQuery({ queryKey: ['schedules', id], queryFn: () => api.get<Paged<IrrigationSchedule>>('/api/irrigation-schedules', { zoneId: id, pageSize: 100 }) });
  const devices = useQuery({ queryKey: ['devices', id], queryFn: () => api.get<Paged<IotDevice>>('/api/iot-devices', { zoneId: id, pageSize: 100 }) });
  const photos = useQuery({ queryKey: ['files', 'Zone', id], queryFn: () => api.get<FileItem[]>('/api/files', { ownerType: 'Zone', ownerId: id, kind: 'Image' }) });

  const control = useMutation({
    mutationFn: ({ actuatorId, turnOn }: { actuatorId: number; turnOn: boolean }) =>
      api.post<Actuator>(`/api/actuators/${actuatorId}/control`, { turnOn, durationMinutes: turnOn ? 30 : undefined, reason: t('zone.controlReason') }),
    onError: (e) => Alert.alert(t('zone.controlFailed'), e.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['actuators', id] }),
  });
  const irrigate = useMutation({
    mutationFn: (minutes: number) => api.post(`/api/zones/${id}/irrigate`, { durationMinutes: minutes }),
    onSuccess: (_, minutes) => Alert.alert(t('zone.irrigateStarted'), t('zone.irrigateStartedDesc', { m: minutes })),
    onError: (e) => Alert.alert(t('zone.irrigateFailed'), e.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['actuators', id] }),
  });
  const toggleSchedule = useMutation({
    mutationFn: ({ sid, on }: { sid: number; on: boolean }) => api.post(`/api/irrigation-schedules/${sid}/${on ? 'enable' : 'disable'}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['schedules', id] }),
  });
  const upload = useMutation({
    mutationFn: async (asset: ImagePicker.ImagePickerAsset) => {
      const form = new FormData();
      form.append('ownerType', 'Zone');
      form.append('ownerId', String(id));
      if (Platform.OS === 'web') {
        form.append('file', await (await fetch(asset.uri)).blob(), asset.fileName ?? 'photo.jpg');
      } else {
        form.append('file', { uri: asset.uri, name: asset.fileName ?? 'photo.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
      }
      return api.upload<FileItem>('/api/files', form);
    },
    onSuccess: () => Alert.alert(t('zone.photoUploaded')),
    onError: (e) => Alert.alert(t('zone.photoFailed'), e.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['files', 'Zone', id] }),
  });

  function askIrrigate() {
    Alert.alert(t('zone.irrigateNow'), t('zone.irrigatePrompt'), [
      { text: t('zone.irrigateMin', { m: 10 }), onPress: () => irrigate.mutate(10) },
      { text: t('zone.irrigateMin', { m: 15 }), onPress: () => irrigate.mutate(15) },
      { text: t('zone.irrigateMin', { m: 30 }), onPress: () => irrigate.mutate(30) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }

  async function takePhoto(fromCamera: boolean) {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert(t('zone.permRequired'), fromCamera ? t('zone.permCamera') : t('zone.permGallery')); return; }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!res.canceled && res.assets[0]) upload.mutate(res.assets[0]);
  }

  if (cond.isPending) return <Loading />;
  const refresh = () => { void cond.refetch(); void actuators.refetch(); void schedules.refetch(); void devices.refetch(); void photos.refetch(); };
  const invalidate = (...keys: string[]) => keys.forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
  return (
    <Screen refreshing={cond.isRefetching} onRefresh={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          {cond.data?.currentCrop ? <T muted small>🌱 {cond.data.currentCrop} · {cond.data.activeSeasonCode}</T> : null}
        </View>
        {canManageFarm && zone.data && <Button small title={t('common.edit')} onPress={() => setEditing({ kind: 'zone' })} />}
      </View>
      {!canOperate && (
        <View style={{ backgroundColor: theme.card2, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: theme.line }}>
          <T small muted>{t('zone.viewerHint')}</T>
        </View>
      )}

      <Card title={t('zone.conditions')} right={cond.data?.latestReading ? <T muted small>{timeAgo(cond.data.latestReading.recordedAt)}</T> : undefined}>
        {cond.isError ? <ErrorText error={cond.error} /> : cond.data.metrics.length === 0 ? <Empty>{t('zone.noReadings')}</Empty> : (
          <View style={styles.metrics}>
            {cond.data.metrics.map((m) => {
              const warn = m.status === 'Low' || m.status === 'High';
              return (
                <View key={m.metric} style={[styles.metric, { backgroundColor: warn ? theme.warnSoft : theme.card2, borderColor: warn ? theme.warn : theme.line }]}>
                  <T muted style={{ fontSize: 12 }}>{L.metricLabel[m.metric]?.label ?? m.metric}</T>
                  <T style={{ fontSize: 20, fontWeight: '700' }}>{fmtNumber(m.value, 1)}<T muted small> {L.metricLabel[m.metric]?.unit}</T></T>
                  {m.optimalMin != null && (
                    <T muted style={{ fontSize: 11 }}>
                      {fmtNumber(m.optimalMin)}–{fmtNumber(m.optimalMax)} · {warn ? (m.status === 'High' ? t('zone.high') : t('zone.low')) : t('zone.optimal')}
                    </T>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card title={t('zone.actuators')} right={(canOperate || canManageFarm) ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {canManageFarm && <Button small title={t('actuator.add')} onPress={() => setEditing({ kind: 'actuator' })} />}
          {canOperate && <Button small variant="primary" title={t('zone.irrigateNow')} onPress={askIrrigate} disabled={irrigate.isPending} />}
        </View>
      ) : undefined}>
        {actuators.isPending ? <Loading /> : actuators.isError ? <ErrorText error={actuators.error} /> : actuators.data.items.length === 0 ? <Empty>{t('zone.noActuators')}</Empty> :
          actuators.data.items.map((a, i) => (
            <Row key={a.id} last={i === actuators.data.items.length - 1} onPress={canManageFarm ? () => setEditing({ kind: 'actuator', item: a }) : undefined}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{a.name}</T>
                <T muted small>{L.actuatorLabel[a.actuatorType]}{a.isActive && a.autoOffAt ? ` · ${t('zone.offAt', { t: fmtTime(a.autoOffAt) })}` : ''}</T>
              </View>
              {a.isActive && <Badge tone="good">{t('zone.running')}</Badge>}
              <Toggle value={a.isActive} disabled={!canOperate || (control.isPending && control.variables?.actuatorId === a.id)}
                onChange={(on) => control.mutate({ actuatorId: a.id, turnOn: on })} />
            </Row>
          ))}
        {canManageFarm && actuators.data?.items.length ? <T muted style={{ fontSize: 12, marginTop: 6 }}>{t('actuator.editHint')}</T> : null}
      </Card>

      <Card title={t('device.title')} right={canManageFarm ? <Button small title={t('device.add')} onPress={() => setEditing({ kind: 'device' })} /> : undefined}>
        {devices.isPending ? <Loading /> : devices.isError ? <ErrorText error={devices.error} /> : devices.data.items.length === 0 ? <Empty>{t('device.none')}</Empty> :
          devices.data.items.map((d, i) => (
            <Row key={d.id} last={i === devices.data.items.length - 1} onPress={canManageFarm ? () => setEditing({ kind: 'device', item: d }) : undefined}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{d.name}</T>
                <T muted small>{d.deviceCode} · {L.deviceTypeLabel[d.deviceType] ?? d.deviceType} · {d.lastPingAt ? t('device.lastPing', { t: timeAgo(d.lastPingAt) }) : t('device.never')}</T>
              </View>
              <Badge tone={d.status === 'Online' ? 'good' : d.status === 'Error' ? 'bad' : d.status === 'Maintenance' ? 'warn' : 'neutral'}>
                {L.deviceStatusLabel[d.status] ?? d.status}
              </Badge>
            </Row>
          ))}
      </Card>

      <Card title={t('zone.schedules')} right={canManageFarm ? <Button small title={t('schedule.add')} onPress={() => setEditing({ kind: 'schedule' })} /> : undefined}>
        {schedules.isPending ? <Loading /> : schedules.isError ? <ErrorText error={schedules.error} /> : schedules.data.items.length === 0 ? <Empty>{t('zone.noSchedules')}</Empty> :
          schedules.data.items.map((s, i) => (
            <Row key={s.id} last={i === schedules.data.items.length - 1} onPress={canManageFarm ? () => setEditing({ kind: 'schedule', item: s }) : undefined}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{s.startTime.slice(0, 5)} · {s.title}</T>
                <T muted small>
                  {daysLabel(s.daysOfWeek)} · {s.durationMinutes} {t('common.minutes')}
                  {s.skipIfRainMm != null ? ` · ${t('zone.skipRain', { v: s.skipIfRainMm })}` : ''}
                </T>
              </View>
              <Toggle value={s.isEnabled} disabled={!canOperate} onChange={(on) => toggleSchedule.mutate({ sid: s.id, on })} />
            </Row>
          ))}
      </Card>

      <Card title={t('zone.photos')} right={canOperate ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Platform.OS !== 'web' && <Button small title={t('zone.takePhoto')} onPress={() => void takePhoto(true)} disabled={upload.isPending} />}
          <Button small title={t('zone.pickPhoto')} onPress={() => void takePhoto(false)} disabled={upload.isPending} />
        </View>
      ) : undefined}>
        {upload.isPending && <Loading />}
        {photos.isPending ? <Loading /> : photos.isError ? <ErrorText error={photos.error} /> : photos.data.length === 0 ? <Empty>{t('zone.noPhotos')}</Empty> : (
          <View style={styles.gallery}>
            {photos.data.map((p) => (
              <Pressable key={p.id} style={styles.photo}>
                <Image source={{ uri: absoluteUrl(p.url) }} style={{ width: '100%', height: '100%', borderRadius: 8, backgroundColor: theme.card2 }} />
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {editing?.kind === 'zone' && zone.data && (
        <ZoneFormModal
          farmId={zone.data.farmId}
          zone={zone.data}
          onClose={() => setEditing(null)}
          onSaved={() => invalidate('zone', 'zone-conditions', 'farm-summary', 'zones')}
          onDeleted={() => { invalidate('farm-summary', 'zones', 'overview'); navigation.goBack(); }}
        />
      )}
      {editing?.kind === 'device' && (
        <DeviceFormModal zoneId={id} device={editing.item} onClose={() => setEditing(null)}
          onSaved={() => invalidate('devices', 'actuators', 'farm-summary', 'overview')} />
      )}
      {editing?.kind === 'actuator' && (
        <ActuatorFormModal devices={devices.data?.items ?? []} actuator={editing.item} onClose={() => setEditing(null)}
          onSaved={() => invalidate('actuators')} />
      )}
      {editing?.kind === 'schedule' && (
        <ScheduleFormModal zoneId={id} schedule={editing.item} onClose={() => setEditing(null)}
          onSaved={() => invalidate('schedules')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexBasis: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photo: { width: '31%', aspectRatio: 1 },
});
