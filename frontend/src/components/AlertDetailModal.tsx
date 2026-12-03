import { Badge, Button, Card, Divider, Group, Loader, Modal, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconCheck, IconCpu, IconMapPin } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Actuator, Alert, Farm, IotDevice, Paged, SensorReading, Zone } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { deviceStatusColor, fmtDateTime, fmtNumber, getLabels, severityColor, timeAgo } from '../lib/format';

/** Chi tiết một cảnh báo kèm thông tin thiết bị đã phát sinh cảnh báo (nếu có). */
export function AlertDetailModal({ alertId, onClose, onResolve, resolving }: {
  alertId: number | null;
  onClose: () => void;
  onResolve?: (id: number) => void;
  resolving?: boolean;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const navigate = useNavigate();
  const enabled = alertId != null;

  const alert = useQuery({ queryKey: ['alert', alertId], enabled, queryFn: () => api.get<Alert>(`/api/alerts/${alertId}`) });
  const deviceId = alert.data?.iotDeviceId ?? null;
  const zoneId = alert.data?.zoneId;

  const device = useQuery({
    queryKey: ['device', deviceId], enabled: deviceId != null, retry: false,
    queryFn: () => api.get<IotDevice>(`/api/iot-devices/${deviceId}`),
  });
  const zone = useQuery({ queryKey: ['zone', zoneId], enabled: zoneId != null, queryFn: () => api.get<Zone>(`/api/zones/${zoneId}`) });
  const farm = useQuery({
    queryKey: ['farm', zone.data?.farmId], enabled: !!zone.data,
    queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`),
  });
  const reading = useQuery({
    queryKey: ['sensor-data', 'device-latest', deviceId], enabled: deviceId != null,
    queryFn: () => api.get<Paged<SensorReading>>('/api/sensor-data', { deviceId: deviceId ?? undefined, pageSize: 1 }),
  });
  const actuators = useQuery({
    queryKey: ['actuators', 'device', deviceId], enabled: deviceId != null,
    queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { deviceId: deviceId ?? undefined, pageSize: 50 }),
  });

  const a = alert.data;
  const r = reading.data?.items[0];
  const m = L.metricLabel;

  return (
    <Modal opened={enabled} onClose={onClose} title={<Text fw={700}>{t('alertDetail.title')}</Text>} size="lg">
      {alert.isPending ? <Group justify="center" p="lg"><Loader size="sm" /></Group> : alert.isError || !a ? (
        <Text c="red">{alert.error?.message ?? t('alertDetail.deviceGone')}</Text>
      ) : (
        <Stack gap="md">
          <Stack gap={4}>
            <Group gap="xs">
              <Badge color={severityColor[a.severity]}>{L.severityLabel[a.severity]}</Badge>
              {a.isResolved && <Badge color="gray" variant="light">{t('alerts.tabDone')}</Badge>}
              <Text fz="xs" c="dimmed">{fmtDateTime(a.createdAt)} · {timeAgo(a.createdAt)}</Text>
            </Group>
            <Text fw={600}>{a.title}</Text>
            <Text fz="sm" c="dimmed">{a.message}</Text>
            {a.isResolved && <Text fz="xs" c="dimmed">{t('alerts.resolvedBy', { by: a.resolvedBy ?? t('common.system'), at: fmtDateTime(a.resolvedAt) })}</Text>}
          </Stack>

          <Group gap={6}>
            <IconMapPin size={16} />
            <Text fz="sm">{farm.data?.name ?? '…'} › {zone.data?.name ?? `#${a.zoneId}`}</Text>
          </Group>

          <Divider label={<Group gap={6}><IconCpu size={14} />{t('alertDetail.device')}</Group>} labelPosition="left" />

          {deviceId == null ? <Text fz="sm" c="dimmed">{t('alertDetail.noDevice')}</Text>
            : device.isPending ? <Loader size="sm" />
              : device.isError ? <Text fz="sm" c="dimmed">{t('alertDetail.deviceGone')}</Text> : (
                <Stack gap="sm">
                  <Group justify="space-between">
                    <Text fw={600}>{device.data.name}</Text>
                    <Badge color={deviceStatusColor[device.data.status]}>{L.deviceStatusLabel[device.data.status]}</Badge>
                  </Group>
                  <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs" verticalSpacing={6}>
                    <Info label={t('alertDetail.code')}><Text ff="monospace" fz="sm">{device.data.deviceCode}</Text></Info>
                    <Info label={t('alertDetail.type')}>{L.deviceTypeLabel[device.data.deviceType]}</Info>
                    <Info label={t('alertDetail.lastPing')}>
                      {device.data.lastPingAt ? `${timeAgo(device.data.lastPingAt)} (${fmtDateTime(device.data.lastPingAt)})` : t('alertDetail.never')}
                    </Info>
                    <Info label={t('alertDetail.ip')}>{device.data.ipAddress || '–'}</Info>
                    <Info label="Firmware">{device.data.firmwareVersion || '–'}</Info>
                  </SimpleGrid>

                  <Card withBorder padding="sm">
                    <Text fz="sm" fw={600} mb={6}>
                      {t('alertDetail.latest')}{r && <Text span fz="xs" c="dimmed" fw={400}> · {timeAgo(r.recordedAt)}</Text>}
                    </Text>
                    {!r ? <Text fz="sm" c="dimmed">{t('alertDetail.noReading')}</Text> : (
                      <SimpleGrid cols={{ base: 2, xs: 3 }} spacing="xs">
                        <Metric label={m.Temperature.label} value={`${fmtNumber(r.temperature, 1)} ${m.Temperature.unit}`} />
                        <Metric label={m.Humidity.label} value={`${fmtNumber(r.humidity, 1)} ${m.Humidity.unit}`} />
                        <Metric label={m.SoilMoisture.label} value={`${fmtNumber(r.soilMoisture, 1)} ${m.SoilMoisture.unit}`} />
                        {r.soilPh != null && <Metric label={m.SoilPh.label} value={fmtNumber(r.soilPh, 2)} />}
                        {r.lightLux != null && <Metric label={m.LightLux.label} value={`${fmtNumber(r.lightLux)} ${m.LightLux.unit}`} />}
                        {r.co2Ppm != null && <Metric label={m.Co2Ppm.label} value={`${fmtNumber(r.co2Ppm)} ${m.Co2Ppm.unit}`} />}
                      </SimpleGrid>
                    )}
                  </Card>

                  {(actuators.data?.items.length ?? 0) > 0 && (
                    <Stack gap={4}>
                      <Text fz="sm" fw={600}>{t('alertDetail.actuators')}</Text>
                      {actuators.data!.items.map((x) => (
                        <Group key={x.id} justify="space-between">
                          <Text fz="sm">{x.name} <Text span c="dimmed" fz="xs">· {L.actuatorLabel[x.actuatorType]} · CH{x.channelPin}</Text></Text>
                          <Badge color={x.isActive ? 'green' : 'gray'} variant="light">{x.isActive ? t('alertDetail.on') : t('alertDetail.off')}</Badge>
                        </Group>
                      ))}
                    </Stack>
                  )}
                </Stack>
              )}

          <Group justify="flex-end" gap="sm">
            <Button variant="default" leftSection={<IconMapPin size={16} />} onClick={() => { onClose(); navigate(`/zones/${a.zoneId}`); }}>
              {t('alertDetail.openZone')}
            </Button>
            {!a.isResolved && onResolve && (
              <Button leftSection={<IconCheck size={16} />} loading={resolving} onClick={() => onResolve(a.id)}>{t('alerts.markResolved')}</Button>
            )}
          </Group>
        </Stack>
      )}
    </Modal>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text fz="xs" c="dimmed">{label}</Text>
      <Text fz="sm" component="div">{children}</Text>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text fz="xs" c="dimmed">{label}</Text>
      <Text fw={600}>{value}</Text>
    </div>
  );
}
