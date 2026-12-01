import { LineChart } from '@mantine/charts';
import { Card, Group, SegmentedControl, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type { SensorAggregate } from '../api/types';
import { EmptyState, ErrorAlert, Loading } from './ui';

export function SensorChart({ zoneId }: { zoneId: number }) {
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
        <Text fw={600}>Diễn biến cảm biến</Text>
        <SegmentedControl size="xs" value={range} onChange={setRange}
          data={[{ value: '24', label: '24 giờ' }, { value: '72', label: '3 ngày' }, { value: '168', label: '7 ngày' }, { value: '720', label: '30 ngày' }]} />
      </Group>
      {q.isPending ? <Loading h={280} /> : q.isError ? <ErrorAlert error={q.error} /> : data.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu trong khoảng thời gian này" description="Dữ liệu xuất hiện khi thiết bị cảm biến bắt đầu gửi số đo." />
      ) : (
        <LineChart
          h={280} data={data} dataKey="time" curveType="monotone" withDots={false} withLegend
          legendProps={{ verticalAlign: 'bottom', height: 56 }}
          series={[
            { name: 'temp', label: 'Nhiệt độ (°C)', color: 'red.6' },
            { name: 'hum', label: 'Độ ẩm KK (%)', color: 'blue.6' },
            { name: 'soil', label: 'Độ ẩm đất (%)', color: 'leaf.6' },
          ]}
          valueFormatter={(v) => v.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
          lineChartProps={{ syncId: 'sensor' }}
          gridAxis="y" tickLine="none"
        />
      )}
    </Card>
  );
}
