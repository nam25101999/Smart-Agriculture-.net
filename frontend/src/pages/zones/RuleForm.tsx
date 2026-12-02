import { Button, Group, Modal, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Switch, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Actuator, AutomationRule, ComparisonOperator, SensorMetric } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { getLabels } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';

export function RuleForm({ zoneId, actuators, rule, opened, onClose }: {
  zoneId: number; actuators: Actuator[]; rule?: AutomationRule; opened: boolean; onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      name: rule?.name ?? '', metric: (rule?.metric ?? 'Temperature') as SensorMetric, operator: (rule?.operator ?? 'GreaterThan') as ComparisonOperator,
      threshold: rule?.threshold ?? 30, actuatorId: rule ? String(rule.actuatorId) : actuators[0] ? String(actuators[0].id) : null as string | null,
      turnOn: rule ? (rule.turnOn ? 'on' : 'off') : 'on', durationMinutes: rule?.durationMinutes ?? ('' as number | ''),
      cooldownMinutes: rule?.cooldownMinutes ?? 30, isEnabled: rule?.isEnabled ?? true,
    },
    validate: {
      name: (v) => (v.trim() ? null : t('rules.enterName')),
      actuatorId: (v) => (v ? null : t('rules.selectDevice')),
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
    onSuccess: () => { notifySuccess(t('zones.ruleSavedMsg')); void qc.invalidateQueries({ queryKey: ['rules', zoneId] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={rule ? t('zones.editRule') : t('zones.addRule')} size="lg">
      <form onSubmit={form.onSubmit((x) => save.mutate(x))}>
        <Stack>
          <TextInput label={t('rules.name')} required placeholder={t('rules.namePlaceholder')} data-autofocus {...form.getInputProps('name')} />
          <Text fw={600} fz="sm">{t('rules.if')}</Text>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <Select label={t('rules.metric')} data={L.metricOptions} {...form.getInputProps('metric')} />
            <Select label={t('rules.operator')} data={L.operatorOptions} {...form.getInputProps('operator')} />
            <NumberInput label={t('rules.threshold')} decimalScale={2} {...form.getInputProps('threshold')} />
          </SimpleGrid>
          <Text fw={600} fz="sm">{t('rules.then')}</Text>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <Select label={t('rules.device')} data={actuators.map((a) => ({ value: String(a.id), label: a.name }))}
              nothingFoundMessage={t('rules.noActuators')} {...form.getInputProps('actuatorId')} />
            <div>
              <Text fz="sm" fw={500} mb={4}>{t('rules.action')}</Text>
              <SegmentedControl fullWidth data={[{ value: 'on', label: t('common.on') }, { value: 'off', label: t('common.off') }]} {...form.getInputProps('turnOn')} />
            </div>
            <NumberInput label={t('rules.autoOffAfter')} min={1} max={1440} placeholder={t('rules.noAutoOff')} disabled={v.turnOn !== 'on'} {...form.getInputProps('durationMinutes')} />
            <NumberInput label={t('rules.cooldown')} min={0} max={1440} {...form.getInputProps('cooldownMinutes')} />
          </SimpleGrid>
          <Text fz="sm" c="dimmed" p="sm" bg="var(--mantine-color-default-hover)" style={{ borderRadius: 8 }}>
            {t('rules.previewPrefix')} <b>{L.metricLabel[v.metric]?.label.toLowerCase()}</b> {L.operatorLabel[v.operator]} <b>{v.threshold}{L.metricLabel[v.metric]?.unit}</b> {t('rules.previewThen')}{' '}
            <b>{v.turnOn === 'on' ? t('common.on').toLowerCase() : t('common.off').toLowerCase()} {actuatorName}</b>
            {v.turnOn === 'on' && v.durationMinutes !== '' ? ` ${t('rules.previewFor', { m: v.durationMinutes })}` : ''}.
          </Text>
          <Switch label={t('common.enabled')} {...form.getInputProps('isEnabled', { type: 'checkbox' })} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
