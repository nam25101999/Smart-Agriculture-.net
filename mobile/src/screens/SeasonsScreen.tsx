import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { api } from '../api/client';
import type { Crop, Farm, Paged, PlantingSeason, SeasonStatus, Zone } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { SeasonFormModal } from '../components/crudModals';
import { Badge, Button, Card, Empty, ErrorText, Loading, Progress, Row, Screen, T } from '../components/ui';
import { useI18n } from '../i18n';
import type { SeasonStackParams } from '../navigation';
import { useTheme } from '../theme';
import { fmtDate, fmtNumber, getLabels } from '../utils/format';

const statusTone = (s: SeasonStatus) =>
  s === 'Completed' ? 'good' : s === 'Failed' ? 'bad' : s === 'Harvesting' ? 'warn' : s === 'Growing' ? 'info' : 'neutral';

function seasonProgress(s: PlantingSeason) {
  if (s.status === 'Completed') return 100;
  if (!s.expectedHarvestDate) return 0;
  const total = new Date(s.expectedHarvestDate).getTime() - new Date(s.startDate).getTime();
  if (total <= 0) return 0;
  const elapsed = Date.now() - new Date(s.startDate).getTime();
  return Math.min(100, Math.max(0, (elapsed / total) * 100));
}

export default function SeasonsScreen({ navigation }: NativeStackScreenProps<SeasonStackParams, 'Seasons'>) {
  const theme = useTheme();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [status, setStatus] = useState<SeasonStatus | null>(null);
  const [adding, setAdding] = useState(false);
  const qc = useQueryClient();
  const { canManage } = useAuth();

  const q = useQuery({
    queryKey: ['seasons', status],
    queryFn: () => api.get<Paged<PlantingSeason>>('/api/planting-seasons', { status: status ?? undefined, pageSize: 50 }),
  });
  const zones = useQuery({ queryKey: ['zones', 'all'], queryFn: () => api.get<Paged<Zone>>('/api/zones', { pageSize: 200 }) });
  const crops = useQuery({ queryKey: ['crops'], queryFn: () => api.get<Crop[]>('/api/crops') });

  const zoneName = (id: number) => zones.data?.items.find((z) => z.id === id)?.name ?? `#${id}`;
  const cropName = (id: number) => crops.data?.find((c) => c.id === id)?.name ?? `#${id}`;

  const farms = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }) });
  const canCreate = canManage || !!farms.data?.items.some((f) => f.myRole === 'Owner');

  const filters: (SeasonStatus | null)[] = [null, 'Growing', 'Harvesting', 'Completed', 'Planned'];

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {canCreate && <View style={{ flex: 1 }}><Button small variant="primary" title={t('season.add')} onPress={() => setAdding(true)} /></View>}
        <View style={{ flex: 1 }}><Button small title={t('season.manageCrops')} onPress={() => navigation.navigate('Crops')} /></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {filters.map((st) => {
          const active = status === st;
          return (
            <Pressable
              key={st ?? 'all'}
              onPress={() => setStatus(st)}
              style={{
                paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1,
                borderColor: active ? theme.primary : theme.line,
                backgroundColor: active ? theme.primarySoft : theme.card,
              }}
            >
              <T small bold={active}>{st ? L.seasonStatusLabel[st] : t('common.all')}</T>
            </Pressable>
          );
        })}
      </ScrollView>

      {q.isPending ? <Loading /> : q.isError ? <ErrorText error={q.error} /> : (
        <Card>
          {q.data.items.length === 0 ? <Empty>{t('seasons.empty')}</Empty> : q.data.items.map((s, i) => (
            <Row
              key={s.id}
              last={i === q.data.items.length - 1}
              onPress={() => navigation.navigate('SeasonDetail', { id: s.id, code: s.seasonCode })}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <T bold>{s.seasonCode}</T>
                  <Badge tone={statusTone(s.status)}>{L.seasonStatusLabel[s.status] ?? s.status}</Badge>
                </View>
                <T small>{cropName(s.cropId)} <T muted small>· {zoneName(s.zoneId)}</T></T>
                <Progress value={seasonProgress(s)} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T muted small>{fmtDate(s.startDate)} → {fmtDate(s.actualHarvestDate ?? s.expectedHarvestDate)}</T>
                  <T small bold>{fmtNumber(s.actualYieldKg, 1)} / {fmtNumber(s.estimatedYieldKg)} kg</T>
                </View>
              </View>
              <T muted style={{ fontSize: 20 }}>›</T>
            </Row>
          ))}
        </Card>
      )}

      {adding && (
        <SeasonFormModal onClose={() => setAdding(false)}
          onSaved={() => ['seasons', 'overview', 'zone-conditions', 'farm-summary'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }))} />
      )}
    </Screen>
  );
}
