import { Alert, Button, Code, CopyButton, Group, Modal, NumberInput, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCheck, IconCopy, IconKey } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Actuator, ActuatorType, DeviceCredentials, DeviceStatus, DeviceType, IotDevice, Zone } from '../../api/types';
import { actuatorOptions, deviceStatusOptions, deviceTypeOptions } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

/** Thêm / sửa thiết bị IoT. Khi tạo mới trả về API key (chỉ hiển thị một lần) */
export function DeviceForm({ zones, device, opened, onClose, onCreated }: {
  zones: Zone[]; device?: IotDevice; opened: boolean; onClose: () => void; onCreated: (c: DeviceCredentials) => void;
}) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      zoneId: device ? String(device.zoneId) : zones[0] ? String(zones[0].id) : null as string | null,
      deviceCode: device?.deviceCode ?? '', name: device?.name ?? '',
      deviceType: (device?.deviceType ?? 'SensorStation') as DeviceType, status: (device?.status ?? 'Offline') as DeviceStatus,
      ipAddress: device?.ipAddress ?? '', firmwareVersion: device?.firmwareVersion ?? '',
    },
    validate: {
      zoneId: (v) => (v ? null : 'Chọn khu vực'),
      deviceCode: (v) => (device || /^[A-Za-z0-9_-]{3,50}$/.test(v.trim()) ? null : 'Mã 3–50 ký tự: chữ, số, - hoặc _'),
      name: (v) => (v.trim() ? null : 'Nhập tên thiết bị'),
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
      if (creds) onCreated(creds); else notifySuccess('Đã lưu thiết bị');
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={device ? 'Sửa thiết bị' : 'Thêm thiết bị IoT'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Select label="Khu vực" data={zones.map((z) => ({ value: String(z.id), label: z.name }))} {...form.getInputProps('zoneId')} />
          {!device && (
            <TextInput label="Mã thiết bị" required placeholder="vd. ESP32-A1-01" description="Dùng trong firmware (X-Device-Code), không đổi được sau khi tạo"
              data-autofocus {...form.getInputProps('deviceCode')} />
          )}
          <TextInput label="Tên hiển thị" required {...form.getInputProps('name')} />
          <Select label="Loại thiết bị" data={deviceTypeOptions} {...form.getInputProps('deviceType')} />
          {device && <Select label="Trạng thái" data={deviceStatusOptions} {...form.getInputProps('status')}
            description="Đặt “Bảo trì” để tạm ngừng điều khiển tự động" />}
          <Group grow>
            <TextInput label="Địa chỉ IP" placeholder="192.168.1.50" {...form.getInputProps('ipAddress')} />
            <TextInput label="Phiên bản firmware" placeholder="1.0.0" {...form.getInputProps('firmwareVersion')} />
          </Group>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>{device ? 'Lưu' : 'Tạo thiết bị'}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Hiện API key một lần duy nhất sau khi tạo / cấp lại */
export function CredentialsModal({ creds, onClose }: { creds: DeviceCredentials | null; onClose: () => void }) {
  return (
    <Modal opened={!!creds} onClose={onClose} title="Thông tin kết nối thiết bị" size="lg">
      {creds && (
        <Stack>
          <Alert color="orange" icon={<IconKey size={18} />} title="Lưu lại API key ngay">
            Khóa này chỉ hiển thị <b>một lần</b>. Nạp vào firmware của thiết bị; nếu làm mất, hãy cấp khóa mới.
          </Alert>
          <div>
            <Text fz="sm" fw={500} mb={4}>Mã thiết bị (X-Device-Code)</Text>
            <Code block>{creds.device.deviceCode}</Code>
          </div>
          <div>
            <Group justify="space-between" mb={4}>
              <Text fz="sm" fw={500}>API key (X-Device-Key)</Text>
              <CopyButton value={creds.apiKey}>
                {({ copied, copy }) => (
                  <Button size="compact-xs" variant="light" color={copied ? 'teal' : 'leaf'} onClick={copy}
                    leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}>{copied ? 'Đã chép' : 'Chép'}</Button>
                )}
              </CopyButton>
            </Group>
            <Code block style={{ wordBreak: 'break-all' }}>{creds.apiKey}</Code>
          </div>
          <Group justify="flex-end"><Button onClick={onClose}>Tôi đã lưu</Button></Group>
        </Stack>
      )}
    </Modal>
  );
}

export function ActuatorForm({ devices, actuator, opened, onClose }: {
  devices: IotDevice[]; actuator?: Actuator; opened: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const controllers = devices.filter((d) => d.deviceType !== 'SensorStation');
  const form = useForm({
    initialValues: {
      iotDeviceId: actuator ? String(actuator.iotDeviceId) : controllers[0] ? String(controllers[0].id) : null as string | null,
      name: actuator?.name ?? '', actuatorType: (actuator?.actuatorType ?? 'WaterPump') as ActuatorType,
      channelPin: actuator?.channelPin ?? 1, description: actuator?.description ?? '',
    },
    validate: {
      iotDeviceId: (v) => (v ? null : 'Chọn bộ điều khiển'),
      name: (v) => (v.trim() ? null : 'Nhập tên'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { name: v.name.trim(), actuatorType: v.actuatorType, channelPin: v.channelPin, description: v.description || null };
      return actuator ? api.put(`/api/actuators/${actuator.id}`, body) : api.post('/api/actuators', { ...body, iotDeviceId: Number(v.iotDeviceId) });
    },
    onSuccess: () => {
      notifySuccess(actuator ? 'Đã lưu' : 'Đã thêm thiết bị chấp hành');
      void qc.invalidateQueries({ queryKey: ['actuators'] });
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={actuator ? 'Sửa thiết bị chấp hành' : 'Thêm bơm / van / quạt…'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          {!actuator && (
            <Select label="Bộ điều khiển" data={controllers.map((d) => ({ value: String(d.id), label: `${d.name} (${d.deviceCode})` }))}
              nothingFoundMessage="Chưa có bộ điều khiển – hãy thêm thiết bị loại “Bộ điều khiển” trước" {...form.getInputProps('iotDeviceId')} />
          )}
          <TextInput label="Tên" required placeholder="vd. Máy bơm tưới A1" data-autofocus {...form.getInputProps('name')} />
          <Group grow>
            <Select label="Loại" data={actuatorOptions} {...form.getInputProps('actuatorType')} />
            <NumberInput label="Kênh relay / GPIO" min={0} max={64} {...form.getInputProps('channelPin')} />
          </Group>
          <Textarea label="Ghi chú" autosize minRows={2} {...form.getInputProps('description')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
