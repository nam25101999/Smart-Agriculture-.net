import { LineChart } from '@mantine/charts';
import { Card, Group, SegmentedControl, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type { SensorAggregate } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { EmptyState, ErrorAlert, Loading } from './ui';

export function SensorChart({ zoneId }: { zoneId: number }) {
  const { lang, t } = useI18n();
  const [range, setRange] = useState('24');
  const hours = Number(range);
  const from = useMemo(() => dayjs().subtract(hours, 'hour').toISOString(), [hours]);
  const daily = hours > 72;
  const q = useQuery({
    queryKey: ['sensor-stats', zoneId, hours],
    queryFn: () => api.get<SensorAggregate[]>('/api/sensor-data/statistics', { zoneId, from, interval: daily ? 'Day' : 'Hour' }),
  });
  const data = (q.data ?? []).map((d) => ({
    time: dayjs(d.periodStart).format(daily ? 'DD/MM' : hours > 24 ? 'DD/MM HH:mm' : 'HH:mm'),
    temp: d.avgTemperature, hum: d.avgHumidity, soil: d.avgSoilMoisture,
  }));

  return (
    <Card>
      <Group justify="space-between" mb="md" wrap="wrap" gap="xs">
        <Text fw={600}>{t('chart.title')}</Text>
        <SegmentedControl size="xs" value={range} onChange={setRange}
          data={[
            { value: '24', label: t('chart.24h') },
            { value: '72', label: t('chart.3d') },
            { value: '168', label: t('chart.7d') },
            { value: '720', label: t('chart.30d') },
          ]} />
      </Group>
      {q.isPending ? <Loading h={280} /> : q.isError ? <ErrorAlert error={q.error} /> : data.length === 0 ? (
        <EmptyState title={t('chart.empty')} description={t('chart.emptyDesc')} />
      ) : (
        <LineChart
          h={280} data={data} dataKey="time" curveType="monotone" withDots={false} withLegend
          legendProps={{ verticalAlign: 'bottom', height: 56 }}
          series={[
            { name: 'temp', label: t('chart.temp'), color: 'red.6' },
            { name: 'hum', label: t('chart.hum'), color: 'blue.6' },
            { name: 'soil', label: t('chart.soil'), color: 'leaf.6' },
          ]}
          valueFormatter={(v) => v.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 })}
          lineChartProps={{ syncId: 'sensor' }}
          gridAxis="y" tickLine="none"
        />
      )}
    </Card>
  );
}
