import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../api/client';
import type { Alert, Paged } from '../api/types';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T, severityTone } from '../components/ui';
import { useTheme } from '../theme';
import { fmtDateTime, severityLabel, timeAgo } from '../utils/format';

export default function AlertsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const [resolved, setResolved] = useState(false);
  const q = useQuery({ queryKey: ['alerts', resolved], queryFn: () => api.get<Paged<Alert>>('/api/alerts', { isResolved: resolved, pageSize: 50 }) });
  const resolve = useMutation({
    mutationFn: (id: number) => api.post(`/api/alerts/${id}/resolve`),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['alerts'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); },
  });

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', backgroundColor: t.card2, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: t.line }}>
        {[false, true].map((v) => (
          <Pressable key={String(v)} onPress={() => setResolved(v)} style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: resolved === v ? t.card : 'transparent' }}>
            <T bold={resolved === v} muted={resolved !== v}>{v ? 'Đã xử lý' : 'Chưa xử lý'}</T>
          </Pressable>
        ))}
      </View>
      {q.isPending ? <Loading /> : q.isError ? <ErrorText error={q.error} /> : (
        <Card>
          {q.data.items.length === 0 ? <Empty>Không có cảnh báo</Empty> : q.data.items.map((a, i) => (
            <Row key={a.id} last={i === q.data.items.length - 1}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Badge tone={severityTone(a.severity)}>{severityLabel[a.severity]}</Badge>
                  <T muted small>{timeAgo(a.createdAt)}</T>
                </View>
                <T bold>{a.title}</T>
                <T muted small>{a.message}</T>
                {a.isResolved && <T muted small>Xử lý bởi {a.resolvedBy ?? '–'} · {fmtDateTime(a.resolvedAt)}</T>}
                {!a.isResolved && (
                  <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                    <Button small title="Đánh dấu đã xử lý" onPress={() => resolve.mutate(a.id)} disabled={resolve.isPending} />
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
