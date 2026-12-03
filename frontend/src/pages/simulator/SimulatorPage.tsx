import {
  Alert, Badge, Button, Card, Grid, Group, Indicator, PasswordInput, ScrollArea, SegmentedControl, Select, SimpleGrid,
  Slider, Stack, Table, Tabs, Text, ThemeIcon, Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle, IconBolt, IconCloudStorm, IconDroplet, IconInfoCircle, IconKey, IconPlayerPlay, IconPlayerStop,
  IconCpu, IconRefresh, IconSun, IconTemperature, IconWifi, IconWorld,
} from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import WokwiGuide from './WokwiGuide';
import { api } from '../../api/client';
import type { Actuator, ActuatorType, DeviceCredentials, Paged } from '../../api/types';
import { confirmAction, EmptyState, PageHeader } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import type { TranslationKey } from '../../i18n/translations';
import { fmtNumber, getLabels } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions, useDevices, useZones } from '../../lib/queries';

/* ---------- Kiểu dữ liệu ---------- */

type MetricKey = 'temperature' | 'humidity' | 'soilMoisture' | 'soilPh' | 'lightLux' | 'co2Ppm';
type Readings = Record<MetricKey, number>;

interface Command { actuatorId: number; channelPin: number; actuatorType: ActuatorType; isActive: boolean; autoOffAt?: string | null }
interface TelemetryResult { sensorDataId: number; alertsCreated: number; rulesTriggered: number; commands: Command[] }
interface LogRow { id: number; at: string; kind: 'telemetry' | 'heartbeat'; ok: boolean; text: string }

const METRICS: { key: MetricKey; api: string; min: number; max: number; step: number; digits: number }[] = [
  { key: 'temperature', api: 'Temperature', min: 0, max: 50, step: 0.1, digits: 1 },
  { key: 'humidity', api: 'Humidity', min: 0, max: 100, step: 0.5, digits: 1 },
  { key: 'soilMoisture', api: 'SoilMoisture', min: 0, max: 100, step: 0.5, digits: 1 },
  { key: 'soilPh', api: 'SoilPh', min: 3, max: 10, step: 0.1, digits: 1 },
  { key: 'lightLux', api: 'LightLux', min: 0, max: 60000, step: 100, digits: 0 },
  { key: 'co2Ppm', api: 'Co2Ppm', min: 300, max: 2000, step: 5, digits: 0 },
];

const NORMAL: Readings = { temperature: 28, humidity: 70, soilMoisture: 55, soilPh: 6.5, lightLux: 15000, co2Ppm: 450 };
const SCENARIOS: { key: TranslationKey; icon: React.ReactNode; color: string; values: Partial<Readings> }[] = [
  { key: 'sim.scenarioNormal', icon: <IconRefresh size={16} />, color: 'leaf', values: NORMAL },
  { key: 'sim.scenarioDry', icon: <IconDroplet size={16} />, color: 'orange', values: { soilMoisture: 25 } },
  { key: 'sim.scenarioHot', icon: <IconSun size={16} />, color: 'red', values: { temperature: 39, humidity: 42, lightLux: 52000 } },
  { key: 'sim.scenarioRain', icon: <IconCloudStorm size={16} />, color: 'blue', values: { humidity: 95, soilMoisture: 85, lightLux: 3000, temperature: 24 } },
];

const INTERVALS = ['3', '5', '10', '30'];
const keyStore = (deviceId: number) => `smartfarm.sim.key.${deviceId}`;
const readKey = (deviceId: number) => { try { return localStorage.getItem(keyStore(deviceId)) ?? ''; } catch { return ''; } };
const writeKey = (deviceId: number, key: string) => { try { localStorage.setItem(keyStore(deviceId), key); } catch { /* ignore */ } };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const noise = (amp: number) => (Math.random() - 0.5) * 2 * amp;
const toward = (v: number, target: number, rate: number) => v + (target - v) * rate;

