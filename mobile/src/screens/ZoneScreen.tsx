import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { absoluteUrl, api } from '../api/client';
import type { Actuator, Farm, FileItem, IrrigationSchedule, Paged, Zone, ZoneConditions } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, Toggle } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams } from '../navigation';
import { useTheme } from '../theme';
import { daysLabel, fmtNumber, fmtTime, getLabels, timeAgo } from '../utils/format';

export default function ZoneScreen({ route }: NativeStackScreenProps<FarmStackParams, 'Zone'>) {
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

  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });
  const actuators = useQuery({ queryKey: ['actuators', id], queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId: id, pageSize: 100 }) });
  const schedules = useQuery({ queryKey: ['schedules', id], queryFn: () => api.get<Paged<IrrigationSchedule>>('/api/irrigation-schedules', { zoneId: id, pageSize: 100 }) });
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
  const refresh = () => { void cond.refetch(); void actuators.refetch(); void schedules.refetch(); void photos.refetch(); };
  return (
    <Screen refreshing={cond.isRefetching} onRefresh={refresh}>
      {cond.data?.currentCrop ? <T muted small>🌱 {cond.data.currentCrop} · {cond.data.activeSeasonCode}</T> : null}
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

      <Card title={t('zone.actuators')} right={canOperate ? <Button small variant="primary" title={t('zone.irrigateNow')} onPress={askIrrigate} disabled={irrigate.isPending} /> : undefined}>
        {actuators.isPending ? <Loading /> : actuators.isError ? <ErrorText error={actuators.error} /> : actuators.data.items.length === 0 ? <Empty>{t('zone.noActuators')}</Empty> :
          actuators.data.items.map((a, i) => (
            <Row key={a.id} last={i === actuators.data.items.length - 1}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{a.name}</T>
                <T muted small>{L.actuatorLabel[a.actuatorType]}{a.isActive && a.autoOffAt ? ` · ${t('zone.offAt', { t: fmtTime(a.autoOffAt) })}` : ''}</T>
              </View>
              {a.isActive && <Badge tone="good">{t('zone.running')}</Badge>}
              <Toggle value={a.isActive} disabled={!canOperate || (control.isPending && control.variables?.actuatorId === a.id)}
                onChange={(on) => control.mutate({ actuatorId: a.id, turnOn: on })} />
            </Row>
          ))}
      </Card>

      <Card title={t('zone.schedules')}>
        {schedules.isPending ? <Loading /> : schedules.isError ? <ErrorText error={schedules.error} /> : schedules.data.items.length === 0 ? <Empty>{t('zone.noSchedules')}</Empty> :
          schedules.data.items.map((s, i) => (
            <Row key={s.id} last={i === schedules.data.items.length - 1}>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexBasis: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photo: { width: '31%', aspectRatio: 1 },
});
