import { Button, Group, Modal, NumberInput, Select, Stack, Switch, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Zone, ZoneType } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { getLabels } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

export function ZoneForm({ farmId, zone, opened, onClose }: { farmId: number; zone?: Zone; opened: boolean; onClose: () => void }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      name: zone?.name ?? '', zoneType: (zone?.zoneType ?? 'Greenhouse') as ZoneType, areaM2: zone?.areaM2 ?? ('' as number | ''),
      soilType: zone?.soilType ?? '', isActive: zone?.isActive ?? true,
    },
    validate: {
      name: (v) => (v.trim() ? null : t('zones.enterName')),
      areaM2: (v) => (typeof v === 'number' && v > 0 ? null : t('farms.areaPositive')),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { ...v, name: v.name.trim(), soilType: v.soilType.trim() || null };
      return zone ? api.put<Zone>(`/api/zones/${zone.id}`, body) : api.post<Zone>('/api/zones', { ...body, farmId });
    },
    onSuccess: () => {
      notifySuccess(zone ? t('zones.savedMsg') : t('zones.addedMsg'));
      ['zones', 'farm-summary', 'zone'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={zone ? t('zones.edit') : t('zones.addModal')}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label={t('zones.name')} required placeholder={t('zones.namePlaceholder')} data-autofocus {...form.getInputProps('name')} />
          <Select label={t('zones.type')} data={L.zoneTypeOptions} {...form.getInputProps('zoneType')}
            description={t('zones.typeHint')} />
          <NumberInput label={t('farms.area')} required min={0}
            thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
            {...form.getInputProps('areaM2')} />
          <TextInput label={t('zones.soilType')} placeholder={t('zones.soilPlaceholder')} {...form.getInputProps('soilType')} />
          {zone && <Switch label={t('zones.isActive')} {...form.getInputProps('isActive', { type: 'checkbox' })} />}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
