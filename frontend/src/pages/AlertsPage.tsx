import { Badge, Button, Card, Group, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { IconCheck, IconChecks } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Alert, Paged } from '../api/types';
import { AlertDetailModal } from '../components/AlertDetailModal';
import { confirmAction, EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtDateTime, getLabels, severityColor, timeAgo } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { toOptions, useFarms } from '../lib/queries';

export default function AlertsPage() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const [resolved, setResolved] = useState('open');
  const [severity, setSeverity] = useState<string | null>(null);
  const [farmId, setFarmId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const farms = useFarms();
  // ?id=… mở chi tiết cảnh báo (dùng khi bấm từ chuông thông báo)
  const [params, setParams] = useSearchParams();
  const openId = Number(params.get('id')) || null;
  const openAlert = (id: number | null) => setParams(id ? { id: String(id) } : {}, { replace: !id });
  const q = useQuery({
    queryKey: ['alerts', resolved, severity, farmId, page],
    queryFn: () => api.get<Paged<Alert>>('/api/alerts', {
      isResolved: resolved === 'done', severity: severity ?? undefined, farmId: farmId ?? undefined, page, pageSize: 20,
    }),
  });
  const refresh = () => ['alerts', 'overview', 'farm-summary', 'zone-conditions'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const resolve = useMutation({ mutationFn: (id: number) => api.post(`/api/alerts/${id}/resolve`), onError: (e) => notifyError(e), onSettled: refresh });
  const resolveAll = useMutation({
    mutationFn: () => api.post('/api/alerts/resolve-all'),
    onSuccess: () => notifySuccess(t('alerts.resolvedAllMsg')), onError: (e) => notifyError(e), onSettled: refresh,
  });

  return (
    <>
      <PageHeader title={t('alerts.title')} description={t('alerts.desc')}
        actions={resolved === 'open' && (q.data?.totalCount ?? 0) > 0 && (
          <Button variant="light" leftSection={<IconChecks size={16} />}
            onClick={() => confirmAction(t('alerts.resolveAll'), t('alerts.resolveAllMsg'), t('common.confirmBtn'), () => resolveAll.mutate())}>
            {t('alerts.resolveAll')}
          </Button>
        )} />
      <Group mb="md" gap="sm">
        <SegmentedControl value={resolved} onChange={(v) => { setResolved(v); setPage(1); }}
          data={[{ value: 'open', label: t('alerts.tabOpen') }, { value: 'done', label: t('alerts.tabDone') }]} />
        <Select placeholder={t('alerts.allSeverities')} clearable value={severity} onChange={(v) => { setSeverity(v); setPage(1); }} data={L.severityOptions} w={170} />
        <Select placeholder={t('common.allFarms')} clearable value={farmId} onChange={(v) => { setFarmId(v); setPage(1); }}
          data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} w={220} />
      </Group>
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? (
          <Card><EmptyState title={resolved === 'open' ? t('alerts.emptyOpen') : t('alerts.emptyDone')} /></Card>
        ) : (
          <Stack gap="sm">
            {data.items.map((a) => (
              <Card key={a.id} padding="md" onClick={() => openAlert(a.id)}
                style={{ borderLeft: `4px solid var(--mantine-color-${severityColor[a.severity]}-6)`, cursor: 'pointer' }}>
                <Group justify="space-between" wrap="nowrap" align="flex-start">
                  <Stack gap={4} style={{ minWidth: 0 }}>
                    <Group gap="xs">
                      <Badge color={severityColor[a.severity]}>{L.severityLabel[a.severity]}</Badge>
                      <Text fz="xs" c="dimmed" title={fmtDateTime(a.createdAt)}>{timeAgo(a.createdAt)}</Text>
                    </Group>
                    <Text fw={600}>{a.title}</Text>
                    <Text fz="sm" c="dimmed">{a.message}</Text>
                    {a.isResolved && <Text fz="xs" c="dimmed">{t('alerts.resolvedBy', { by: a.resolvedBy ?? t('common.system'), at: fmtDateTime(a.resolvedAt) })}</Text>}
                  </Stack>
                  {!a.isResolved && (
                    <Button size="xs" variant="light" leftSection={<IconCheck size={14} />} loading={resolve.isPending && resolve.variables === a.id}
                      onClick={(e) => { e.stopPropagation(); resolve.mutate(a.id); }}>{t('alerts.markResolved')}</Button>
                  )}
                </Group>
              </Card>
            ))}
            <Pager page={page} total={data.totalPages} onChange={setPage} />
          </Stack>
        )}
      </QueryView>
      <AlertDetailModal alertId={openId} onClose={() => openAlert(null)} resolving={resolve.isPending}
        onResolve={(id) => resolve.mutate(id, { onSuccess: () => { qc.invalidateQueries({ queryKey: ['alert', id] }); openAlert(null); } })} />
    </>
  );
}
