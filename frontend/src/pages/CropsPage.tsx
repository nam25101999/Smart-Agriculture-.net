import { ActionIcon, Badge, Button, Card, Group, Modal, NumberInput, SimpleGrid, Stack, Table, Text, TextInput, Textarea, Tooltip } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconEdit, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import type { Crop } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { confirmDelete, EmptyState, PageHeader, QueryView } from '../components/ui';
import { useI18n } from '../i18n/I18nContext';
import { fmtNumber } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { useCrops } from '../lib/queries';

const range = (min?: number | null, max?: number | null, unit = '') =>
  min == null || max == null ? '–' : `${fmtNumber(min, 1)}–${fmtNumber(max, 1)}${unit}`;

export default function CropsPage() {
  const { canManage } = useAuth();
  const { t } = useI18n();
  const qc = useQueryClient();
  const crops = useCrops();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Crop | null | undefined>(undefined);
  const remove = useMutation({
    mutationFn: (c: Crop) => api.del(`/api/crops/${c.id}`),
    onSuccess: () => notifySuccess(t('common.deleted')), onError: (e) => notifyError(e, t('common.actionFailed')),
    onSettled: () => qc.invalidateQueries({ queryKey: ['crops'] }),
  });

  return (
    <>
      <PageHeader title={t('crops.title')} description={t('crops.desc')}
        actions={canManage && <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing(null)}>{t('crops.add')}</Button>} />
      <TextInput placeholder={t('crops.searchPlaceholder')} leftSection={<IconSearch size={16} />} mb="md" maw={360} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
      <Card p={0}>
        <QueryView query={crops}>
          {(data) => {
            const list = data.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
            return list.length === 0 ? <EmptyState title={t('crops.empty')} /> : (
              <Table.ScrollContainer minWidth={820}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">{t('crops.colCrop')}</Table.Th><Table.Th>{t('crops.colTemp')}</Table.Th><Table.Th>{t('crops.colAirHum')}</Table.Th><Table.Th>{t('crops.colSoilMoist')}</Table.Th><Table.Th>{t('crops.colPh')}</Table.Th><Table.Th>{t('crops.colGrowth')}</Table.Th>{canManage && <Table.Th />}</Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {list.map((c) => (
                      <Table.Tr key={c.id}>
                        <Table.Td pl="lg"><Text fw={600}>{c.name}</Text>{c.category && <Badge size="xs" variant="default">{c.category}</Badge>}</Table.Td>
                        <Table.Td className="tabular">{range(c.optimalTempMin, c.optimalTempMax, '°C')}</Table.Td>
                        <Table.Td className="tabular">{range(c.optimalHumidityMin, c.optimalHumidityMax, '%')}</Table.Td>
                        <Table.Td className="tabular">{range(c.optimalSoilMoistureMin, c.optimalSoilMoistureMax, '%')}</Table.Td>
                        <Table.Td className="tabular">{range(c.optimalPhMin, c.optimalPhMax)}</Table.Td>
                        <Table.Td>{c.growthDurationDays ? `${c.growthDurationDays} ${t('common.days')}` : '–'}</Table.Td>
                        {canManage && (
                          <Table.Td pr="lg">
                            <Group gap={4} justify="flex-end" wrap="nowrap">
                              <Tooltip label={t('common.edit')}><ActionIcon variant="subtle" onClick={() => setEditing(c)} aria-label={t('common.edit')}><IconEdit size={17} /></ActionIcon></Tooltip>
                              <Tooltip label={t('common.delete')}><ActionIcon variant="subtle" color="red" aria-label={t('common.delete')} onClick={() => confirmDelete(c.name, () => remove.mutate(c))}><IconTrash size={17} /></ActionIcon></Tooltip>
                            </Group>
                          </Table.Td>
                        )}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            );
          }}
        </QueryView>
      </Card>
      {editing !== undefined && <CropForm crop={editing ?? undefined} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function CropForm({ crop, onClose }: { crop?: Crop; onClose: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const n = (v?: number | null) => (v ?? '') as number | '';
  const form = useForm({
    initialValues: {
      name: crop?.name ?? '', category: crop?.category ?? '', description: crop?.description ?? '',
      optimalTempMin: n(crop?.optimalTempMin ?? 18), optimalTempMax: n(crop?.optimalTempMax ?? 28),
      optimalHumidityMin: n(crop?.optimalHumidityMin ?? 60), optimalHumidityMax: n(crop?.optimalHumidityMax ?? 80),
      optimalSoilMoistureMin: n(crop?.optimalSoilMoistureMin), optimalSoilMoistureMax: n(crop?.optimalSoilMoistureMax),
      optimalPhMin: n(crop?.optimalPhMin), optimalPhMax: n(crop?.optimalPhMax), growthDurationDays: n(crop?.growthDurationDays),
    },
    validate: {
      name: (v) => (v.trim() ? null : t('crops.enterName')),
      optimalTempMax: (v, f) => (v === '' || f.optimalTempMin === '' ? t('common.required') : v < f.optimalTempMin ? t('common.minValidation') : null),
      optimalHumidityMax: (v, f) => (v === '' || f.optimalHumidityMin === '' ? t('common.required') : v < f.optimalHumidityMin ? t('common.minValidation') : null),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const nn = (x: number | '') => (x === '' ? null : x);
      const body = {
        name: v.name.trim(), category: v.category || null, description: v.description || null,
        optimalTempMin: v.optimalTempMin, optimalTempMax: v.optimalTempMax, optimalHumidityMin: v.optimalHumidityMin, optimalHumidityMax: v.optimalHumidityMax,
        optimalSoilMoistureMin: nn(v.optimalSoilMoistureMin), optimalSoilMoistureMax: nn(v.optimalSoilMoistureMax),
        optimalPhMin: nn(v.optimalPhMin), optimalPhMax: nn(v.optimalPhMax), growthDurationDays: nn(v.growthDurationDays),
      };
      return crop ? api.put(`/api/crops/${crop.id}`, body) : api.post('/api/crops', body);
    },
    onSuccess: () => { notifySuccess(t('crops.savedMsg')); void qc.invalidateQueries({ queryKey: ['crops'] }); onClose(); },
    onError: (e) => notifyError(e),
  });
  const pair = (label: string, a: string, b: string, step = 1) => (
    <div>
      <Text fz="sm" fw={500} mb={4}>{label}</Text>
      <SimpleGrid cols={2}>
        <NumberInput placeholder={t('common.min')} decimalScale={2} step={step} {...form.getInputProps(a)} />
        <NumberInput placeholder={t('common.max')} decimalScale={2} step={step} {...form.getInputProps(b)} />
      </SimpleGrid>
    </div>
  );
  return (
    <Modal opened onClose={onClose} title={crop ? t('crops.editTitle', { name: crop.name }) : t('crops.add')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <TextInput label={t('crops.name')} required data-autofocus {...form.getInputProps('name')} />
            <TextInput label={t('crops.category')} placeholder={t('crops.categoryPlaceholder')} {...form.getInputProps('category')} />
          </SimpleGrid>
          {pair(t('crops.optTemp'), 'optimalTempMin', 'optimalTempMax')}
          {pair(t('crops.optAirHum'), 'optimalHumidityMin', 'optimalHumidityMax')}
          {pair(t('crops.optSoilMoist'), 'optimalSoilMoistureMin', 'optimalSoilMoistureMax')}
          {pair(t('crops.optPh'), 'optimalPhMin', 'optimalPhMax', 0.1)}
          <NumberInput label={t('crops.growthDays')} min={1} description={t('crops.growthDesc')} {...form.getInputProps('growthDurationDays')} />
          <Textarea label={t('crops.description')} autosize minRows={2} {...form.getInputProps('description')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
