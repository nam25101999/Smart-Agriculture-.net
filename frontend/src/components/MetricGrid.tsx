import { Badge, Group, Paper, SimpleGrid, Text } from '@mantine/core';
import type { MetricStatus } from '../api/types';
import { fmtNumber, metricLabel } from '../lib/format';

const statusText = { Optimal: 'Tối ưu', Low: 'Thấp', High: 'Cao', Unknown: '' } as const;
const statusColor = { Optimal: 'leaf', Low: 'blue', High: 'orange', Unknown: 'gray' } as const;

export function MetricGrid({ metrics, compact }: { metrics: MetricStatus[]; compact?: boolean }) {
  if (metrics.length === 0) return <Text c="dimmed" fz="sm">Chưa có số liệu cảm biến</Text>;
  return (
    <SimpleGrid cols={compact ? { base: 3 } : { base: 2, xs: 3, lg: 6 }} spacing="xs">
      {metrics.map((m) => {
        const meta = metricLabel[m.metric] ?? { label: m.metric, unit: '' };
        const warn = m.status === 'Low' || m.status === 'High';
        return (
          <Paper key={m.metric} withBorder p={compact ? 8 : 'sm'} radius="md"
            bg={warn ? 'var(--mantine-color-orange-light)' : undefined}
            style={warn ? { borderColor: 'var(--mantine-color-orange-5)' } : undefined}>
            <Text fz="xs" c="dimmed" lineClamp={1}>{meta.label}</Text>
            <Group gap={4} align="baseline" wrap="nowrap">
              <Text fz={compact ? 'lg' : 22} fw={700} className="tabular">{fmtNumber(m.value, 1)}</Text>
              <Text fz="xs" c="dimmed">{meta.unit}</Text>
            </Group>
            {!compact && (
              <Group gap={6} mt={2} wrap="nowrap">
                {m.optimalMin != null && m.optimalMax != null && (
                  <Text fz={11} c="dimmed">{fmtNumber(m.optimalMin)}–{fmtNumber(m.optimalMax)}</Text>
                )}
                {m.status !== 'Unknown' && <Badge size="xs" color={statusColor[m.status]}>{statusText[m.status]}</Badge>}
              </Group>
            )}
          </Paper>
        );
      })}
    </SimpleGrid>
  );
}
