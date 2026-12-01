import { ActionIcon, Badge, Button, Card, Group, Modal, Select, Table, Text, Tooltip } from '@mantine/core';
import { IconDownload, IconPhoto, IconQrcode } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, saveBlob } from '../api/client';
import type { HarvestRecord, Paged } from '../api/types';
import { FileGallery } from '../components/FileGallery';
import { EmptyState, PageHeader, Pager, QueryView } from '../components/ui';
import { fmtDate, fmtMoney, fmtNumber } from '../lib/format';
import { notifyError } from '../lib/notify';
import { toOptions, useFarms, useSeasons } from '../lib/queries';
import { QrModal } from './seasons/SeasonForms';

export default function HarvestsPage() {
  const [farmId, setFarmId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [qr, setQr] = useState<HarvestRecord | null>(null);
  const [photos, setPhotos] = useState<HarvestRecord | null>(null);
  const farms = useFarms();
  const seasons = useSeasons();
  const q = useQuery({
    queryKey: ['harvests', farmId, page],
    queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { farmId: farmId ?? undefined, page, pageSize: 20 }),
  });
  const season = (id: number) => seasons.data?.items.find((s) => s.id === id);

  async function exportCsv() {
    try { saveBlob(await api.blob('/api/harvest-records/export', { farmId: farmId ?? undefined }), 'thu-hoach.csv'); }
    catch (e) { notifyError(e); }
  }

  return (
    <>
      <PageHeader title="Thu hoạch & truy xuất nguồn gốc" description="Mỗi lô thu hoạch có mã QR riêng để in lên bao bì sản phẩm"
        actions={<Button variant="default" leftSection={<IconDownload size={16} />} onClick={exportCsv}>Xuất CSV</Button>} />
      <Select placeholder="Tất cả nông trại" clearable value={farmId} onChange={(v) => { setFarmId(v); setPage(1); }}
        data={toOptions(farms.data?.items, (f) => f.name, (f) => f.id)} w={240} mb="md" />
      <Card p={0}>
        <QueryView query={q}>
          {(data) => data.items.length === 0 ? (
            <EmptyState title="Chưa có lần thu hoạch nào" description="Ghi nhận thu hoạch trong trang chi tiết của vụ mùa." />
          ) : (
            <>
              <Table.ScrollContainer minWidth={760}>
                <Table>
                  <Table.Thead><Table.Tr><Table.Th pl="lg">Ngày</Table.Th><Table.Th>Vụ mùa</Table.Th><Table.Th ta="right">Khối lượng</Table.Th><Table.Th>Phân loại</Table.Th><Table.Th ta="right">Thành tiền</Table.Th><Table.Th>Mã truy xuất</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.items.map((h) => (
                      <Table.Tr key={h.id}>
                        <Table.Td pl="lg">{fmtDate(h.harvestDate)}</Table.Td>
                        <Table.Td><Text component={Link} to={`/seasons/${h.plantingSeasonId}`} c="leaf" fw={500}>{season(h.plantingSeasonId)?.seasonCode ?? `#${h.plantingSeasonId}`}</Text></Table.Td>
                        <Table.Td ta="right" className="tabular">{fmtNumber(h.quantityKg, 2)} kg</Table.Td>
                        <Table.Td><Badge variant="default">{h.qualityGrade}</Badge></Table.Td>
                        <Table.Td ta="right" className="tabular">{fmtMoney(h.quantityKg * (h.unitPrice ?? 0))}</Table.Td>
                        <Table.Td>{h.traceCode ? <Text ff="monospace" fz="sm">{h.traceCode.toUpperCase()}</Text> : <Text c="dimmed" fz="sm">Tạo khi mở QR</Text>}</Table.Td>
                        <Table.Td pr="lg">
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Tooltip label="Ảnh lô hàng"><ActionIcon variant="subtle" onClick={() => setPhotos(h)} aria-label="Ảnh"><IconPhoto size={17} /></ActionIcon></Tooltip>
                            <Button size="xs" variant="light" leftSection={<IconQrcode size={14} />} onClick={() => setQr(h)}>Mã QR</Button>
                          </Group>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              <Group justify="center" pb="md"><Pager page={page} total={data.totalPages} onChange={setPage} /></Group>
            </>
          )}
        </QueryView>
      </Card>
      <QrModal harvest={qr} onClose={() => setQr(null)} />
      <Modal opened={!!photos} onClose={() => setPhotos(null)} title={`Ảnh lô thu hoạch ${photos ? fmtDate(photos.harvestDate) : ''}`} size="xl">
        <Text fz="sm" c="dimmed" mb="md">Ảnh ở đây hiển thị trên trang truy xuất nguồn gốc mà người mua xem khi quét QR.</Text>
        {photos && <FileGallery ownerType="HarvestRecord" ownerId={photos.id} bare />}
      </Modal>
    </>
  );
}
