import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Farm, Paged } from '../api/types';
import { useToast } from '../components/Toast';
import { Card, Empty, ErrorBox, Loading, Modal, PageHeader } from '../components/ui';
import { fmtNumber } from '../utils/format';

export default function FarmsPage() {
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }) });

  return (
    <>
      <PageHeader title="Nông trại" actions={<button className="btn btn-primary" onClick={() => setCreating(true)}>+ Thêm nông trại</button>} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.items.length === 0 ? (
        <Card><Empty>Chưa có nông trại nào. Hãy thêm nông trại đầu tiên.</Empty></Card>
      ) : (
        <div className="cards">
          {q.data.items.map((f) => (
            <Link key={f.id} to={`/farms/${f.id}`} className="card card-link">
              <h2>{f.name}</h2>
              <p className="muted">{f.location}</p>
              <div className="row-between small">
                <span>{fmtNumber(f.areaM2)} m²</span>
                <span className="muted">{f.latitude != null ? '📍 Có tọa độ' : 'Chưa có tọa độ'}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {creating && <FarmForm onClose={() => setCreating(false)} />}
    </>
  );
}

export function FarmForm({ farm, onClose }: { farm?: Farm; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({
    name: farm?.name ?? '', location: farm?.location ?? '', areaM2: String(farm?.areaM2 ?? ''),
    latitude: farm?.latitude != null ? String(farm.latitude) : '', longitude: farm?.longitude != null ? String(farm.longitude) : '',
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

  const save = useMutation({
    mutationFn: () => {
      const body = { name: form.name, location: form.location, areaM2: num(form.areaM2), latitude: num(form.latitude), longitude: num(form.longitude), userId: farm?.userId };
      return farm ? api.put<Farm>(`/api/farms/${farm.id}`, body) : api.post<Farm>('/api/farms', body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['farms'] });
      void qc.invalidateQueries({ queryKey: ['farm'] });
      toast.show(farm ? 'Đã lưu nông trại' : 'Đã thêm nông trại', 'success');
      onClose();
    },
  });

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (p) => setForm((f) => ({ ...f, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) })),
      () => toast.show('Không lấy được vị trí hiện tại', 'error'),
    );
  }

  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  return (
    <Modal title={farm ? 'Sửa nông trại' : 'Thêm nông trại'} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Hủy</button><button className="btn btn-primary" form="farm-form" disabled={save.isPending}>Lưu</button></>}>
      <form id="farm-form" className="form" onSubmit={submit}>
        <label className="field"><span>Tên nông trại</span><input required maxLength={150} value={form.name} onChange={set('name')} /></label>
        <label className="field"><span>Địa chỉ</span><input required maxLength={255} value={form.location} onChange={set('location')} /></label>
        <label className="field"><span>Diện tích (m²)</span><input required inputMode="decimal" value={form.areaM2} onChange={set('areaM2')} /></label>
        <div className="field-row">
          <label className="field"><span>Vĩ độ</span><input inputMode="decimal" placeholder="11.9404" value={form.latitude} onChange={set('latitude')} /></label>
          <label className="field"><span>Kinh độ</span><input inputMode="decimal" placeholder="108.4583" value={form.longitude} onChange={set('longitude')} /></label>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={useMyLocation}>📍 Dùng vị trí hiện tại</button>
        <p className="muted small">Tọa độ dùng để lấy dự báo thời tiết và tự hoãn tưới khi trời mưa.</p>
        {save.isError && <ErrorBox error={save.error} />}
      </form>
    </Modal>
  );
}
