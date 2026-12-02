import {
  Anchor, Button, CopyButton, Group, Image, Loader, Modal, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconCheck, IconCopy, IconDownload, IconExternalLink } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { api, saveBlob } from '../../api/client';
import type { ActivityType, FarmActivity, HarvestRecord, PlantingSeason, SeasonStatus, TraceLink } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ErrorAlert } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { dateToIso, fmtMoney, getLabels, isoToDate } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions, useCrops, useFarms, useZones } from '../../lib/queries';

const num = (v: number | '') => (v === '' ? null : v);
const invalidateSeason = (qc: ReturnType<typeof useQueryClient>) =>
  ['seasons', 'season', 'season-summary', 'harvests', 'activities', 'overview', 'report'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

/** Tạo / sửa vụ mùa */
export function SeasonForm({ season, opened, onClose, onSaved }: {
  season?: PlantingSeason; opened: boolean; onClose: () => void; onSaved?: (s: PlantingSeason) => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const [farmId, setFarmId] = useState<string | null>(null);
  const farms = useFarms();
  const ownerFarms = (farms.data?.items ?? []).filter((f) => canManage || f.myRole === 'Owner');
  const ownerZones = (useZones(farmId ? Number(farmId) : undefined).data?.items ?? [])
    .filter((z) => ownerFarms.some((f) => f.id === z.farmId));
  const crops = useCrops();
  const form = useForm({
    initialValues: {
      zoneId: season ? String(season.zoneId) : null as string | null, cropId: season ? String(season.cropId) : null as string | null,
      seasonCode: season?.seasonCode ?? '', startDate: isoToDate(season?.startDate) ?? dayjs().format('YYYY-MM-DD'),
      expectedHarvestDate: isoToDate(season?.expectedHarvestDate), status: 'Growing' as SeasonStatus,
      estimatedYieldKg: season?.estimatedYieldKg ?? ('' as number | ''), notes: season?.notes ?? '',
    },
    validate: {
      zoneId: (v) => (season || v ? null : t('devices.selectZone')),
      cropId: (v) => (season || v ? null : t('seasons.selectCrop')),
      startDate: (v) => (v ? null : t('seasons.selectStartDate')),
      expectedHarvestDate: (v, f) => (v && v < f.startDate ? t('seasons.afterStartRule') : null),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const common = {
        startDate: dateToIso(v.startDate), expectedHarvestDate: dateToIso(v.expectedHarvestDate),
        estimatedYieldKg: v.estimatedYieldKg === '' ? 0 : v.estimatedYieldKg, notes: v.notes || null,
      };
      return season
        ? api.put<PlantingSeason>(`/api/planting-seasons/${season.id}`, common)
        : api.post<PlantingSeason>('/api/planting-seasons', {
            ...common, zoneId: Number(v.zoneId), cropId: Number(v.cropId), seasonCode: v.seasonCode.trim() || null, status: v.status,
          });
    },
    onSuccess: (s) => { notifySuccess(season ? t('seasons.savedMsg') : t('seasons.createdMsg', { code: s.seasonCode })); invalidateSeason(qc); onSaved?.(s); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={season ? t('seasons.editTitle', { code: season.seasonCode }) : t('seasons.createTitle')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          {!season && (
            <>
              <SimpleGrid cols={{ base: 1, xs: 2 }}>
                <Select label={t('nav.farms')} placeholder={t('common.all')} clearable searchable value={farmId}
                  onChange={(v) => { setFarmId(v); form.setFieldValue('zoneId', null); }}
                  data={toOptions(ownerFarms, (f) => f.name, (f) => f.id)} />
                <Select label={t('devices.colZone')} required searchable data={toOptions(ownerZones, (z) => z.name, (z) => z.id)} {...form.getInputProps('zoneId')} />
              </SimpleGrid>
              <SimpleGrid cols={{ base: 1, xs: 2 }}>
                <Select label={t('seasons.crop')} required searchable data={toOptions(crops.data, (c) => c.name, (c) => c.id)} {...form.getInputProps('cropId')} />
                <Select label={t('seasons.initialStatus')} data={[
                  { value: 'Planned', label: L.seasonStatusLabel.Planned },
                  { value: 'Growing', label: L.seasonStatusLabel.Growing },
                ]} {...form.getInputProps('status')} />
              </SimpleGrid>
              <TextInput label={t('seasons.code')} placeholder={t('seasons.codePlaceholder')} {...form.getInputProps('seasonCode')} />
            </>
          )}
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <DateInput label={t('seasons.startDate')} required valueFormat="DD/MM/YYYY" {...form.getInputProps('startDate')} />
            <DateInput label={t('seasons.expectedHarvest')} valueFormat="DD/MM/YYYY" clearable placeholder={t('seasons.expectedPlaceholder')} {...form.getInputProps('expectedHarvestDate')} />
          </SimpleGrid>
          <NumberInput label={t('seasons.estimatedYield')} min={0}
            thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
            {...form.getInputProps('estimatedYieldKg')} />
          <Textarea label={t('common.notes')} autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{season ? t('common.save') : t('seasons.create')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Thêm / sửa nhật ký canh tác */
export function ActivityForm({ seasonId, activity, opened, onClose, canEditFinance = true }: {
  seasonId: number; activity?: FarmActivity; opened: boolean; onClose: () => void; canEditFinance?: boolean;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      activityType: (activity?.activityType ?? 'Fertilizing') as ActivityType,
      performedAt: isoToDate(activity?.performedAt) ?? dayjs().format('YYYY-MM-DD'),
      material: activity?.material ?? '', quantity: activity?.quantity ?? ('' as number | ''), unit: activity?.unit ?? '',
      cost: activity?.cost ?? (0 as number | ''), performedBy: activity?.performedBy ?? '', notes: activity?.notes ?? '',
    },
    validate: { performedAt: (v) => (v ? null : t('seasons.selectDate')) },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = {
        plantingSeasonId: seasonId, activityType: v.activityType, performedAt: dateToIso(v.performedAt),
        material: v.material || null, quantity: num(v.quantity), unit: v.unit || null, cost: v.cost === '' ? 0 : v.cost,
        performedBy: v.performedBy || null, notes: v.notes || null,
      };
      return activity ? api.put(`/api/farm-activities/${activity.id}`, body) : api.post('/api/farm-activities', body);
    },
    onSuccess: () => { notifySuccess(t('seasons.activitySaved')); invalidateSeason(qc); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={activity ? t('seasons.editActivity') : t('seasons.logActivityModal')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <Select label={t('seasons.colTask')} data={L.activityOptions} {...form.getInputProps('activityType')} />
            <DateInput label={t('seasons.performedAt')} valueFormat="DD/MM/YYYY" {...form.getInputProps('performedAt')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <TextInput label={t('seasons.colMaterial')} placeholder={t('seasons.materialPlaceholder')} {...form.getInputProps('material')} />
            <NumberInput label={t('seasons.quantity')} min={0} decimalScale={2} {...form.getInputProps('quantity')} />
            <TextInput label={t('seasons.unit')} placeholder={t('seasons.unitPlaceholder')} {...form.getInputProps('unit')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: canEditFinance ? 2 : 1 }}>
            {canEditFinance && (
              <NumberInput label={t('seasons.costVnd')} min={0}
                thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
                {...form.getInputProps('cost')} />
            )}
            <TextInput label={t('seasons.performedBy')} {...form.getInputProps('performedBy')} />
          </SimpleGrid>
          {!canEditFinance && (
            <Text fz="xs" c="dimmed">{t('seasons.workerActivityHint')}</Text>
          )}
          <Textarea label={t('common.internalNotes')} description={t('common.internalNotesDesc')} autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Ghi nhận / sửa lần thu hoạch */
export function HarvestForm({ seasonId, harvest, opened, onClose, canEditFinance = true }: {
  seasonId: number; harvest?: HarvestRecord; opened: boolean; onClose: () => void; canEditFinance?: boolean;
}) {
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const grades = lang === 'en'
    ? ['Grade 1', 'Grade 2', 'Grade 3', 'Export', 'VietGAP', 'Organic']
    : ['Loại 1', 'Loại 2', 'Loại 3', 'Xuất khẩu', 'VietGAP', 'Hữu cơ'];
  const defaultGrade = harvest?.qualityGrade ?? grades[0];
  const gradeOptions = grades.includes(defaultGrade) ? grades : [defaultGrade, ...grades];

  const form = useForm({
    initialValues: {
      harvestDate: isoToDate(harvest?.harvestDate) ?? dayjs().format('YYYY-MM-DD'), quantityKg: harvest?.quantityKg ?? ('' as number | ''),
      qualityGrade: defaultGrade, unitPrice: harvest?.unitPrice ?? ('' as number | ''),
      harvestedBy: harvest?.harvestedBy ?? '', notes: harvest?.notes ?? '',
    },
    validate: {
      quantityKg: (v) => (typeof v === 'number' && v > 0 ? null : t('seasons.enterQty')),
      qualityGrade: (v) => (v.trim() ? null : t('seasons.enterGrade')),
    },
  });
  const v = form.values;
  const save = useMutation({
    mutationFn: (x: typeof form.values) => {
      const body = {
        harvestDate: dateToIso(x.harvestDate), quantityKg: x.quantityKg, qualityGrade: x.qualityGrade.trim(), unitPrice: num(x.unitPrice),
        harvestedBy: x.harvestedBy || null, notes: x.notes || null,
      };
      return harvest ? api.put(`/api/harvest-records/${harvest.id}`, body) : api.post('/api/harvest-records', { ...body, plantingSeasonId: seasonId });
    },
    onSuccess: () => { notifySuccess(t('seasons.harvestSaved')); invalidateSeason(qc); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={harvest ? t('seasons.editHarvest') : t('seasons.recordHarvest')} size="lg">
      <form onSubmit={form.onSubmit((x) => save.mutate(x))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <DateInput label={t('seasons.harvestDate')} valueFormat="DD/MM/YYYY" {...form.getInputProps('harvestDate')} />
            <NumberInput label={t('seasons.quantityKg')} required min={0} decimalScale={2}
              thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
              data-autofocus {...form.getInputProps('quantityKg')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: canEditFinance ? 2 : 1 }}>
            <Select label={t('seasons.colGrade')} data={gradeOptions} searchable
              {...form.getInputProps('qualityGrade')} />
            {canEditFinance && (
              <NumberInput label={t('seasons.unitPrice')} min={0}
                thousandSeparator={lang === 'en' ? ',' : '.'} decimalSeparator={lang === 'en' ? '.' : ','}
                {...form.getInputProps('unitPrice')} />
            )}
          </SimpleGrid>
          {canEditFinance && typeof v.quantityKg === 'number' && typeof v.unitPrice === 'number' && (
            <Text fz="sm" c="dimmed">{t('seasons.colAmount')}: <b>{fmtMoney(v.quantityKg * v.unitPrice)}</b></Text>
          )}
          {!canEditFinance && (
            <Text fz="xs" c="dimmed">{t('seasons.workerHarvestHint')}</Text>
          )}
          <TextInput label={t('seasons.harvestedBy')} {...form.getInputProps('harvestedBy')} />
          <Textarea label={t('common.internalNotes')} autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Mã QR truy xuất nguồn gốc của một lô thu hoạch */
export function QrModal({ harvest, onClose }: { harvest: HarvestRecord | null; onClose: () => void }) {
  const { t } = useI18n();
  const link = useQuery({
    queryKey: ['trace', harvest?.id], enabled: !!harvest,
    queryFn: () => api.get<TraceLink>(`/api/harvest-records/${harvest!.id}/trace`),
  });
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    if (!harvest) return;
    let url: string | null = null;
    setImg(null);
    api.blob(`/api/harvest-records/${harvest.id}/qr`, { size: 10 })
      .then((b) => { url = URL.createObjectURL(b); setImg(url); })
      .catch(() => setImg(null));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [harvest]);

  async function download() {
    try { saveBlob(await api.blob(`/api/harvest-records/${harvest!.id}/qr`, { size: 24 }), `qr-${link.data?.code ?? harvest!.id}.png`); }
    catch (e) { notifyError(e); }
  }

  return (
    <Modal opened={!!harvest} onClose={onClose} title={t('seasons.qrTitle')}>
      {link.isPending ? <Group justify="center" p="xl"><Loader /></Group> : link.isError ? <ErrorAlert error={link.error} /> : (
        <Stack align="center" gap="sm">
          {img ? <Image src={img} w={240} h={240} radius="md" bg="white" p="xs" alt={`QR ${link.data.code}`} /> : <Loader my={100} />}
          <Text ff="monospace" fw={700} fz="lg" lts={2}>{link.data.code.toUpperCase()}</Text>
          <Text fz="xs" c="dimmed" ta="center">{t('seasons.qrDesc')}</Text>
          <Group gap="xs" w="100%" wrap="nowrap">
            <TextInput value={link.data.publicUrl} readOnly style={{ flex: 1 }} onFocus={(e) => e.currentTarget.select()} aria-label={t('seasons.publicUrlLabel')} />
            <CopyButton value={link.data.publicUrl}>
              {({ copied, copy }) => <Button variant="light" onClick={copy} leftSection={copied ? <IconCheck size={15} /> : <IconCopy size={15} />}>{copied ? t('common.copied') : t('common.copy')}</Button>}
            </CopyButton>
          </Group>
          <Group justify="space-between" w="100%" mt="xs">
            <Anchor href={link.data.publicUrl} target="_blank" fz="sm"><Group gap={4}>{t('seasons.viewPublicPage')} <IconExternalLink size={14} /></Group></Anchor>
            <Button leftSection={<IconDownload size={16} />} onClick={download}>{t('seasons.downloadQr')}</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
