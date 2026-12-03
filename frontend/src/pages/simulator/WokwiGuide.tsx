import {
  ActionIcon, Alert, Anchor, Badge, Button, Card, Code, CopyButton, Grid, Group, List, Loader, PasswordInput, Select, SimpleGrid,
  Stack, Table, Text, TextInput, ThemeIcon, Timeline, Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle, IconCheck, IconCircleCheck, IconCopy, IconDownload, IconExternalLink, IconKey, IconRefresh,
  IconTerminal2,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
// Lấy nguyên văn file firmware trong repo: trang luôn khớp với firmware/wokwi_smartfarm
import diagramJson from '../../../../firmware/wokwi_smartfarm/diagram.json?raw';
import librariesTxt from '../../../../firmware/wokwi_smartfarm/libraries.txt?raw';
import sketchIno from '../../../../firmware/wokwi_smartfarm/sketch.ino?raw';
import { api } from '../../api/client';
import type { Actuator, DeviceCredentials, IotDevice, Paged, SensorReading } from '../../api/types';
import { confirmAction } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { fmtNumber, getLabels, timeAgo } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions } from '../../lib/queries';

const WOKWI_NEW_ESP32 = 'https://wokwi.com/projects/new/esp32';
const TUNNEL_CMD = 'cloudflared tunnel --url http://localhost:5153';
/** Kênh 1–4 trên server ứng với 4 LED trong diagram.json */
const LED_CHANNELS = [1, 2, 3, 4];

const keyStore = (deviceId: number) => `smartfarm.sim.key.${deviceId}`;
const readKey = (deviceId: number) => { try { return localStorage.getItem(keyStore(deviceId)) ?? ''; } catch { return ''; } };
const writeKey = (deviceId: number, key: string) => { try { localStorage.setItem(keyStore(deviceId), key); } catch { /* ignore */ } };

/** Địa chỉ mà máy chủ Wokwi trên Internet không gọi tới được */
function isPrivateUrl(url: string) {
  try {
    const h = new URL(url).hostname;
    return h === 'localhost' || h.endsWith('.local') || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h === '0.0.0.0';
  } catch { return true; }
}

