import { Badge, Card, Group, ScrollArea, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconCloudRain, IconMapPinOff, IconTemperature, IconWind } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { api } from '../api/client';
import type { Farm, Weather } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { fmtNumber } from '../lib/format';
import { ErrorAlert, Loading } from './ui';

const icon = (code?: number | null) =>
  code == null ? '🌤️' : code === 0 ? '☀️' : code <= 2 ? '🌤️' : code === 3 ? '☁️' : code <= 48 ? '🌫️' : code <= 67 ? '🌧️' : code <= 77 ? '🌨️' : code <= 82 ? '🌦️' : '⛈️';

export function WeatherCard({ farm }: { farm: Farm }) {
  const { t } = useI18n();
  const hasCoords = farm.latitude != null && farm.longitude != null;
  const q = useQuery({
    queryKey: ['weather', farm.id], enabled: hasCoords, retry: false, staleTime: 15 * 60_000,
    queryFn: () => api.get<Weather>(`/api/farms/${farm.id}/weather`),
  });

  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t('weather.title')}</Text>
        {q.data && (
          <Badge leftSection={<IconCloudRain size={12} />} color={q.data.rainNext24hMm >= 5 ? 'blue' : 'gray'}>
            {t('weather.rain24h', { v: fmtNumber(q.data.rainNext24hMm, 1) })}
          </Badge>
        )}
      </Group>
      {!hasCoords ? (
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" color="gray" size="lg"><IconMapPinOff size={18} /></ThemeIcon>
          <Text fz="sm" c="dimmed">{t('weather.addCoordsHint')}</Text>
        </Group>
      ) : q.isPending ? <Loading h={120} /> : q.isError ? <ErrorAlert error={q.error} /> : (
        <Stack gap="md">
          {q.data.current && (
            <Group gap="lg">
              <Group gap="xs">
                <Text fz={44} lh={1}>{icon(q.data.daily[0]?.weatherCode)}</Text>
                <div>
                  <Text fz={34} fw={700} lh={1}>{fmtNumber(q.data.current.temperatureC)}°C</Text>
                  <Text c="dimmed" fz="sm">{q.data.current.description}</Text>
                </div>
              </Group>
              <Stack gap={4}>
                <Group gap={6}><IconTemperature size={15} /><Text fz="sm">{t('weather.humidity', { v: fmtNumber(q.data.current.humidityPercent) })}</Text></Group>
                <Group gap={6}><IconWind size={15} /><Text fz="sm">{t('weather.wind', { v: fmtNumber(q.data.current.windSpeedKmh) })}</Text></Group>
              </Stack>
            </Group>
          )}
          <ScrollArea type="auto" offsetScrollbars>
            <Group gap="xs" wrap="nowrap">
              {q.data.daily.map((d) => (
                <Card key={d.date} withBorder padding="xs" radius="md" miw={92} ta="center">
                  <Text fz="xs" fw={600} tt="capitalize">{dayjs(d.date).format('ddd DD/MM')}</Text>
                  <Text fz={24}>{icon(d.weatherCode)}</Text>
                  <Text fz="xs">{fmtNumber(d.temperatureMinC)}° – {fmtNumber(d.temperatureMaxC)}°</Text>
                  <Text fz="xs" c={(d.precipitationMm ?? 0) >= 5 ? 'blue' : 'dimmed'} fw={(d.precipitationMm ?? 0) >= 5 ? 600 : 400}>
                    💧 {fmtNumber(d.precipitationMm, 1)} mm
                  </Text>
                </Card>
              ))}
            </Group>
          </ScrollArea>
        </Stack>
      )}
    </Card>
  );
}
