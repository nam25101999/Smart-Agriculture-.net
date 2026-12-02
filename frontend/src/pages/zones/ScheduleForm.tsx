import { Button, Chip, Group, Input, Modal, NumberInput, SimpleGrid, Stack, Switch, TextInput } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { IrrigationSchedule } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { getLabels } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

const num = (v: number | '') => (v === '' ? null : v);

export function ScheduleForm({ zoneId, isOpenField, schedule, opened, onClose }: {
  zoneId: number; isOpenField: boolean; schedule?: IrrigationSchedule; opened: boolean; onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      title: schedule?.title ?? '', startTime: schedule?.startTime.slice(0, 5) ?? '06:00',
      durationMinutes: schedule?.durationMinutes ?? 20, waterVolumeLiters: schedule?.waterVolumeLiters ?? ('' as number | ''),
      days: schedule?.daysOfWeek.split(',').map((d) => d.trim()) ?? L.weekdayOptions.map((w) => w.value),
      skipIfSoilMoistureAbove: schedule?.skipIfSoilMoistureAbove ?? ('' as number | ''),
      skipIfRainMm: schedule?.skipIfRainMm ?? ('' as number | ''),
      isAutomated: schedule?.isAutomated ?? true, isEnabled: schedule?.isEnabled ?? true,
    },
    validate: {
      title: (v) => (v.trim() ? null : t('schedules.enterTitle')),
      startTime: (v) => (/^\d{2}:\d{2}$/.test(v) ? null : t('schedules.invalidTime')),
      durationMinutes: (v) => (v >= 1 && v <= 1440 ? null : t('schedules.durationRule')),
      days: (v) => (v.length ? null : t('schedules.selectDay')),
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
    onSuccess: () => { notifySuccess(t('zones.scheduleSavedMsg')); void qc.invalidateQueries({ queryKey: ['schedules', zoneId] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={schedule ? t('zones.editSchedule') : t('zones.addSchedule')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label={t('schedules.title')} required placeholder={t('schedules.titlePlaceholder')} data-autofocus {...form.getInputProps('title')} />
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <TimeInput label={t('schedules.startTime')} required {...form.getInputProps('startTime')} />
            <NumberInput label={t('schedules.duration')} required min={1} max={1440} {...form.getInputProps('durationMinutes')} />
            <NumberInput label={t('schedules.waterVolume')} min={0}
              thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
              {...form.getInputProps('waterVolumeLiters')} />
          </SimpleGrid>
          <Input.Wrapper label={t('schedules.repeatOn')} error={form.errors.days}>
            <Chip.Group multiple value={form.values.days} onChange={(v) => form.setFieldValue('days', v)}>
              <Group gap={6} mt={6}>{L.weekdayOptions.map((w) => <Chip key={w.value} value={w.value} size="sm">{w.label}</Chip>)}</Group>
            </Chip.Group>
          </Input.Wrapper>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <NumberInput label={t('schedules.skipSoil')} min={0} max={100} placeholder={t('schedules.notApplied')}
              description={t('schedules.skipSoilDesc')} {...form.getInputProps('skipIfSoilMoistureAbove')} />
            <NumberInput label={t('schedules.skipRain')} min={0} max={500} placeholder={t('schedules.notApplied')} disabled={!isOpenField}
              description={isOpenField ? t('schedules.skipRainDesc') : t('schedules.openFieldOnly')} {...form.getInputProps('skipIfRainMm')} />
          </SimpleGrid>
          <Group>
            <Switch label={t('schedules.autoRun')} {...form.getInputProps('isAutomated', { type: 'checkbox' })} />
            {schedule && <Switch label={t('common.enabled')} {...form.getInputProps('isEnabled', { type: 'checkbox' })} />}
          </Group>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
