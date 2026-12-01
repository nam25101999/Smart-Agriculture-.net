import { Button, Group, Modal, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Switch, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Actuator, AutomationRule, ComparisonOperator, SensorMetric } from '../../api/types';
import { metricLabel, metricOptions, operatorLabel, operatorOptions } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

export function RuleForm({ zoneId, actuators, rule, opened, onClose }: {
  zoneId: number; actuators: Actuator[]; rule?: AutomationRule; opened: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      name: rule?.name ?? '', metric: (rule?.metric ?? 'Temperature') as SensorMetric, operator: (rule?.operator ?? 'GreaterThan') as ComparisonOperator,
      threshold: rule?.threshold ?? 30, actuatorId: rule ? String(rule.actuatorId) : actuators[0] ? String(actuators[0].id) : null as string | null,
      turnOn: rule ? (rule.turnOn ? 'on' : 'off') : 'on', durationMinutes: rule?.durationMinutes ?? ('' as number | ''),
      cooldownMinutes: rule?.cooldownMinutes ?? 30, isEnabled: rule?.isEnabled ?? true,
    },
    validate: {
      name: (v) => (v.trim() ? null : 'Nhập tên luật'),
      actuatorId: (v) => (v ? null : 'Chọn thiết bị'),
    },
  });
  const v = form.values;
  const actuatorName = actuators.find((a) => String(a.id) === v.actuatorId)?.name ?? '…';
  const save = useMutation({
    mutationFn: (x: typeof form.values) => {
      const body = {
        zoneId, name: x.name.trim(), metric: x.metric, operator: x.operator, threshold: x.threshold, actuatorId: Number(x.actuatorId),
        turnOn: x.turnOn === 'on', durationMinutes: x.durationMinutes === '' ? null : x.durationMinutes,
        cooldownMinutes: x.cooldownMinutes, isEnabled: x.isEnabled,
      };
      return rule ? api.put(`/api/automation-rules/${rule.id}`, body) : api.post('/api/automation-rules', body);
    },
    onSuccess: () => { notifySuccess('Đã lưu luật tự động'); void qc.invalidateQueries({ queryKey: ['rules', zoneId] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={rule ? 'Sửa luật tự động' : 'Thêm luật tự động'} size="lg">
      <form onSubmit={form.onSubmit((x) => save.mutate(x))}>
        <Stack>
          <TextInput label="Tên luật" required placeholder="vd. Bật quạt khi nóng" data-autofocus {...form.getInputProps('name')} />
          <Text fw={600} fz="sm">NẾU</Text>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <Select label="Chỉ số" data={metricOptions} {...form.getInputProps('metric')} />
            <Select label="Điều kiện" data={operatorOptions} {...form.getInputProps('operator')} />
            <NumberInput label="Ngưỡng" decimalScale={2} {...form.getInputProps('threshold')} />
          </SimpleGrid>
          <Text fw={600} fz="sm">THÌ</Text>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <Select label="Thiết bị" data={actuators.map((a) => ({ value: String(a.id), label: a.name }))}
              nothingFoundMessage="Khu vực chưa có thiết bị chấp hành" {...form.getInputProps('actuatorId')} />
            <div>
              <Text fz="sm" fw={500} mb={4}>Hành động</Text>
              <SegmentedControl fullWidth data={[{ value: 'on', label: 'Bật' }, { value: 'off', label: 'Tắt' }]} {...form.getInputProps('turnOn')} />
            </div>
            <NumberInput label="Tự tắt sau (phút)" min={1} max={1440} placeholder="Không tự tắt" disabled={v.turnOn !== 'on'} {...form.getInputProps('durationMinutes')} />
            <NumberInput label="Chờ giữa 2 lần kích hoạt (phút)" min={0} max={1440} {...form.getInputProps('cooldownMinutes')} />
          </SimpleGrid>
          <Text fz="sm" c="dimmed" p="sm" bg="var(--mantine-color-default-hover)" style={{ borderRadius: 8 }}>
            Nếu <b>{metricLabel[v.metric]?.label.toLowerCase()}</b> {operatorLabel[v.operator]} <b>{v.threshold}{metricLabel[v.metric]?.unit}</b> thì
            <b> {v.turnOn === 'on' ? 'bật' : 'tắt'} {actuatorName}</b>
            {v.turnOn === 'on' && v.durationMinutes !== '' ? ` trong ${v.durationMinutes} phút` : ''}.
          </Text>
          <Switch label="Đang bật" {...form.getInputProps('isEnabled', { type: 'checkbox' })} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
