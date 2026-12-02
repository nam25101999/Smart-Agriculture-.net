import { ActionIcon, AspectRatio, Card, FileButton, Group, Image, SimpleGrid, Stack, Text, Tooltip, Button } from '@mantine/core';
import { IconDownload, IconFileText, IconTrash, IconUpload } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, saveBlob } from '../api/client';
import type { FileItem, FileOwnerType } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { fmtBytes, fmtDate } from '../lib/format';
import { notifyError, notifySuccess } from '../lib/notify';
import { confirmDelete, EmptyState, ErrorAlert, Loading } from './ui';

const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,.pdf,.docx,.xlsx,.csv,.txt,.zip';

/** Ảnh & tài liệu gắn với một đối tượng */
export function FileGallery({ ownerType, ownerId, title, bare, readOnly }: {
  ownerType: FileOwnerType; ownerId: number; title?: string; bare?: boolean; readOnly?: boolean;
}) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const key = ['files', ownerType, ownerId];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<FileItem[]>('/api/files', { ownerType, ownerId }) });

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        const form = new FormData();
        form.append('ownerType', ownerType);
        form.append('ownerId', String(ownerId));
        form.append('file', file);
        await api.upload('/api/files', form);
      }
      return files.length;
    },
    onSuccess: (n) => notifySuccess(t('files.uploaded', { n })),
    onError: (e) => notifyError(e, t('files.uploadFailed')),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/files/${id}`),
    onSuccess: () => notifySuccess(t('files.deleted')),
    onError: (e) => notifyError(e),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  const images = q.data?.filter((f) => f.kind === 'Image') ?? [];
  const docs = q.data?.filter((f) => f.kind === 'Document') ?? [];
  const uploadButton = readOnly ? null : (
    <FileButton onChange={(files) => files.length && upload.mutate(files)} accept={ACCEPT} multiple>
      {(props) => <Button {...props} size="xs" variant="light" leftSection={<IconUpload size={14} />} loading={upload.isPending}>{t('common.upload')}</Button>}
    </FileButton>
  );

  const content = q.isPending ? <Loading h={100} /> : q.isError ? <ErrorAlert error={q.error} /> : q.data.length === 0 ? (
    <EmptyState title={t('files.empty')} description={t('files.emptyDesc')} action={uploadButton} />
  ) : (
    <Stack>
      {images.length > 0 && (
        <SimpleGrid cols={{ base: 2, xs: 3, md: 5 }} spacing="xs">
          {images.map((f) => (
            <Card key={f.id} p={0} radius="md" withBorder style={{ overflow: 'hidden', position: 'relative' }}>
              <a href={f.url} target="_blank" rel="noreferrer">
                <AspectRatio ratio={1}><Image src={f.url} alt={f.caption ?? f.originalFileName ?? ''} loading="lazy" /></AspectRatio>
              </a>
              {!readOnly && (
                <ActionIcon size="sm" color="red" variant="filled" pos="absolute" top={6} right={6} aria-label={t('files.deleteImage')}
                  onClick={() => confirmDelete(f.originalFileName ?? t('files.deleteImage'), () => remove.mutate(f.id))}>
                  <IconTrash size={13} />
                </ActionIcon>
              )}
            </Card>
          ))}
        </SimpleGrid>
      )}
      {docs.map((f) => (
        <Group key={f.id} justify="space-between" wrap="nowrap" p="xs" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}>
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
            <IconFileText size={22} color="var(--mantine-color-leaf-6)" />
            <div style={{ minWidth: 0 }}>
              <Text fz="sm" fw={500} truncate>{f.originalFileName}</Text>
              <Text fz="xs" c="dimmed">{fmtBytes(f.sizeBytes)} · {fmtDate(f.createdAt)}</Text>
            </div>
          </Group>
          <Group gap={4} wrap="nowrap">
            <Tooltip label={t('common.download')}>
              <ActionIcon variant="subtle" aria-label={t('common.download')}
                onClick={async () => { try { saveBlob(await api.blob(f.downloadUrl), f.originalFileName ?? 'file'); } catch (e) { notifyError(e); } }}>
                <IconDownload size={17} />
              </ActionIcon>
            </Tooltip>
            {!readOnly && (
              <Tooltip label={t('common.delete')}>
                <ActionIcon variant="subtle" color="red" aria-label={t('common.delete')} onClick={() => confirmDelete(f.originalFileName ?? 'file', () => remove.mutate(f.id))}>
                  <IconTrash size={17} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        </Group>
      ))}
    </Stack>
  );

  if (bare) return <Stack>{q.data && q.data.length > 0 && <Group justify="flex-end">{uploadButton}</Group>}{content}</Stack>;
  return (
    <Card>
      <Group justify="space-between" mb="md"><Text fw={600}>{title ?? t('files.title')}</Text>{q.data && q.data.length > 0 && uploadButton}</Group>
      {content}
    </Card>
  );
}
