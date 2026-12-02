import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Overview } from '../api/types';
import { Badge, Card, Empty, ErrorText, Loading, Progress, Row, Screen, Stat, StatGrid, T, severityTone } from '../components/ui';
import { useI18n } from '../i18n';
import { fmtDate, fmtMoneyShort, fmtNumber, getLabels, timeAgo } from '../utils/format';

export default function DashboardScreen() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/dashboard/overview'), refetchInterval: 60_000 });
  if (q.isPending) return <Loading />;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.isError ? <ErrorText error={q.error} /> : (() => {
        const o = q.data;
        const a = o.unresolvedAlerts;
        const canSeeFinance = o.canViewFinance !== false;
        return (
          <>
            <T muted small>{t('dash.summary', { f: o.farmCount, z: o.zoneCount, a: fmtNumber(o.totalAreaM2) })}</T>
            <StatGrid>
              <Stat label={t('dash.online')} value={`${o.onlineDevices}/${o.deviceCount}`} tone={o.offlineDevices ? 'warn' : 'good'} />
              <Stat label={t('dash.alerts')} value={a.total} tone={a.critical ? 'bad' : a.total ? 'warn' : 'good'}
                hint={a.total ? t('dash.criticalCount', { n: a.critical }) : t('dash.none')} />
              <Stat label={t('dash.running')} value={o.activeActuators} hint={t('dash.actuatorsHint')} />
              <Stat label={t('dash.waterToday')} value={t('dash.runsCount', { n: o.irrigationRunsToday })}
                hint={`${fmtNumber(o.waterUsedLitersToday)} ${t('common.liters')}`} />
              <Stat label={t('dash.harvestMonth')} value={`${fmtNumber(o.harvestKgThisMonth, 1)} kg`} />
              <Stat
                label={t('dash.profitMonth')}
                value={canSeeFinance ? fmtMoneyShort(o.revenueThisMonth - o.costThisMonth) : t('common.hidden')}
                hint={canSeeFinance ? undefined : t('common.ownerOnly')}
              />
            </StatGrid>

            <Card title={t('dash.recentAlerts')}>
              {o.recentAlerts.length === 0 ? <Empty>{t('dash.noAlerts')}</Empty> : o.recentAlerts.map((al, i) => (
                <Row key={al.id} last={i === o.recentAlerts.length - 1}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Badge tone={severityTone(al.severity)}>{L.severityLabel[al.severity] ?? al.severity}</Badge>
                      <T muted small>{timeAgo(al.createdAt)}</T>
                    </View>
                    <T bold>{al.title}</T>
                    <T muted small>{al.message}</T>
                  </View>
                </Row>
              ))}
            </Card>

            <Card title={t('dash.upcomingHarvests')}>
              {o.upcomingHarvests.length === 0 ? <Empty>{t('dash.noActiveSeasons')}</Empty> : o.upcomingHarvests.map((s, i) => (
                <Row key={s.seasonId} last={i === o.upcomingHarvests.length - 1}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T bold>{s.cropName} <T muted>· {s.zoneName}</T></T>
                      <T muted small>
                        {s.daysToHarvest != null ? (s.daysToHarvest >= 0 ? t('dash.daysLeft', { n: s.daysToHarvest }) : t('dash.dueToday')) : ''}
                      </T>
                    </View>
                    <Progress value={s.progressPercent} />
                    <T muted small>{t('dash.expected', { d: fmtDate(s.expectedHarvestDate) })}</T>
                  </View>
                </Row>
              ))}
            </Card>
          </>
        );
      })()}
    </Screen>
  );
}
