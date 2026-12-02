import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert as RNAlert, Pressable, View } from 'react-native';
import { api } from '../api/client';
import type { Alert, Paged } from '../api/types';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, severityTone } from '../components/ui';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { fmtDateTime, getLabels, timeAgo } from '../utils/format';

export default function AlertsScreen() {
  const theme = useTheme();
  const qc = useQueryClient();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [resolved, setResolved] = useState(false);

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
            <Row key={a.id} last={i === q.data.items.length - 1}>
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
    </Screen>
  );
}