/** Một bước "vật lý" đơn giản: thiết bị đang bật làm thay đổi môi trường */
function step(r: Readings, active: Set<ActuatorType>): Readings {
  const n = { ...r };
  const watering = active.has('WaterPump') || active.has('DripValve');
  n.soilMoisture += watering ? 3 + noise(0.5) : -0.7 + noise(0.2);
  if (active.has('Mister')) { n.humidity += 2; n.temperature -= 0.3; n.soilMoisture += 0.5; }
  if (active.has('VentilationFan')) { n.temperature -= 0.5; n.humidity -= 0.8; n.co2Ppm = toward(n.co2Ppm, 420, 0.25); }
  if (active.has('Heater')) n.temperature += 0.6;
  n.temperature = toward(n.temperature, 30, 0.04) + noise(0.15);
  n.humidity = toward(n.humidity, 68, 0.03) + noise(0.4);
  n.lightLux = active.has('ShadeCurtain') ? toward(n.lightLux, 6000, 0.3)
    : active.has('GrowLight') ? toward(n.lightLux, 28000, 0.3) : toward(n.lightLux, 18000, 0.05) + noise(300);
  n.co2Ppm = toward(n.co2Ppm, 460, 0.03) + noise(6);
  n.soilPh = toward(n.soilPh, 6.5, 0.02) + noise(0.02);
  for (const m of METRICS) n[m.key] = clamp(n[m.key], m.min, m.max);
  return n;
}

async function gateway<T>(path: string, code: string, key: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/device-gateway/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Code': code, 'X-Device-Key': key },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = '';
    try { const j = await res.json(); detail = j.detail ?? j.title ?? ''; } catch { /* không có nội dung */ }
    throw Object.assign(new Error(detail || `HTTP ${res.status}`), { status: res.status });
  }
  return res.json() as Promise<T>;
}

/* ---------- Trang ---------- */

