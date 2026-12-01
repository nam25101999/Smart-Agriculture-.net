import { Button, Group, Modal, NumberInput, Select, Stack, Switch, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Zone, ZoneType } from '../../api/types';
import { zoneTypeOptions } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

export function ZoneForm({ farmId, zone, opened, onClose }: { farmId: number; zone?: Zone; opened: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      name: zone?.name ?? '', zoneType: (zone?.zoneType ?? 'Greenhouse') as ZoneType, areaM2: zone?.areaM2 ?? ('' as number | ''),
      soilType: zone?.soilType ?? '', isActive: zone?.isActive ?? true,
    },
    validate: {
      name: (v) => (v.trim() ? null : 'Nhập tên khu vực'),
      areaM2: (v) => (typeof v === 'number' && v > 0 ? null : 'Diện tích phải lớn hơn 0'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { ...v, name: v.name.trim(), soilType: v.soilType.trim() || null };
      return zone ? api.put<Zone>(`/api/zones/${zone.id}`, body) : api.post<Zone>('/api/zones', { ...body, farmId });
    },
    onSuccess: () => {
      notifySuccess(zone ? 'Đã lưu khu vực' : 'Đã thêm khu vực');
      ['zones', 'farm-summary', 'zone'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={zone ? 'Sửa khu vực' : 'Thêm khu vực canh tác'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Tên khu vực" required placeholder="vd. Nhà kính A1" data-autofocus {...form.getInputProps('name')} />
          <Select label="Loại khu vực" data={zoneTypeOptions} {...form.getInputProps('zoneType')}
            description="Chỉ khu vực ngoài trời mới tự hoãn tưới khi trời mưa" />
          <NumberInput label="Diện tích (m²)" required min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('areaM2')} />
          <TextInput label="Loại đất" placeholder="vd. Đất thịt pha cát" {...form.getInputProps('soilType')} />
          {zone && <Switch label="Đang hoạt động" {...form.getInputProps('isActive', { type: 'checkbox' })} />}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
