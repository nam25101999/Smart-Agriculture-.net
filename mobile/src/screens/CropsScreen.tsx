import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Crop } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { CropFormModal } from '../components/crudModals';
import { Button, Card, Empty, ErrorText, Loading, Row, Screen, T } from '../components/ui';
import { useI18n } from '../i18n';
import { fmtNumber } from '../utils/format';

const range = (min: number | null | undefined, max: number | null | undefined, unit: string, icon: string) =>
  min == null && max == null ? null : `${icon} ${fmtNumber(min, 1)}–${fmtNumber(max, 1)}${unit}`;

/** Danh mục cây trồng. Ai cũng xem được; chỉ Admin/Manager được thêm, sửa, xóa (theo backend). */
export default function CropsScreen() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const [editing, setEditing] = useState<{ item?: Crop } | null>(null);
  const crops = useQuery({ queryKey: ['crops'], queryFn: () => api.get<Crop[]>('/api/crops') });

  return (
    <Screen refreshing={crops.isRefetching} onRefresh={() => void crops.refetch()}>
      {canManage
        ? <Button small variant="primary" title={t('crop.add')} onPress={() => setEditing({})} />
        : <T muted small>{t('crop.readOnly')}</T>}

      {crops.isPending ? <Loading /> : crops.isError ? <ErrorText error={crops.error} /> : (
        <Card>
          {crops.data.length === 0 ? <Empty>{t('crop.empty')}</Empty> : crops.data.map((c, i) => {
            const details = [
              range(c.optimalTempMin, c.optimalTempMax, '°C', '🌡'),
              range(c.optimalHumidityMin, c.optimalHumidityMax, '%', '💨'),
              range(c.optimalSoilMoistureMin, c.optimalSoilMoistureMax, '%', '💧'),
              range(c.optimalPhMin, c.optimalPhMax, '', 'pH'),
              c.growthDurationDays ? `⏱ ${c.growthDurationDays}` : null,
            ].filter(Boolean).join(' · ');
            return (
              <Row key={c.id} last={i === crops.data.length - 1} onPress={canManage ? () => setEditing({ item: c }) : undefined}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T bold>{c.name}{c.category ? <T muted small>  · {c.category}</T> : null}</T>
                  {details ? <T muted small>{details}</T> : null}
                  {c.description ? <T muted small numberOfLines={2}>{c.description}</T> : null}
                </View>
                {canManage && <T muted style={{ fontSize: 20 }}>›</T>}
              </Row>
            );
          })}
        </Card>
      )}

      {editing && (
        <CropFormModal crop={editing.item} onClose={() => setEditing(null)}
          onSaved={() => void qc.invalidateQueries({ queryKey: ['crops'] })} />
      )}
    </Screen>
  );
}
