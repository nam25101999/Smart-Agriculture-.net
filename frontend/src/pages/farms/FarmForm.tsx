import { Button, Group, Modal, NumberInput, Select, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCurrentLocation } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Farm } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions, useUsers } from '../../lib/queries';

export function FarmForm({ farm, opened, onClose, onSaved }: { farm?: Farm; opened: boolean; onClose: () => void; onSaved?: (f: Farm) => void }) {
  const { lang, t } = useI18n();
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
      name: (v) => (v.trim() ? null : t('farms.enterName')),
      location: (v) => (v.trim() ? null : t('farms.enterLocation')),
      areaM2: (v) => (typeof v === 'number' && v > 0 ? null : t('farms.areaPositive')),
      latitude: (v, f) => ((v === '') !== (f.longitude === '') ? t('farms.bothCoords') : null),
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
      notifySuccess(farm ? t('common.saved') : t('farms.createdMsg', { name: f.name }));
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
      () => notifyError(new Error(t('farms.geoError'))),
    );

  return (
    <Modal opened={opened} onClose={onClose} title={farm ? t('farms.editTitle') : t('farms.add')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label={t('farms.name')} required data-autofocus {...form.getInputProps('name')} />
          <TextInput label={t('farms.location')} required placeholder={t('farms.locationPlaceholder')} {...form.getInputProps('location')} />
          <NumberInput label={t('farms.area')} required min={0}
            thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
            {...form.getInputProps('areaM2')} />
          {isAdmin && (
            <Select label={t('farms.owner')} placeholder={t('farms.selectUser')} searchable clearable
              data={toOptions(users.data?.items, (u) => `${u.fullName} (${u.email})`, (u) => u.id)} {...form.getInputProps('userId')} />
          )}
          <div>
            <Group justify="space-between" mb={4}>
              <Text fz="sm" fw={500}>{t('farms.coordsLabel')}</Text>
              <Button variant="subtle" size="compact-xs" leftSection={<IconCurrentLocation size={14} />} onClick={locate}>{t('farms.useCurrentLocation')}</Button>
            </Group>
            <SimpleGrid cols={2}>
              <NumberInput placeholder={t('farms.latPlaceholder')} min={-90} max={90} decimalScale={6} {...form.getInputProps('latitude')} />
              <NumberInput placeholder={t('farms.lonPlaceholder')} min={-180} max={180} decimalScale={6} {...form.getInputProps('longitude')} />
            </SimpleGrid>
            <Text fz="xs" c="dimmed" mt={4}>{t('farms.coordsHelp')}</Text>
          </div>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{farm ? t('common.save') : t('farms.add')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