export default function SimulatorPage() {
  const { t, lang } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const devices = useDevices({});
  const zones = useZones();
  const [search, setSearch] = useSearchParams();
  const tab = search.get('tab') === 'wokwi' ? 'wokwi' : 'web';
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const device = devices.data?.items.find((d) => String(d.id) === deviceId);
  const [apiKey, setApiKey] = useState('');
  const [interval, setIntervalSec] = useState('5');
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [running, setRunning] = useState(false);
  const [readings, setReadings] = useState<Readings>(NORMAL);
  const [commands, setCommands] = useState<Command[]>([]);
  const [stats, setStats] = useState({ sent: 0, rules: 0, alerts: 0 });
  const [log, setLog] = useState<LogRow[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  // Bơm, van, quạt của cả khu vực (bộ điều khiển có thể là thiết bị khác với trạm cảm biến)
  const zoneActuators = useQuery({
    queryKey: ['actuators', device?.zoneId, 'sim'],
    enabled: !!device,
    queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId: device!.zoneId, pageSize: 100 }),
    refetchInterval: running ? Math.min(Number(interval), 5) * 1000 : false,
  });
  const actuatorList = zoneActuators.data?.items ?? [];

  // Giá trị mới nhất cho vòng lặp (tránh closure cũ)
  const live = useRef({ readings, commands, actuatorList, mode, apiKey, code: device?.deviceCode ?? '' });
  live.current = { readings, commands, actuatorList, mode, apiKey, code: device?.deviceCode ?? '' };
  const seq = useRef(0);
  const tick = useRef(0);

  useEffect(() => {
    if (!device) return;
    setApiKey(readKey(device.id));
    setCommands([]); setStats({ sent: 0, rules: 0, alerts: 0 }); setLog([]); setLastError(null); setRunning(false);
  }, [device?.id]);

  const addLog = useCallback((row: Omit<LogRow, 'id' | 'at'>) => {
    setLog((l) => [{ ...row, id: ++seq.current, at: new Date().toISOString() }, ...l].slice(0, 60));
  }, []);

  const fail = useCallback((kind: LogRow['kind'], e: unknown) => {
    const status = (e as { status?: number }).status;
    const msg = status === 401 ? t('sim.errKey') : status === 429 ? t('sim.errRate') : (e as Error).message;
    addLog({ kind, ok: false, text: msg });
    setLastError(msg);
    if (status === 401 || status === 400) setRunning(false);
  }, [addLog, t]);

  const heartbeat = useCallback(async () => {
    const { code, apiKey: key } = live.current;
    try {
      const cmds = await gateway<Command[]>('heartbeat', code, key, { firmwareVersion: 'web-sim-1.0', ipAddress: 'web-simulator' });
      setCommands(cmds);
      addLog({ kind: 'heartbeat', ok: true, text: t('sim.logHeartbeat', { n: cmds.length }) });
      void qc.invalidateQueries({ queryKey: ['devices'] });
    } catch (e) { fail('heartbeat', e); }
  }, [addLog, fail, qc, t]);

  const send = useCallback(async () => {
    const cur = live.current;
    const active = new Set<ActuatorType>([
      ...cur.commands.filter((c) => c.isActive).map((c) => c.actuatorType),
      ...cur.actuatorList.filter((a) => a.isActive).map((a) => a.actuatorType),
    ]);
    const next = cur.mode === 'auto' ? step(cur.readings, active) : cur.readings;
    setReadings(next);
    const body = {
      temperature: +next.temperature.toFixed(1), humidity: +next.humidity.toFixed(1), soilMoisture: +next.soilMoisture.toFixed(1),
      soilPh: +next.soilPh.toFixed(2), lightLux: Math.round(next.lightLux), co2Ppm: Math.round(next.co2Ppm),
    };
    try {
      const r = await gateway<TelemetryResult>('telemetry', cur.code, cur.apiKey, body);
      setCommands(r.commands);
      setStats((s) => ({ sent: s.sent + 1, rules: s.rules + r.rulesTriggered, alerts: s.alerts + r.alertsCreated }));
      setLastError(null);
      const extra = [
        r.rulesTriggered ? t('sim.logRules', { n: r.rulesTriggered }) : '',
        r.alertsCreated ? t('sim.logAlerts', { n: r.alertsCreated }) : '',
      ].filter(Boolean).join(' · ');
      addLog({
        kind: 'telemetry', ok: true,
        text: `${fmtNumber(body.temperature, 1)}°C · ${fmtNumber(body.humidity, 0)}% · ${t('sim.soil')} ${fmtNumber(body.soilMoisture, 1)}%${extra ? ` → ${extra}` : ''}`,
      });
      if (r.rulesTriggered) void qc.invalidateQueries({ queryKey: ['actuators'] });
    } catch (e) { fail('telemetry', e); }
  }, [addLog, fail, qc, t]);

  useEffect(() => {
    if (!running) return;
    tick.current = 0;
    void heartbeat().then(send);
    const id = window.setInterval(() => {
      tick.current += 1;
      void send();
      if (tick.current % Math.max(1, Math.round(30 / Number(interval))) === 0) void heartbeat();
    }, Number(interval) * 1000);
    return () => window.clearInterval(id);
  }, [running, interval, heartbeat, send]);

  async function regenerate() {
    if (!device) return;
    confirmAction(t('sim.regenTitle'), t('sim.regenBody'), t('sim.regenConfirm'), async () => {
      try {
        const res = await api.post<DeviceCredentials>(`/api/iot-devices/${device.id}/regenerate-key`, {});
        setApiKey(res.apiKey); writeKey(device.id, res.apiKey);
        notifySuccess(t('sim.regenDone'));
      } catch (e) { notifyError(e); }
    }, 'orange');
  }

  const zoneName = useMemo(() => {
    const m = new Map((zones.data?.items ?? []).map((z) => [z.id, z.name]));
    return (id: number) => m.get(id) ?? `#${id}`;
  }, [zones.data]);
  const deviceCode = (id: number) => devices.data?.items.find((d) => d.id === id)?.deviceCode ?? `#${id}`;

  const deviceOptions = toOptions(devices.data?.items, (d) => `${d.name} · ${d.deviceCode} (${zoneName(d.zoneId)})`, (d) => d.id);
  const canStart = !!device && apiKey.trim().length > 0;

  return (
    <>
      <PageHeader title={t('sim.title')} description={t('sim.subtitle')} />

      {devices.data && devices.data.items.length === 0 ? (
        <EmptyState title={t('sim.noDevices')} description={t('sim.noDevicesHint')}
          action={<Button component={Link} to="/farms">{t('nav.farms')}</Button>} />
      ) : (
      <Tabs value={tab} onChange={(v) => setSearch(v === 'wokwi' ? { tab: 'wokwi' } : {}, { replace: true })} keepMounted>
        <Tabs.List mb="md">
          <Tabs.Tab value="web" leftSection={<IconWorld size={16} />}>{t('sim.tabWeb')}</Tabs.Tab>
          <Tabs.Tab value="wokwi" leftSection={<IconCpu size={16} />}>{t('sim.tabWokwi')}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="wokwi">
          <Alert variant="light" color="blue" icon={<IconInfoCircle size={18} />} mb="lg">{t('wokwi.intro')}</Alert>
          {devices.data && <WokwiGuide devices={devices.data.items} />}
        </Tabs.Panel>
        <Tabs.Panel value="web">
      <Alert variant="light" color="blue" icon={<IconInfoCircle size={18} />} mb="lg">{t('sim.howTo')}</Alert>
        <Grid gap="md">
          {/* ----- Kết nối ----- */}
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Card h="100%">
              <Group justify="space-between" mb="md">
                <Text fw={600}>{t('sim.connection')}</Text>
                <Indicator color={running ? (lastError ? 'orange' : 'green') : 'gray'} processing={running && !lastError} size={10} position="middle-start" offset={-14}>
                  <Badge variant="light" color={running ? (lastError ? 'orange' : 'green') : 'gray'} ml="md">
                    {running ? (lastError ? t('sim.statusError') : t('sim.statusRunning')) : t('sim.statusStopped')}
                  </Badge>
                </Indicator>
              </Group>
              <Stack>
                <Select label={t('sim.device')} placeholder={t('sim.devicePlaceholder')} data={deviceOptions} value={deviceId}
                  onChange={setDeviceId} searchable disabled={running} nothingFoundMessage="–" />
                <PasswordInput label={t('sim.apiKey')} description={t('sim.apiKeyHint')} value={apiKey} disabled={running || !device}
                  leftSection={<IconKey size={16} />}
                  onChange={(e) => { setApiKey(e.currentTarget.value); if (device) writeKey(device.id, e.currentTarget.value); }} />
                <Group gap="xs">
                  <Button variant="default" size="xs" leftSection={<IconRefresh size={14} />} disabled={!device || running} onClick={regenerate}>
                    {t('sim.regen')}
                  </Button>
                </Group>
                <Group grow align="flex-end">
                  <Select label={t('sim.interval')} data={INTERVALS.map((s) => ({ value: s, label: t('sim.seconds', { n: s }) }))}
                    value={interval} onChange={(v) => v && setIntervalSec(v)} />
                  <Stack gap={4}>
                    <Text fz="sm" fw={500}>{t('sim.mode')}</Text>
                    <SegmentedControl value={mode} onChange={(v) => setMode(v as 'auto' | 'manual')}
                      data={[{ value: 'auto', label: t('sim.modeAuto') }, { value: 'manual', label: t('sim.modeManual') }]} />
                  </Stack>
                </Group>
                {running ? (
                  <Button color="red" size="md" leftSection={<IconPlayerStop size={18} />} onClick={() => setRunning(false)}>{t('sim.stop')}</Button>
                ) : (
                  <Button size="md" leftSection={<IconPlayerPlay size={18} />} disabled={!canStart}
                    onClick={() => { setLastError(null); setRunning(true); }}>{t('sim.start')}</Button>
                )}
                {lastError && <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />}>{lastError}</Alert>}
                <SimpleGrid cols={3} spacing="xs">
                  <MiniStat label={t('sim.statSent')} value={stats.sent} />
                  <MiniStat label={t('sim.statRules')} value={stats.rules} />
                  <MiniStat label={t('sim.statAlerts')} value={stats.alerts} />
                </SimpleGrid>
                {device && (
                  <Button variant="subtle" component={Link} to={`/zones/${device.zoneId}`}>{t('sim.openZone', { zone: zoneName(device.zoneId) })}</Button>
                )}
              </Stack>
            </Card>
          </Grid.Col>

          {/* ----- Cảm biến ảo ----- */}
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Card h="100%">
              <Group justify="space-between" mb="xs" wrap="wrap">
                <Group gap="xs"><ThemeIcon variant="light"><IconTemperature size={18} /></ThemeIcon><Text fw={600}>{t('sim.sensors')}</Text></Group>
                <Group gap={6}>
                  {SCENARIOS.map((s) => (
                    <Tooltip key={s.key} label={t(`${s.key}Hint` as TranslationKey)}>
                      <Button size="compact-sm" variant="light" color={s.color} leftSection={s.icon}
                        onClick={() => setReadings((r) => ({ ...r, ...s.values }))}>{t(s.key)}</Button>
                    </Tooltip>
                  ))}
                </Group>
              </Group>
              <Text c="dimmed" fz="sm" mb="md">{mode === 'auto' ? t('sim.autoHint') : t('sim.manualHint')}</Text>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg" verticalSpacing="lg">
                {METRICS.map((m) => {
                  const meta = L.metricLabel[m.api];
                  return (
                    <div key={m.key}>
                      <Group justify="space-between" mb={4}>
                        <Text fz="sm" fw={500}>{meta.label}</Text>
                        <Text fz="sm" fw={700} className="tabular">{fmtNumber(readings[m.key], m.digits)} {meta.unit}</Text>
                      </Group>
                      <Slider min={m.min} max={m.max} step={m.step} value={readings[m.key]} label={null}
                        onChange={(v) => setReadings((r) => ({ ...r, [m.key]: v }))} />
                    </div>
                  );
                })}
              </SimpleGrid>
            </Card>
          </Grid.Col>

          {/* ----- Thiết bị chấp hành ----- */}
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Card h="100%">
              <Group gap="xs" mb="md"><ThemeIcon variant="light" color="yellow"><IconBolt size={18} /></ThemeIcon><Text fw={600}>{t('sim.actuators')}</Text></Group>
              {!device ? (
                <Text c="dimmed" fz="sm">{t('sim.actuatorsIdle')}</Text>
              ) : actuatorList.length === 0 ? (
                <Text c="dimmed" fz="sm">{t('sim.noActuators')}</Text>
              ) : (
                <Stack gap="xs">
                  {actuatorList.map((a) => (
                    <Group key={a.id} justify="space-between" wrap="nowrap" p="sm"
                      style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10, background: a.isActive ? 'var(--mantine-color-leaf-light)' : undefined }}>
                      <Group gap="sm" wrap="nowrap">
                        <Indicator color={a.isActive ? 'green' : 'gray'} processing={a.isActive} size={12} position="middle-center" />
                        <div>
                          <Text fz="sm" fw={600}>{a.name}</Text>
                          <Text fz="xs" c="dimmed">{L.actuatorLabel[a.actuatorType]} · {deviceCode(a.iotDeviceId)} · {t('sim.channel', { n: a.channelPin })}</Text>
                        </div>
                      </Group>
                      <Stack gap={0} align="flex-end">
                        <Badge color={a.isActive ? 'green' : 'gray'}>{a.isActive ? t('sim.on') : t('sim.off')}</Badge>
                        {a.isActive && a.autoOffAt && <Text fz="xs" c="dimmed">{t('sim.autoOff', { time: dayjs(a.autoOffAt).format('HH:mm:ss') })}</Text>}
                      </Stack>
                    </Group>
                  ))}
                </Stack>
              )}
              <Text c="dimmed" fz="xs" mt="md">{t('sim.actuatorsHint')}</Text>
            </Card>
          </Grid.Col>

          {/* ----- Nhật ký gói tin ----- */}
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Card h="100%">
              <Group gap="xs" mb="md"><ThemeIcon variant="light" color="grape"><IconWifi size={18} /></ThemeIcon><Text fw={600}>{t('sim.log')}</Text></Group>
              {log.length === 0 ? <Text c="dimmed" fz="sm">{t('sim.logEmpty')}</Text> : (
                <ScrollArea h={300}>
                  <Table fz="sm" verticalSpacing={6}>
                    <Table.Tbody>
                      {log.map((r) => (
                        <Table.Tr key={r.id}>
                          <Table.Td w={84} c="dimmed" className="tabular">{dayjs(r.at).format('HH:mm:ss')}</Table.Td>
                          <Table.Td w={110}><Badge variant="light" color={!r.ok ? 'red' : r.kind === 'telemetry' ? 'blue' : 'gray'}>{r.kind === 'telemetry' ? t('sim.kindTelemetry') : t('sim.kindHeartbeat')}</Badge></Table.Td>
                          <Table.Td>{r.text}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea>
              )}
            </Card>
          </Grid.Col>
        </Grid>
        </Tabs.Panel>
      </Tabs>
      )}
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <Card padding="xs" radius="md" ta="center">
      <Text fz={22} fw={800} className="tabular">{value}</Text>
      <Text fz="xs" c="dimmed">{label}</Text>
    </Card>
  );
}
