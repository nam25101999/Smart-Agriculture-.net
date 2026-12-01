import { Button, Chip, Group, Input, Modal, NumberInput, SimpleGrid, Stack, Switch, TextInput } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { IrrigationSchedule } from '../../api/types';
import { weekdayOptions } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

const num = (v: number | '') => (v === '' ? null : v);

export function ScheduleForm({ zoneId, isOpenField, schedule, opened, onClose }: {
  zoneId: number; isOpenField: boolean; schedule?: IrrigationSchedule; opened: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      title: schedule?.title ?? '', startTime: schedule?.startTime.slice(0, 5) ?? '06:00',
      durationMinutes: schedule?.durationMinutes ?? 20, waterVolumeLiters: schedule?.waterVolumeLiters ?? ('' as number | ''),
      days: schedule?.daysOfWeek.split(',').map((d) => d.trim()) ?? weekdayOptions.map((w) => w.value),
      skipIfSoilMoistureAbove: schedule?.skipIfSoilMoistureAbove ?? ('' as number | ''),
      skipIfRainMm: schedule?.skipIfRainMm ?? ('' as number | ''),
      isAutomated: schedule?.isAutomated ?? true, isEnabled: schedule?.isEnabled ?? true,
    },
    validate: {
      title: (v) => (v.trim() ? null : 'Nhập tên lịch'),
      startTime: (v) => (/^\d{2}:\d{2}$/.test(v) ? null : 'Giờ không hợp lệ'),
      durationMinutes: (v) => (v >= 1 && v <= 1440 ? null : '1 – 1440 phút'),
      days: (v) => (v.length ? null : 'Chọn ít nhất 1 ngày'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = {
        zoneId, title: v.title.trim(), startTime: `${v.startTime}:00`, durationMinutes: v.durationMinutes,
        waterVolumeLiters: num(v.waterVolumeLiters),
        daysOfWeek: [...v.days].sort().join(','),
        skipIfSoilMoistureAbove: num(v.skipIfSoilMoistureAbove), skipIfRainMm: num(v.skipIfRainMm),
        isAutomated: v.isAutomated, isEnabled: v.isEnabled,
      };
      return schedule ? api.put(`/api/irrigation-schedules/${schedule.id}`, body) : api.post('/api/irrigation-schedules', body);
    },
    onSuccess: () => { notifySuccess('Đã lưu lịch tưới'); void qc.invalidateQueries({ queryKey: ['schedules', zoneId] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={schedule ? 'Sửa lịch tưới' : 'Thêm lịch tưới'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Tên lịch" required placeholder="vd. Tưới sáng" data-autofocus {...form.getInputProps('title')} />
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <TimeInput label="Giờ bắt đầu" required {...form.getInputProps('startTime')} />
            <NumberInput label="Thời gian (phút)" required min={1} max={1440} {...form.getInputProps('durationMinutes')} />
            <NumberInput label="Lượng nước (lít)" min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('waterVolumeLiters')} />
          </SimpleGrid>
          <Input.Wrapper label="Lặp lại vào" error={form.errors.days}>
            <Chip.Group multiple value={form.values.days} onChange={(v) => form.setFieldValue('days', v)}>
              <Group gap={6} mt={6}>{weekdayOptions.map((w) => <Chip key={w.value} value={w.value} size="sm">{w.label}</Chip>)}</Group>
            </Chip.Group>
          </Input.Wrapper>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <NumberInput label="Bỏ qua nếu độ ẩm đất ≥ (%)" min={0} max={100} placeholder="Không áp dụng"
              description="Tưới thông minh theo cảm biến" {...form.getInputProps('skipIfSoilMoistureAbove')} />
            <NumberInput label="Hoãn nếu mưa ≥ (mm)" min={0} max={500} placeholder="Không áp dụng" disabled={!isOpenField}
              description={isOpenField ? 'Mưa 3 giờ qua + dự báo 6 giờ tới' : 'Chỉ áp dụng cho khu vực ngoài trời'} {...form.getInputProps('skipIfRainMm')} />
          </SimpleGrid>
          <Group>
            <Switch label="Tự động chạy theo lịch" {...form.getInputProps('isAutomated', { type: 'checkbox' })} />
            {schedule && <Switch label="Đang bật" {...form.getInputProps('isEnabled', { type: 'checkbox' })} />}
          </Group>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
