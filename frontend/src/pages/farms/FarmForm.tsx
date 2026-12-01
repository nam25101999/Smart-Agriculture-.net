import { Button, Group, Modal, NumberInput, Select, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCurrentLocation } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Farm } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions, useUsers } from '../../lib/queries';

export function FarmForm({ farm, opened, onClose, onSaved }: { farm?: Farm; opened: boolean; onClose: () => void; onSaved?: (f: Farm) => void }) {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const users = useUsers(isAdmin && opened);
  const form = useForm({
    initialValues: {
      name: farm?.name ?? '', location: farm?.location ?? '', areaM2: farm?.areaM2 ?? ('' as number | ''),
      latitude: farm?.latitude ?? ('' as number | ''), longitude: farm?.longitude ?? ('' as number | ''),
      userId: farm?.userId ? String(farm.userId) : null as string | null,
    },
    validate: {
      name: (v) => (v.trim() ? null : 'Nhập tên nông trại'),
      location: (v) => (v.trim() ? null : 'Nhập địa chỉ'),
      areaM2: (v) => (typeof v === 'number' && v > 0 ? null : 'Diện tích phải lớn hơn 0'),
      latitude: (v, f) => ((v === '') !== (f.longitude === '') ? 'Nhập đủ cả vĩ độ và kinh độ' : null),
    },
  });

  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = {
        name: v.name.trim(), location: v.location.trim(), areaM2: v.areaM2,
        latitude: v.latitude === '' ? null : v.latitude, longitude: v.longitude === '' ? null : v.longitude,
        userId: v.userId ? Number(v.userId) : farm?.userId ?? null,
      };
      return farm ? api.put<Farm>(`/api/farms/${farm.id}`, body) : api.post<Farm>('/api/farms', body);
    },
    onSuccess: (f) => {
      notifySuccess(farm ? 'Đã lưu thay đổi' : `Đã tạo nông trại “${f.name}”`);
      void qc.invalidateQueries({ queryKey: ['farms'] });
      void qc.invalidateQueries({ queryKey: ['farm', f.id] });
      void qc.invalidateQueries({ queryKey: ['weather', f.id] });
      onSaved?.(f);
      onClose();
    },
    onError: (e) => notifyError(e),
  });

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => form.setValues({ latitude: Number(p.coords.latitude.toFixed(6)), longitude: Number(p.coords.longitude.toFixed(6)) }),
      () => notifyError(new Error('Không lấy được vị trí. Hãy cho phép trình duyệt truy cập vị trí.')),
    );

  return (
    <Modal opened={opened} onClose={onClose} title={farm ? 'Sửa nông trại' : 'Thêm nông trại'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Tên nông trại" required data-autofocus {...form.getInputProps('name')} />
          <TextInput label="Địa chỉ" required placeholder="Xã, huyện, tỉnh" {...form.getInputProps('location')} />
          <NumberInput label="Diện tích (m²)" required min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('areaM2')} />
          {isAdmin && (
            <Select label="Chủ sở hữu" placeholder="Chọn người dùng" searchable clearable
              data={toOptions(users.data?.items, (u) => `${u.fullName} (${u.email})`, (u) => u.id)} {...form.getInputProps('userId')} />
          )}
          <div>
            <Group justify="space-between" mb={4}>
              <Text fz="sm" fw={500}>Tọa độ (để xem dự báo thời tiết)</Text>
              <Button variant="subtle" size="compact-xs" leftSection={<IconCurrentLocation size={14} />} onClick={locate}>Dùng vị trí hiện tại</Button>
            </Group>
            <SimpleGrid cols={2}>
              <NumberInput placeholder="Vĩ độ, vd. 11.9404" min={-90} max={90} decimalScale={6} {...form.getInputProps('latitude')} />
              <NumberInput placeholder="Kinh độ, vd. 108.4583" min={-180} max={180} decimalScale={6} {...form.getInputProps('longitude')} />
            </SimpleGrid>
            <Text fz="xs" c="dimmed" mt={4}>Mở Google Maps, nhấn giữ vào vị trí nông trại để lấy tọa độ.</Text>
          </div>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>{farm ? 'Lưu' : 'Tạo nông trại'}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
