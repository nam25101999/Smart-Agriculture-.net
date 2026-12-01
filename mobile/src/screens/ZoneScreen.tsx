import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { absoluteUrl, api } from '../api/client';
import type { Actuator, FileItem, IrrigationSchedule, Paged, ZoneConditions } from '../api/types';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, Toggle } from '../components/ui';
import type { FarmStackParams } from '../navigation';
import { useTheme } from '../theme';
import { actuatorLabel, daysLabel, fmtNumber, fmtTime, metricLabel, timeAgo } from '../utils/format';

export default function ZoneScreen({ route }: NativeStackScreenProps<FarmStackParams, 'Zone'>) {
  const { id } = route.params;
  const t = useTheme();
  const qc = useQueryClient();
  const cond = useQuery({ queryKey: ['zone-conditions', id], queryFn: () => api.get<ZoneConditions>(`/api/zones/${id}/conditions`), refetchInterval: 60_000 });
  const actuators = useQuery({ queryKey: ['actuators', id], queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId: id, pageSize: 100 }) });
  const schedules = useQuery({ queryKey: ['schedules', id], queryFn: () => api.get<Paged<IrrigationSchedule>>('/api/irrigation-schedules', { zoneId: id, pageSize: 100 }) });
  const photos = useQuery({ queryKey: ['files', 'Zone', id], queryFn: () => api.get<FileItem[]>('/api/files', { ownerType: 'Zone', ownerId: id, kind: 'Image' }) });

  const control = useMutation({
    mutationFn: ({ actuatorId, turnOn }: { actuatorId: number; turnOn: boolean }) =>
      api.post<Actuator>(`/api/actuators/${actuatorId}/control`, { turnOn, durationMinutes: turnOn ? 30 : undefined, reason: 'Điều khiển từ app' }),
    onError: (e) => Alert.alert('Không điều khiển được', e.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['actuators', id] }),
  });
  const irrigate = useMutation({
    mutationFn: (minutes: number) => api.post(`/api/zones/${id}/irrigate`, { durationMinutes: minutes }),
    onSuccess: (_, minutes) => Alert.alert('Đã bắt đầu tưới', `Bơm và van sẽ tự tắt sau ${minutes} phút.`),
    onError: (e) => Alert.alert('Không tưới được', e.message),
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
        form.append('file', await (await fetch(asset.uri)).blob(), asset.fileName ?? 'anh.jpg');
      } else {
        // React Native gửi file theo dạng { uri, name, type }
        form.append('file', { uri: asset.uri, name: asset.fileName ?? 'anh.jpg', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
      }
      return api.upload<FileItem>('/api/files', form);
    },
    onSuccess: () => Alert.alert('Đã tải ảnh lên'),
    onError: (e) => Alert.alert('Không tải được ảnh', e.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['files', 'Zone', id] }),
  });

  function askIrrigate() {
    Alert.alert('Tưới ngay', 'Bật toàn bộ máy bơm và van tưới của khu vực trong:', [
      { text: '10 phút', onPress: () => irrigate.mutate(10) },
      { text: '15 phút', onPress: () => irrigate.mutate(15) },
      { text: '30 phút', onPress: () => irrigate.mutate(30) },
      { text: 'Hủy', style: 'cancel' },
    ]);
  }

  async function takePhoto(fromCamera: boolean) {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Cần quyền truy cập', fromCamera ? 'Hãy cho phép dùng camera.' : 'Hãy cho phép truy cập thư viện ảnh.'); return; }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!res.canceled && res.assets[0]) upload.mutate(res.assets[0]);
  }

  if (cond.isPending) return <Loading />;
  const refresh = () => { void cond.refetch(); void actuators.refetch(); void schedules.refetch(); void photos.refetch(); };
  return (
    <Screen refreshing={cond.isRefetching} onRefresh={refresh}>
      {cond.data?.currentCrop ? <T muted small>🌱 {cond.data.currentCrop} · {cond.data.activeSeasonCode}</T> : null}

      <Card title="Điều kiện hiện tại" right={cond.data?.latestReading ? <T muted small>{timeAgo(cond.data.latestReading.recordedAt)}</T> : undefined}>
        {cond.isError ? <ErrorText error={cond.error} /> : cond.data.metrics.length === 0 ? <Empty>Chưa có số liệu</Empty> : (
          <View style={styles.metrics}>
            {cond.data.metrics.map((m) => {
              const warn = m.status === 'Low' || m.status === 'High';
              return (
                <View key={m.metric} style={[styles.metric, { backgroundColor: warn ? t.warnSoft : t.card2, borderColor: warn ? t.warn : t.line }]}>
                  <T muted style={{ fontSize: 12 }}>{metricLabel[m.metric]?.label ?? m.metric}</T>
                  <T style={{ fontSize: 20, fontWeight: '700' }}>{fmtNumber(m.value, 1)}<T muted small> {metricLabel[m.metric]?.unit}</T></T>
                  {m.optimalMin != null && (
                    <T muted style={{ fontSize: 11 }}>
                      {fmtNumber(m.optimalMin)}–{fmtNumber(m.optimalMax)}{warn ? (m.status === 'High' ? ' · Cao' : ' · Thấp') : ' · Tối ưu'}
                    </T>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card title="Thiết bị điều khiển" right={<Button small variant="primary" title="💧 Tưới ngay" onPress={askIrrigate} disabled={irrigate.isPending} />}>
        {actuators.isPending ? <Loading /> : actuators.isError ? <ErrorText error={actuators.error} /> : actuators.data.items.length === 0 ? <Empty>Chưa có thiết bị</Empty> :
          actuators.data.items.map((a, i) => (
            <Row key={a.id} last={i === actuators.data.items.length - 1}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{a.name}</T>
                <T muted small>{actuatorLabel[a.actuatorType]}{a.isActive && a.autoOffAt ? ` · tắt lúc ${fmtTime(a.autoOffAt)}` : ''}</T>
              </View>
              {a.isActive && <Badge tone="good">Đang chạy</Badge>}
              <Toggle value={a.isActive} disabled={control.isPending && control.variables?.actuatorId === a.id}
                onChange={(on) => control.mutate({ actuatorId: a.id, turnOn: on })} />
            </Row>
          ))}
      </Card>

      <Card title="Lịch tưới">
        {schedules.isPending ? <Loading /> : schedules.isError ? <ErrorText error={schedules.error} /> : schedules.data.items.length === 0 ? <Empty>Chưa có lịch tưới</Empty> :
          schedules.data.items.map((s, i) => (
            <Row key={s.id} last={i === schedules.data.items.length - 1}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold>{s.startTime.slice(0, 5)} · {s.title}</T>
                <T muted small>
                  {daysLabel(s.daysOfWeek)} · {s.durationMinutes} phút
                  {s.skipIfRainMm != null ? ` · hoãn nếu mưa ≥ ${s.skipIfRainMm} mm` : ''}
                </T>
              </View>
              <Toggle value={s.isEnabled} onChange={(on) => toggleSchedule.mutate({ sid: s.id, on })} />
            </Row>
          ))}
      </Card>

      <Card title="Ảnh khu vực" right={
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Platform.OS !== 'web' && <Button small title="📷 Chụp" onPress={() => void takePhoto(true)} disabled={upload.isPending} />}
          <Button small title="🖼 Chọn" onPress={() => void takePhoto(false)} disabled={upload.isPending} />
        </View>
      }>
        {upload.isPending && <Loading />}
        {photos.isPending ? <Loading /> : photos.isError ? <ErrorText error={photos.error} /> : photos.data.length === 0 ? <Empty>Chưa có ảnh</Empty> : (
          <View style={styles.gallery}>
            {photos.data.map((p) => (
              <Pressable key={p.id} style={styles.photo}>
                <Image source={{ uri: absoluteUrl(p.url) }} style={{ width: '100%', height: '100%', borderRadius: 8, backgroundColor: t.card2 }} />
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
