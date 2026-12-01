import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { api, saveBlob } from '../api/client';
import type { FileItem } from '../api/types';
import { useToast } from './Toast';
import { Card, Empty, ErrorBox, Loading } from './ui';
import { fmtNumber } from '../utils/format';

/** Ảnh & tài liệu gắn với một đối tượng (Farm, Zone, PlantingSeason, HarvestRecord...) */
export function FileGallery({ ownerType, ownerId, title = 'Ảnh & tài liệu' }: { ownerType: string; ownerId: number; title?: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const key = ['files', ownerType, ownerId];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<FileItem[]>('/api/files', { ownerType, ownerId }) });

  const upload = useMutation({
    mutationFn: async (files: FileList) => {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('ownerType', ownerType);
        form.append('ownerId', String(ownerId));
        form.append('file', file);
        await api.upload('/api/files', form);
      }
    },
    onSuccess: () => toast.show('Đã tải lên', 'success'),
    onError: (e) => toast.show(e.message, 'error'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: key }); if (input.current) input.current.value = ''; },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/files/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
  });

  const images = q.data?.filter((f) => f.kind === 'Image') ?? [];
  const docs = q.data?.filter((f) => f.kind === 'Document') ?? [];

  return (
    <Card title={title} actions={
      <>
        <input ref={input} type="file" multiple hidden accept="image/*,.pdf,.docx,.xlsx,.csv,.txt,.zip"
          onChange={(e) => e.target.files?.length && upload.mutate(e.target.files)} />
        <button className="btn btn-sm" onClick={() => input.current?.click()} disabled={upload.isPending}>
          {upload.isPending ? 'Đang tải…' : '+ Tải lên'}
        </button>
      </>
    }>
      {q.isPending ? <Loading /> : q.isError ? <ErrorBox error={q.error} /> : q.data.length === 0 ? <Empty>Chưa có ảnh hoặc tài liệu</Empty> : (
        <>
          {images.length > 0 && (
            <div className="gallery">
              {images.map((f) => (
                <figure key={f.id}>
                  <a href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt={f.caption ?? f.originalFileName ?? ''} loading="lazy" /></a>
                  <button className="icon-btn danger" title="Xóa" aria-label="Xóa ảnh"
                    onClick={() => confirm('Xóa ảnh này?') && remove.mutate(f.id)}>✕</button>
                </figure>
              ))}
            </div>
          )}
          {docs.length > 0 && (
            <ul className="list">
              {docs.map((f) => (
                <li key={f.id} className="list-item">
                  <span aria-hidden>📄</span>
                  <button className="link grow text-left" onClick={async () => saveBlob(await api.blob(f.downloadUrl), f.originalFileName ?? 'file')}>
                    {f.originalFileName}
                  </button>
                  <span className="muted small">{fmtNumber(f.sizeBytes / 1024, 0)} KB</span>
                  <button className="icon-btn danger" aria-label="Xóa tài liệu" onClick={() => confirm('Xóa tài liệu này?') && remove.mutate(f.id)}>✕</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
