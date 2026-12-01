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
import { ErrorAlert } from '../../components/ui';
import { activityOptions, dateToIso, isoToDate } from '../../lib/format';
import { notifyError, notifySuccess } from '../../lib/notify';
import { toOptions, useCrops, useFarms, useZones } from '../../lib/queries';

const num = (v: number | '') => (v === '' ? null : v);
const invalidateSeason = (qc: ReturnType<typeof useQueryClient>) =>
  ['seasons', 'season', 'season-summary', 'harvests', 'activities', 'overview', 'report'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

/** Tạo / sửa vụ mùa */
export function SeasonForm({ season, opened, onClose, onSaved }: {
  season?: PlantingSeason; opened: boolean; onClose: () => void; onSaved?: (s: PlantingSeason) => void;
}) {
  const qc = useQueryClient();
  const [farmId, setFarmId] = useState<string | null>(null);
  const farms = useFarms();
  const zones = useZones(farmId ? Number(farmId) : undefined);
  const crops = useCrops();
  const form = useForm({
    initialValues: {
      zoneId: season ? String(season.zoneId) : null as string | null, cropId: season ? String(season.cropId) : null as string | null,
      seasonCode: season?.seasonCode ?? '', startDate: isoToDate(season?.startDate) ?? dayjs().format('YYYY-MM-DD'),
      expectedHarvestDate: isoToDate(season?.expectedHarvestDate), status: 'Growing' as SeasonStatus,
      estimatedYieldKg: season?.estimatedYieldKg ?? ('' as number | ''), notes: season?.notes ?? '',
    },
    validate: {
      zoneId: (v) => (season || v ? null : 'Chọn khu vực'),
      cropId: (v) => (season || v ? null : 'Chọn cây trồng'),
      startDate: (v) => (v ? null : 'Chọn ngày bắt đầu'),
      expectedHarvestDate: (v, f) => (v && v < f.startDate ? 'Phải sau ngày bắt đầu' : null),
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
    onSuccess: (s) => { notifySuccess(season ? 'Đã lưu vụ mùa' : `Đã tạo vụ ${s.seasonCode}`); invalidateSeason(qc); onSaved?.(s); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={season ? `Sửa vụ ${season.seasonCode}` : 'Tạo vụ mùa mới'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          {!season && (
            <>
              <SimpleGrid cols={{ base: 1, xs: 2 }}>
                <Select label="Nông trại" placeholder="Tất cả" clearable searchable value={farmId}
                  onChange={(v) => { setFarmId(v); form.setFieldValue('zoneId', null); }}
                  data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} />
                <Select label="Khu vực" required searchable data={toOptions(zones.data?.items, (z) => z.name, (z) => z.id)} {...form.getInputProps('zoneId')} />
              </SimpleGrid>
              <SimpleGrid cols={{ base: 1, xs: 2 }}>
                <Select label="Cây trồng" required searchable data={toOptions(crops.data, (c) => c.name, (c) => c.id)} {...form.getInputProps('cropId')} />
                <Select label="Trạng thái ban đầu" data={[{ value: 'Planned', label: 'Kế hoạch' }, { value: 'Growing', label: 'Đang sinh trưởng' }]} {...form.getInputProps('status')} />
              </SimpleGrid>
              <TextInput label="Mã vụ" placeholder="Để trống để tự sinh" {...form.getInputProps('seasonCode')} />
            </>
          )}
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <DateInput label="Ngày bắt đầu" required valueFormat="DD/MM/YYYY" {...form.getInputProps('startDate')} />
            <DateInput label="Dự kiến thu hoạch" valueFormat="DD/MM/YYYY" clearable placeholder="Tự tính theo cây trồng" {...form.getInputProps('expectedHarvestDate')} />
          </SimpleGrid>
          <NumberInput label="Sản lượng dự kiến (kg)" min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('estimatedYieldKg')} />
          <Textarea label="Ghi chú" autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>{season ? 'Lưu' : 'Tạo vụ mùa'}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Thêm / sửa nhật ký canh tác */
export function ActivityForm({ seasonId, activity, opened, onClose }: { seasonId: number; activity?: FarmActivity; opened: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      activityType: (activity?.activityType ?? 'Fertilizing') as ActivityType,
      performedAt: isoToDate(activity?.performedAt) ?? dayjs().format('YYYY-MM-DD'),
      material: activity?.material ?? '', quantity: activity?.quantity ?? ('' as number | ''), unit: activity?.unit ?? '',
      cost: activity?.cost ?? (0 as number | ''), performedBy: activity?.performedBy ?? '', notes: activity?.notes ?? '',
    },
    validate: { performedAt: (v) => (v ? null : 'Chọn ngày') },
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
    onSuccess: () => { notifySuccess('Đã lưu nhật ký canh tác'); invalidateSeason(qc); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={activity ? 'Sửa công việc' : 'Ghi nhật ký canh tác'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <Select label="Công việc" data={activityOptions} {...form.getInputProps('activityType')} />
            <DateInput label="Ngày thực hiện" valueFormat="DD/MM/YYYY" {...form.getInputProps('performedAt')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <TextInput label="Vật tư" placeholder="vd. Phân NPK 16-16-8" {...form.getInputProps('material')} />
            <NumberInput label="Số lượng" min={0} decimalScale={2} {...form.getInputProps('quantity')} />
            <TextInput label="Đơn vị" placeholder="kg, lít, chai…" {...form.getInputProps('unit')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <NumberInput label="Chi phí (₫)" min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('cost')} />
            <TextInput label="Người thực hiện" {...form.getInputProps('performedBy')} />
          </SimpleGrid>
          <Textarea label="Ghi chú nội bộ" description="Không hiển thị trên trang truy xuất công khai" autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Ghi nhận / sửa lần thu hoạch */
export function HarvestForm({ seasonId, harvest, opened, onClose }: { seasonId: number; harvest?: HarvestRecord; opened: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const form = useForm({
    initialValues: {
      harvestDate: isoToDate(harvest?.harvestDate) ?? dayjs().format('YYYY-MM-DD'), quantityKg: harvest?.quantityKg ?? ('' as number | ''),
      qualityGrade: harvest?.qualityGrade ?? 'Loại 1', unitPrice: harvest?.unitPrice ?? ('' as number | ''),
      harvestedBy: harvest?.harvestedBy ?? '', notes: harvest?.notes ?? '',
    },
    validate: {
      quantityKg: (v) => (typeof v === 'number' && v > 0 ? null : 'Nhập khối lượng'),
      qualityGrade: (v) => (v.trim() ? null : 'Nhập phân loại'),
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
    onSuccess: () => { notifySuccess('Đã lưu lần thu hoạch'); invalidateSeason(qc); onClose(); },
    onError: (e) => notifyError(e),
  });
  return (
    <Modal opened={opened} onClose={onClose} title={harvest ? 'Sửa lần thu hoạch' : 'Ghi nhận thu hoạch'} size="lg">
      <form onSubmit={form.onSubmit((x) => save.mutate(x))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <DateInput label="Ngày thu hoạch" valueFormat="DD/MM/YYYY" {...form.getInputProps('harvestDate')} />
            <NumberInput label="Khối lượng (kg)" required min={0} decimalScale={2} thousandSeparator="." decimalSeparator="," data-autofocus {...form.getInputProps('quantityKg')} />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <Select label="Phân loại" data={['Loại 1', 'Loại 2', 'Loại 3', 'Xuất khẩu', 'VietGAP', 'Hữu cơ']} searchable
              {...form.getInputProps('qualityGrade')} />
            <NumberInput label="Đơn giá (₫/kg)" min={0} thousandSeparator="." decimalSeparator="," {...form.getInputProps('unitPrice')} />
          </SimpleGrid>
          {typeof v.quantityKg === 'number' && typeof v.unitPrice === 'number' && (
            <Text fz="sm" c="dimmed">Thành tiền: <b>{(v.quantityKg * v.unitPrice).toLocaleString('vi-VN')} ₫</b></Text>
          )}
          <TextInput label="Người thu hoạch" {...form.getInputProps('harvestedBy')} />
          <Textarea label="Ghi chú nội bộ" autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={save.isPending}>Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Mã QR truy xuất nguồn gốc của một lô thu hoạch */
export function QrModal({ harvest, onClose }: { harvest: HarvestRecord | null; onClose: () => void }) {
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
    <Modal opened={!!harvest} onClose={onClose} title="Mã QR truy xuất nguồn gốc">
      {link.isPending ? <Group justify="center" p="xl"><Loader /></Group> : link.isError ? <ErrorAlert error={link.error} /> : (
        <Stack align="center" gap="sm">
          {img ? <Image src={img} w={240} h={240} radius="md" bg="white" p="xs" alt={`Mã QR ${link.data.code}`} /> : <Loader my={100} />}
          <Text ff="monospace" fw={700} fz="lg" lts={2}>{link.data.code.toUpperCase()}</Text>
          <Text fz="xs" c="dimmed" ta="center">In mã này dán lên bao bì. Người mua quét để xem nguồn gốc, nhật ký canh tác và hình ảnh – không hiển thị giá hay chi phí.</Text>
          <Group gap="xs" w="100%" wrap="nowrap">
            <TextInput value={link.data.publicUrl} readOnly style={{ flex: 1 }} onFocus={(e) => e.currentTarget.select()} aria-label="Đường dẫn công khai" />
            <CopyButton value={link.data.publicUrl}>
              {({ copied, copy }) => <Button variant="light" onClick={copy} leftSection={copied ? <IconCheck size={15} /> : <IconCopy size={15} />}>{copied ? 'Đã chép' : 'Chép'}</Button>}
            </CopyButton>
          </Group>
          <Group justify="space-between" w="100%" mt="xs">
            <Anchor href={link.data.publicUrl} target="_blank" fz="sm"><Group gap={4}>Xem trang công khai <IconExternalLink size={14} /></Group></Anchor>
            <Button leftSection={<IconDownload size={16} />} onClick={download}>Tải ảnh QR</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