function fillSketch(server: string, code: string, key: string) {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return sketchIno
    .replace(/(const char\* SERVER_URL\s*=\s*)"[^"]*"/, `$1"${esc(server)}"`)
    .replace(/(const char\* DEVICE_CODE\s*=\s*)"[^"]*"/, `$1"${esc(code)}"`)
    .replace(/(const char\* DEVICE_KEY\s*=\s*)"[^"]*"/, `$1"${esc(key || 'PASTE_API_KEY_HERE')}"`);
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export default function WokwiGuide({ devices }: { devices: IotDevice[] }) {
  const { t, lang } = useI18n();
  const L = getLabels(lang);
  const [server, setServer] = useState(() => window.location.origin);
  // Mặc định chọn thiết bị có thiết bị chấp hành (bộ điều khiển/gateway), ưu tiên DEV-A1-002 của dữ liệu mẫu
  const preferred = useMemo(
    () => devices.find((d) => d.deviceCode === 'DEV-A1-002') ?? devices.find((d) => d.deviceType !== 'SensorStation') ?? devices[0],
    [devices]);
  const [deviceId, setDeviceId] = useState<string | null>(preferred ? String(preferred.id) : null);
  const device = devices.find((d) => String(d.id) === deviceId);
  const [apiKey, setApiKey] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [startedAt] = useState(() => Date.now());

  useEffect(() => { setApiKey(device ? readKey(device.id) : ''); }, [device]);

  const actuators = useQuery({
    queryKey: ['actuators', 'device', device?.id],
    enabled: !!device,
    queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { deviceId: device!.id, pageSize: 50 }),
  });
  // Theo dõi thiết bị: khi ESP32 trên Wokwi gửi heartbeat, trạng thái chuyển Online
  const live = useQuery({
    queryKey: ['devices', device?.id, 'wokwi'],
    enabled: !!device,
    queryFn: () => api.get<IotDevice>(`/api/iot-devices/${device!.id}`),
    refetchInterval: 3000,
  });
  const latest = useQuery({
    queryKey: ['sensor-latest', device?.zoneId, 'wokwi'],
    enabled: !!device,
    queryFn: () => api.get<SensorReading>('/api/sensor-data/latest', { zoneId: device!.zoneId }).catch(() => null),
    refetchInterval: 5000,
  });

  const privateUrl = isPrivateUrl(server);
  const httpsOk = server.startsWith('https://') || server.startsWith('http://');
  const trimmedServer = server.trim().replace(/\/+$/, '');
  const sketch = device ? fillSketch(trimmedServer, device.deviceCode, apiKey.trim()) : sketchIno;
  const configLines = device
    ? `const char* SERVER_URL  = "${trimmedServer}";\nconst char* DEVICE_CODE = "${device.deviceCode}";\nconst char* DEVICE_KEY  = "${apiKey.trim() || 'PASTE_API_KEY_HERE'}";`
    : '';

  const lastPing = live.data?.lastPingAt ? new Date(live.data.lastPingAt).getTime() : 0;
  const connected = live.data?.status === 'Online' && Date.now() - lastPing < 60_000;
  const pingedSinceOpen = lastPing > startedAt - 5_000;
  const ledActuators = (actuators.data?.items ?? []).filter((a) => LED_CHANNELS.includes(a.channelPin));

  async function regenerate() {
    if (!device) return;
    confirmAction(t('wokwi.regenTitle'), t('wokwi.regenMsg', { name: device.name }), t('sim.regen'), async () => {
      setRegenerating(true);
      try {
        const res = await api.post<DeviceCredentials>(`/api/iot-devices/${device.id}/regenerate-key`, {});
        setApiKey(res.apiKey); writeKey(device.id, res.apiKey);
        notifySuccess(t('wokwi.regenDone'));
      } catch (e) { notifyError(e); } finally { setRegenerating(false); }
    }, 'orange');
  }

  const files: { name: string; text: string; hint: string }[] = [
    { name: 'sketch.ino', text: sketch, hint: t('wokwi.fileSketch') },
    { name: 'diagram.json', text: diagramJson, hint: t('wokwi.fileDiagram') },
    { name: 'libraries.txt', text: librariesTxt, hint: t('wokwi.fileLibraries') },
  ];

  return (
    <Grid gap="md">
      <Grid.Col span={{ base: 12, lg: 7 }}>
        <Card>
          <Timeline active={connected ? 4 : device && apiKey ? 2 : 0} bulletSize={26} lineWidth={2}>
            {/* 1. Máy chủ */}
            <Timeline.Item bullet={<Text fz="xs" fw={700}>1</Text>} title={<Text fw={600}>{t('wokwi.step1')}</Text>}>
              <Text fz="sm" c="dimmed" mb="xs">{t('wokwi.step1Desc')}</Text>
              <TextInput value={server} onChange={(e) => setServer(e.currentTarget.value)} label={t('wokwi.serverUrl')}
                error={!httpsOk ? t('wokwi.serverInvalid') : undefined} />
              {privateUrl && httpsOk && (
                <Alert mt="sm" color="orange" variant="light" icon={<IconAlertTriangle size={18} />} title={t('wokwi.localTitle')}>
                  <Text fz="sm" mb="xs">{t('wokwi.localDesc')}</Text>
                  <CommandLine text={TUNNEL_CMD} />
                  <Text fz="xs" c="dimmed" mt={6}>{t('wokwi.localAfter')}</Text>
                </Alert>
              )}
            </Timeline.Item>

            {/* 2. Thiết bị + khoá */}
            <Timeline.Item bullet={<Text fz="xs" fw={700}>2</Text>} title={<Text fw={600}>{t('wokwi.step2')}</Text>}>
              <Text fz="sm" c="dimmed" mb="xs">{t('wokwi.step2Desc')}</Text>
              <Stack gap="xs">
                <Select label={t('sim.device')} data={toOptions(devices, (d) => `${d.name} · ${d.deviceCode}`, (d) => d.id)}
                  value={deviceId} onChange={setDeviceId} searchable />
                {device && actuators.data && (
                  ledActuators.length ? (
                    <Group gap={6}>
                      <Text fz="xs" c="dimmed">{t('wokwi.ledMap')}</Text>
                      {ledActuators.sort((a, b) => a.channelPin - b.channelPin).map((a) => (
                        <Badge key={a.id} variant="light" size="sm">LED {a.channelPin} · {L.actuatorLabel[a.actuatorType]}</Badge>
                      ))}
                    </Group>
                  ) : (
                    <Alert color="yellow" variant="light" p="xs"><Text fz="xs">{t('wokwi.noActuators')}</Text></Alert>
                  )
                )}
                <Group align="flex-end" gap="xs" wrap="nowrap">
                  <PasswordInput style={{ flex: 1 }} label={t('sim.apiKey')} leftSection={<IconKey size={16} />} value={apiKey}
                    placeholder={t('wokwi.keyPlaceholder')} disabled={!device}
                    onChange={(e) => { setApiKey(e.currentTarget.value); if (device) writeKey(device.id, e.currentTarget.value); }} />
                  <Button variant="default" leftSection={<IconRefresh size={14} />} loading={regenerating} disabled={!device} onClick={regenerate}>
                    {t('sim.regen')}
                  </Button>
                </Group>
                <Text fz="xs" c="dimmed">{t('wokwi.keyHint')}</Text>
              </Stack>
            </Timeline.Item>

            {/* 3. Dự án Wokwi */}
            <Timeline.Item bullet={<Text fz="xs" fw={700}>3</Text>} title={<Text fw={600}>{t('wokwi.step3')}</Text>}>
              <List size="sm" spacing={4} mb="sm" type="ordered">
                <List.Item>
                  {t('wokwi.open')}{' '}
                  <Anchor href={WOKWI_NEW_ESP32} target="_blank" rel="noreferrer">wokwi.com/projects/new/esp32 <IconExternalLink size={12} /></Anchor>
                </List.Item>
                <List.Item>{t('wokwi.pasteSketch')}</List.Item>
                <List.Item>{t('wokwi.pasteDiagram')}</List.Item>
                <List.Item>{t('wokwi.addLibraries')}</List.Item>
              </List>
              <Stack gap={6}>
                {files.map((f) => (
                  <Group key={f.name} justify="space-between" wrap="nowrap" p={8} style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <Text fz="sm" fw={600} ff="monospace">{f.name}</Text>
                      <Text fz="xs" c="dimmed">{f.hint}</Text>
                    </div>
                    <Group gap={4} wrap="nowrap">
                      <CopyButton value={f.text} timeout={1500}>
                        {({ copied, copy }) => (
                          <Button size="xs" variant={copied ? 'filled' : 'light'} color={copied ? 'teal' : undefined}
                            leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />} onClick={copy}>
                            {copied ? t('wokwi.copied') : t('wokwi.copy')}
                          </Button>
                        )}
                      </CopyButton>
                      <Tooltip label={t('wokwi.download')}>
                        <ActionIcon variant="subtle" aria-label={t('wokwi.download')} onClick={() => download(f.name, f.text)}><IconDownload size={16} /></ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>
                ))}
              </Stack>
              {device && (
                <>
                  <Text fz="xs" c="dimmed" mt="sm" mb={4}>{t('wokwi.configNote')}</Text>
                  <Code block fz="xs">{apiKey ? configLines.replace(apiKey.trim(), '•'.repeat(8) + apiKey.trim().slice(-4)) : configLines}</Code>
                </>
              )}
              {!apiKey && device && <Text fz="xs" c="orange" mt={6}>{t('wokwi.missingKey')}</Text>}
            </Timeline.Item>

            {/* 4. Chạy */}
            <Timeline.Item bullet={<Text fz="xs" fw={700}>4</Text>} title={<Text fw={600}>{t('wokwi.step4')}</Text>}>
              <Text fz="sm" c="dimmed">{t('wokwi.step4Desc')}</Text>
            </Timeline.Item>
          </Timeline>
        </Card>
      </Grid.Col>

      <Grid.Col span={{ base: 12, lg: 5 }}>
        <Stack>
          {/* Trạng thái kết nối */}
          <Card>
            <Group justify="space-between" mb="sm">
              <Text fw={600}>{t('wokwi.statusTitle')}</Text>
              {device && (
                <Badge variant="dot" color={connected ? 'green' : 'gray'}>{connected ? t('wokwi.online') : t('wokwi.waiting')}</Badge>
              )}
            </Group>
            {!device ? <Text fz="sm" c="dimmed">{t('sim.devicePlaceholder')}</Text> : connected ? (
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <ThemeIcon color="green" variant="light" size="lg" radius="xl"><IconCircleCheck size={20} /></ThemeIcon>
                <div>
                  <Text fz="sm" fw={600}>{pingedSinceOpen ? t('wokwi.connectedNow') : t('wokwi.connected')}</Text>
                  <Text fz="xs" c="dimmed">{t('wokwi.lastPing', { ago: timeAgo(live.data?.lastPingAt) })}{live.data?.firmwareVersion ? ` · FW ${live.data.firmwareVersion}` : ''}</Text>
                </div>
              </Group>
            ) : (
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <ThemeIcon color="gray" variant="light" size="lg" radius="xl"><Loader size={16} color="gray" /></ThemeIcon>
                <div>
                  <Text fz="sm" fw={600}>{t('wokwi.waitingTitle', { code: device.deviceCode })}</Text>
                  <Text fz="xs" c="dimmed">{live.data?.lastPingAt ? t('wokwi.lastPing', { ago: timeAgo(live.data.lastPingAt) }) : t('wokwi.neverPinged')}</Text>
                </div>
              </Group>
            )}
            {device && latest.data && (
              <SimpleGrid cols={3} spacing="xs" mt="md">
                <Reading label={L.metricLabel.Temperature.label} value={`${fmtNumber(latest.data.temperature, 1)}°C`} />
                <Reading label={L.metricLabel.Humidity.label} value={`${fmtNumber(latest.data.humidity, 1)}%`} />
                <Reading label={L.metricLabel.SoilMoisture.label} value={`${fmtNumber(latest.data.soilMoisture, 1)}%`} />
              </SimpleGrid>
            )}
            {device && latest.data && (
              <Text fz="xs" c="dimmed" mt={6}>{t('wokwi.latestFrom', { code: latest.data.deviceCode, ago: timeAgo(latest.data.recordedAt) })}</Text>
            )}
            {device && (
              <Button variant="light" fullWidth mt="md" component={Link} to={`/zones/${device.zoneId}`}>{t('wokwi.openZone')}</Button>
            )}
          </Card>

          {/* Kịch bản demo */}
          <Card>
            <Text fw={600} mb="xs">{t('wokwi.demoTitle')}</Text>
            <Table fz="sm" verticalSpacing={6}>
              <Table.Tbody>
                {(['1', '2', '3', '4'] as const).map((n) => (
                  <Table.Tr key={n}>
                    <Table.Td>{t(`wokwi.demo${n}Do`)}</Table.Td>
                    <Table.Td c="dimmed">{t(`wokwi.demo${n}Result`)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Text fz="xs" c="dimmed" mt="xs">{t('wokwi.cooldownNote')}</Text>
          </Card>

          {/* Xử lý lỗi */}
          <Card>
            <Text fw={600} mb="xs">{t('wokwi.troubleTitle')}</Text>
            <Stack gap={8}>
              {(['1', '2', '3', '4'] as const).map((n) => (
                <div key={n}>
                  <Code fz="xs">{t(`wokwi.trouble${n}Msg`)}</Code>
                  <Text fz="xs" c="dimmed" mt={2}>{t(`wokwi.trouble${n}Fix`)}</Text>
                </div>
              ))}
            </Stack>
          </Card>
        </Stack>
      </Grid.Col>
    </Grid>
  );
}

function CommandLine({ text }: { text: string }) {
  return (
    <Group gap={6} wrap="nowrap" p={6} pl={10} style={{ background: 'var(--mantine-color-dark-7)', borderRadius: 8 }}>
      <IconTerminal2 size={16} color="var(--mantine-color-gray-5)" />
      <Text ff="monospace" fz="xs" c="gray.2" style={{ flex: 1, overflowX: 'auto', whiteSpace: 'nowrap' }}>{text}</Text>
      <CopyButton value={text} timeout={1500}>
        {({ copied, copy }) => (
          <ActionIcon variant="subtle" color={copied ? 'teal' : 'gray'} onClick={copy} aria-label="copy">
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          </ActionIcon>
        )}
      </CopyButton>
    </Group>
  );
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <Card padding="xs" radius="md" ta="center" withBorder>
      <Text fz="md" fw={700} className="tabular">{value}</Text>
      <Text fz={11} c="dimmed" lineClamp={1}>{label}</Text>
    </Card>
  );
}
