import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, saveBlob } from '../api/client';
import type { HarvestRecord, Paged, PlantingSeason, TraceLink } from '../api/types';
import { FileGallery } from '../components/FileGallery';
import { useToast } from '../components/Toast';
import { Card, Empty, ErrorBox, Loading, Modal, PageHeader } from '../components/ui';
import { fmtDate, fmtMoney, fmtNumber } from '../utils/format';
import { Pager } from './AlertsPage';

export default function HarvestsPage() {
  const [page, setPage] = useState(1);
  const [qrFor, setQrFor] = useState<HarvestRecord | null>(null);
  const [photosFor, setPhotosFor] = useState<HarvestRecord | null>(null);
  const q = useQuery({ queryKey: ['harvests', page], queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { page, pageSize: 20 }) });
  const seasons = useQuery({ queryKey: ['seasons-all'], queryFn: () => api.get<Paged<PlantingSeason>>('/api/planting-seasons', { pageSize: 500 }) });
  const seasonCode = (id: number) => seasons.data?.items.find((s) => s.id === id)?.seasonCode ?? `#${id}`;

  return (
    <>
      <PageHeader title="Thu hoạch & truy xuất nguồn gốc" subtitle="In mã QR dán lên sản phẩm: người mua quét để xem quá trình canh tác." />
      <Card>
        {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.items.length === 0 ? <Empty>Chưa có lần thu hoạch nào</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Ngày</th><th>Vụ mùa</th><th className="num">Khối lượng</th><th>Phân loại</th><th className="num">Đơn giá</th><th className="num">Thành tiền</th><th /></tr></thead>
              <tbody>
                {q.data.items.map((h) => (
                  <tr key={h.id}>
                    <td>{fmtDate(h.harvestDate)}</td>
                    <td>{seasonCode(h.plantingSeasonId)}</td>
                    <td className="num">{fmtNumber(h.quantityKg, 2)} kg</td>
                    <td>{h.qualityGrade}</td>
                    <td className="num">{fmtMoney(h.unitPrice)}</td>
                    <td className="num">{fmtMoney(h.quantityKg * (h.unitPrice ?? 0))}</td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => setPhotosFor(h)}>Ảnh</button>
                      <button className="btn btn-sm btn-primary" onClick={() => setQrFor(h)}>Mã QR</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {q.data && q.data.totalPages > 1 && <Pager page={page} total={q.data.totalPages} onChange={setPage} />}
      </Card>
      {qrFor && <QrModal harvest={qrFor} onClose={() => setQrFor(null)} />}
      {photosFor && (
        <Modal title={`Ảnh lô thu hoạch ${fmtDate(photosFor.harvestDate)}`} onClose={() => setPhotosFor(null)}>
          <p className="muted small">Ảnh ở đây sẽ hiện trên trang truy xuất nguồn gốc công khai.</p>
          <FileGallery ownerType="HarvestRecord" ownerId={photosFor.id} title="Ảnh" />
        </Modal>
      )}
    </>
  );
}

function QrModal({ harvest, onClose }: { harvest: HarvestRecord; onClose: () => void }) {
  const toast = useToast();
  const link = useQuery({ queryKey: ['trace', harvest.id], queryFn: () => api.get<TraceLink>(`/api/harvest-records/${harvest.id}/trace`) });
  const [img, setImg] = useState<string | null>(null);

  // Ảnh QR cần đăng nhập => tải dạng Blob rồi hiển thị
  useEffect(() => {
    let url: string | null = null;
    api.blob(`/api/harvest-records/${harvest.id}/qr`, { size: 10 }).then((b) => { url = URL.createObjectURL(b); setImg(url); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [harvest.id]);

  async function download() {
    saveBlob(await api.blob(`/api/harvest-records/${harvest.id}/qr`, { size: 20 }), `qr-${link.data?.code ?? harvest.id}.png`);
  }

  return (
    <Modal title="Mã QR truy xuất nguồn gốc" onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Đóng</button><button className="btn btn-primary" onClick={download}>Tải ảnh QR</button></>}>
      {link.isPending ? <Loading /> : link.isError ? <ErrorBox error={link.error} /> : (
        <div className="qr">
          {img ? <img src={img} alt={`Mã QR ${link.data.code}`} width={240} height={240} /> : <Loading />}
          <div className="strong mono">{link.data.code.toUpperCase()}</div>
          <div className="copy-row">
            <input readOnly value={link.data.publicUrl} aria-label="Đường dẫn công khai" onFocus={(e) => e.target.select()} />
            <button className="btn btn-sm" onClick={() => { void navigator.clipboard?.writeText(link.data.publicUrl); toast.show('Đã chép đường dẫn', 'success'); }}>Chép</button>
          </div>
          <a className="link small" href={link.data.publicUrl} target="_blank" rel="noreferrer">Xem trang công khai ↗</a>
        </div>
      )}
    </Modal>
  );
}
