import { Alert, Button, Code, CopyButton, Group, Modal, NumberInput, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCheck, IconCopy, IconKey } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Actuator, ActuatorType, DeviceCredentials, DeviceStatus, DeviceType, IotDevice, Zone } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { getLabels } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

/** Thêm / sửa thiết bị IoT. Khi tạo mới trả về API key (chỉ hiển thị một lần) */
export function DeviceForm({ zones, device, opened, onClose, onCreated }: {
  zones: Zone[]; device?: IotDevice; opened: boolean; onClose: () => void; onCreated: (c: DeviceCredentials) => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      zoneId: device ? String(device.zoneId) : zones[0] ? String(zones[0].id) : null as string | null,
      deviceCode: device?.deviceCode ?? '', name: device?.name ?? '',
      deviceType: (device?.deviceType ?? 'SensorStation') as DeviceType, status: (device?.status ?? 'Offline') as DeviceStatus,
      ipAddress: device?.ipAddress ?? '', firmwareVersion: device?.firmwareVersion ?? '',
    },
    validate: {
      zoneId: (v) => (v ? null : t('devices.selectZone')),
      deviceCode: (v) => (device || /^[A-Za-z0-9_-]{3,50}$/.test(v.trim()) ? null : t('devices.codeRule')),
      name: (v) => (v.trim() ? null : t('devices.enterDeviceName')),
    },
  });
  const save = useMutation({
    mutationFn: async (v: typeof form.values) => {
      const common = { zoneId: Number(v.zoneId), name: v.name.trim(), deviceType: v.deviceType, ipAddress: v.ipAddress || null, firmwareVersion: v.firmwareVersion || null };
      if (device) { await api.put(`/api/iot-devices/${device.id}`, { ...common, status: v.status }); return null; }
      return api.post<DeviceCredentials>('/api/iot-devices', { ...common, deviceCode: v.deviceCode.trim() });
    },
    onSuccess: (creds) => {
      void qc.invalidateQueries({ queryKey: ['devices'] });
      void qc.invalidateQueries({ queryKey: ['farm-summary'] });
      if (creds) onCreated(creds); else notifySuccess(t('devices.savedMsg'));
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={device ? t('devices.edit') : t('devices.addModal')}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Select label={t('devices.colZone')} data={zones.map((z) => ({ value: String(z.id), label: z.name }))} {...form.getInputProps('zoneId')} />
          {!device && (
            <TextInput label={t('devices.code')} required placeholder={t('devices.codePlaceholder')} description={t('devices.codeDesc')}
              data-autofocus {...form.getInputProps('deviceCode')} />
          )}
          <TextInput label={t('devices.displayName')} required {...form.getInputProps('name')} />
          <Select label={t('devices.colType')} data={L.deviceTypeOptions} {...form.getInputProps('deviceType')} />
          {device && <Select label={t('devices.colStatus')} data={L.deviceStatusOptions} {...form.getInputProps('status')}
            description={t('devices.maintenanceDesc')} />}
          <Group grow>
            <TextInput label={t('devices.ipAddress')} placeholder="192.168.1.50" {...form.getInputProps('ipAddress')} />
            <TextInput label={t('devices.firmware')} placeholder="1.0.0" {...form.getInputProps('firmwareVersion')} />
          </Group>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{device ? t('common.save') : t('devices.createBtn')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Hiện API key một lần duy nhất sau khi tạo / cấp lại */
export function CredentialsModal({ creds, onClose }: { creds: DeviceCredentials | null; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Modal opened={!!creds} onClose={onClose} title={t('devices.credsTitle')} size="lg">
      {creds && (
        <Stack>
          <Alert color="orange" icon={<IconKey size={18} />} title={t('devices.saveKeyTitle')}>
            {t('devices.saveKeyBody')}
          </Alert>
          <div>
            <Text fz="sm" fw={500} mb={4}>{t('devices.code')} (X-Device-Code)</Text>
            <Code block>{creds.device.deviceCode}</Code>
          </div>
          <div>
            <Group justify="space-between" mb={4}>
              <Text fz="sm" fw={500}>API key (X-Device-Key)</Text>
              <CopyButton value={creds.apiKey}>
                {({ copied, copy }) => (
                  <Button size="compact-xs" variant="light" color={copied ? 'teal' : 'leaf'} onClick={copy}
                    leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}>{copied ? t('common.copied') : t('common.copy')}</Button>
                )}
              </CopyButton>
            </Group>
            <Code block style={{ wordBreak: 'break-all' }}>{creds.apiKey}</Code>
          </div>
          <Group justify="flex-end"><Button onClick={onClose}>{t('devices.savedKeyBtn')}</Button></Group>
        </Stack>
      )}
    </Modal>
  );
}

export function ActuatorForm({ devices, actuator, opened, onClose }: {
  devices: IotDevice[]; actuator?: Actuator; opened: boolean; onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const controllers = devices.filter((d) => d.deviceType !== 'SensorStation');
  const form = useForm({
    initialValues: {
      iotDeviceId: actuator ? String(actuator.iotDeviceId) : controllers[0] ? String(controllers[0].id) : null as string | null,
      name: actuator?.name ?? '', actuatorType: (actuator?.actuatorType ?? 'WaterPump') as ActuatorType,
      channelPin: actuator?.channelPin ?? 1, description: actuator?.description ?? '',
    },
    validate: {
      iotDeviceId: (v) => (v ? null : t('devices.selectController')),
      name: (v) => (v.trim() ? null : t('devices.enterActuatorName')),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { name: v.name.trim(), actuatorType: v.actuatorType, channelPin: v.channelPin, description: v.description || null };
      return actuator ? api.put(`/api/actuators/${actuator.id}`, body) : api.post('/api/actuators', { ...body, iotDeviceId: Number(v.iotDeviceId) });
    },
    onSuccess: () => {
      notifySuccess(actuator ? t('common.saved') : t('devices.actuatorAdded'));
      void qc.invalidateQueries({ queryKey: ['actuators'] });
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={actuator ? t('devices.actuatorEdit') : t('devices.actuatorAdd')}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          {!actuator && (
            <Select label={t('devices.controller')} data={controllers.map((d) => ({ value: String(d.id), label: `${d.name} (${d.deviceCode})` }))}
              nothingFoundMessage={t('devices.noController')} {...form.getInputProps('iotDeviceId')} />
          )}
          <TextInput label={t('zones.nameCol')} required placeholder={t('devices.actuatorPlaceholder')} data-autofocus {...form.getInputProps('name')} />
          <Group grow>
            <Select label={t('zones.typeCol')} data={L.actuatorOptions} {...form.getInputProps('actuatorType')} />
            <NumberInput label={t('devices.relayPin')} min={0} max={64} {...form.getInputProps('channelPin')} />
          </Group>
          <Textarea label={t('common.notes')} autosize minRows={2} {...form.getInputProps('description')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
