import { Badge, Button, Card, Group, SimpleGrid, Stack, Text, TextInput, ThemeIcon } from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconMapPin, IconPlant2, IconPlus, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { Farm, Paged } from '../../api/types';
import { EmptyState, PageHeader, Pager, QueryView } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { farmRoleColor, fmtNumber, getLabels } from '../../lib/format';
import { FarmForm } from './FarmForm';

export default function FarmsPage() {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [opened, { open, close }] = useDisclosure();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['farms', debounced, page],
    queryFn: () => api.get<Paged<Farm>>('/api/farms', { search: debounced || undefined, page, pageSize: 12 }),
  });

  return (
    <>
      <PageHeader title={t('farms.title')} description={t('farms.desc')}
        actions={<Button leftSection={<IconPlus size={16} />} onClick={open}>{t('farms.add')}</Button>} />
      <TextInput placeholder={t('farms.searchPlaceholder')} leftSection={<IconSearch size={16} />} mb="md" maw={420}
        value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} />
      <QueryView query={q}>
        {(data) => data.items.length === 0 ? (
          <Card><EmptyState title={debounced ? t('farms.noMatch') : t('farms.empty')}
            description={debounced ? undefined : t('farms.emptyDesc')}
            action={!debounced && <Button onClick={open} leftSection={<IconPlus size={16} />}>{t('farms.add')}</Button>} /></Card>
        ) : (
          <>
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
              {data.items.map((f) => (
                <Card key={f.id} component={Link} to={`/farms/${f.id}`} className="card-link">
                  <Group wrap="nowrap" align="flex-start">
                    <ThemeIcon size={44} radius="md" variant="light"><IconPlant2 size={24} /></ThemeIcon>
                    <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
                      <Text fw={700} truncate>{f.name}</Text>
                      <Group gap={4} wrap="nowrap" c="dimmed"><IconMapPin size={14} /><Text fz="sm" truncate>{f.location}</Text></Group>
                      <Group gap={6} mt={4}>
                        <Badge variant="default">{fmtNumber(f.areaM2)} m²</Badge>
                        {f.latitude != null ? <Badge color="blue">{t('farms.hasWeather')}</Badge> : <Badge color="gray">{t('farms.noCoords')}</Badge>}
                        {f.myRole && f.myRole !== 'Owner' && (
                          <Badge color={farmRoleColor[f.myRole]} variant="light">{L.farmRoleLabel[f.myRole]}</Badge>
                        )}
                      </Group>
                    </Stack>
                  </Group>
                </Card>
              ))}
            </SimpleGrid>
            <Pager page={page} total={data.totalPages} onChange={setPage} />
          </>
        )}
      </QueryView>
      <FarmForm opened={opened} onClose={close} onSaved={(f) => navigate(`/farms/${f.id}`)} />
    </>
  );
}
