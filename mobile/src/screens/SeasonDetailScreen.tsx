import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Image, Modal, Share, StyleSheet, View } from 'react-native';
import { api } from '../api/client';
import type {
  ActivityType, Farm, FarmActivity, HarvestRecord, Paged, PlantingSeason, SeasonSummary, TraceLink, Zone,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { SeasonFormModal, SeasonStatusModal } from '../components/crudModals';
import { ChipSelect, Field, FieldRow, FormModal, confirmDelete, fromDateInput, notify, numStr, parseNum, toDateInput } from '../components/form';
import { Badge, Button, Card, Empty, ErrorText, Loading, Progress, Row, Screen, Stat, StatGrid, T } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams, SeasonStackParams } from '../navigation';
import { useTheme } from '../theme';
import { fmtDate, fmtMoney, fmtMoneyShort, fmtNumber, getLabels } from '../utils/format';

type Props = NativeStackScreenProps<SeasonStackParams & FarmStackParams, 'SeasonDetail'>;

type Editing =
  | { kind: 'harvest'; item?: HarvestRecord }
  | { kind: 'activity'; item?: FarmActivity }
  | { kind: 'season' }
  | { kind: 'status' };

export default function SeasonDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const theme = useTheme();
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);

  const [editing, setEditing] = useState<Editing | null>(null);
  const [qrHarvest, setQrHarvest] = useState<HarvestRecord | null>(null);

  const season = useQuery({ queryKey: ['season', id], queryFn: () => api.get<PlantingSeason>(`/api/planting-seasons/${id}`) });
  const summary = useQuery({ queryKey: ['season-summary', id], queryFn: () => api.get<SeasonSummary>(`/api/planting-seasons/${id}/summary`) });
  const zone = useQuery({
    queryKey: ['zone', season.data?.zoneId],
    enabled: !!season.data,
    queryFn: () => api.get<Zone>(`/api/zones/${season.data!.zoneId}`),
  });
  const farm = useQuery({
    queryKey: ['farm', zone.data?.farmId],
    enabled: !!zone.data,
    queryFn: () => api.get<Farm>(`/api/farms/${zone.data!.farmId}`),
  });

  const harvests = useQuery({
    queryKey: ['harvests', 'season', id],
    queryFn: () => api.get<Paged<HarvestRecord>>('/api/harvest-records', { plantingSeasonId: id, pageSize: 100 }),
  });
  const activities = useQuery({
    queryKey: ['activities', id],
    queryFn: () => api.get<Paged<FarmActivity>>('/api/farm-activities', { plantingSeasonId: id, pageSize: 100 }),
  });

  if (summary.isPending || season.isPending) return <Loading />;

  const sum = summary.data;
  const s = season.data;
  const isOwner = canManage || (sum?.canViewFinance ?? farm.data?.myRole === 'Owner');
  const isViewer = !canManage && farm.data?.myRole === 'Viewer';
  const isLocked = !canManage && (s?.status === 'Completed' || s?.status === 'Failed');
  const canEditFinance = sum?.canEditFinance ?? (isOwner && !isLocked);
  const canOperate = !isViewer && !isLocked;
  const canHarvest = canOperate && (s?.status === 'Growing' || s?.status === 'Harvesting' || (canManage && s?.status === 'Completed'));

  const invalidate = (...keys: string[]) => keys.forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
  const canManageSeason = canManage || farm.data?.myRole === 'Owner';

  const refresh = () => {
    void season.refetch();
    void summary.refetch();
    void harvests.refetch();
    void activities.refetch();
  };

  return (
    <Screen refreshing={summary.isRefetching} onRefresh={refresh}>
      {summary.isError ? <ErrorText error={summary.error} /> : sum && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <T bold>{sum.cropName} <T muted>· {sum.zoneName}</T></T>
              <T muted small>{fmtDate(sum.startDate)} → {fmtDate(sum.expectedHarvestDate)}</T>
            </View>
            <Badge tone={sum.status === 'Completed' ? 'good' : sum.status === 'Failed' ? 'bad' : 'info'}>
              {L.seasonStatusLabel[sum.status] ?? sum.status}
            </Badge>
          </View>

          {canManageSeason && s && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Button small title={t('common.edit')} onPress={() => setEditing({ kind: 'season' })} /></View>
              <View style={{ flex: 1 }}><Button small title={t('season.changeStatus')} onPress={() => setEditing({ kind: 'status' })} /></View>
            </View>
          )}

          {isLocked && (
            <View style={{ backgroundColor: theme.infoSoft, borderRadius: 12, padding: 12 }}>
              <T small style={{ color: theme.info }}>🔒 {t('seasons.lockedNotice')}</T>
            </View>
          )}

          <StatGrid>
            <Stat
              label={t('seasons.revenue')}
              value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.revenue)}
              hint={sum.canViewFinance === false ? t('common.ownerOnly') : undefined}
            />
            <Stat
              label={t('seasons.cost')}
              value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.totalCost)}
              tone="warn"
            />
            <Stat
              label={t('seasons.profit')}
              value={sum.canViewFinance === false ? t('common.hidden') : fmtMoneyShort(sum.profit)}
              tone={sum.canViewFinance === false ? 'neutral' : sum.profit < 0 ? 'bad' : 'good'}
            />
            <Stat
              label={t('seasons.yieldLabel')}
              value={`${fmtNumber(sum.actualYieldKg, 1)} kg`}
              hint={`/ ${fmtNumber(sum.estimatedYieldKg)} kg ${t('seasons.estSuffix')}`}
            />
          </StatGrid>

          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <T bold>{sum.seasonCode}</T>
              <T bold>{fmtNumber(sum.yieldAchievementPercent, 1)}%</T>
            </View>
            <Progress value={sum.yieldAchievementPercent} />
          </Card>

          <Card
            title={t('seasons.harvests')}
            right={canHarvest ? <Button small variant="primary" title={t('seasons.recordHarvest')} onPress={() => setEditing({ kind: 'harvest' })} /> : undefined}
          >
            {harvests.isPending ? <Loading /> : harvests.isError ? <ErrorText error={harvests.error} /> :
              harvests.data.items.length === 0 ? <Empty>{t('seasons.noHarvests')}</Empty> :
                harvests.data.items.map((h, i) => (
                  <Row key={h.id} last={i === harvests.data.items.length - 1} onPress={canEditFinance ? () => setEditing({ kind: 'harvest', item: h }) : undefined}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T bold>{fmtNumber(h.quantityKg, 2)} kg <T muted small>· {h.qualityGrade}</T></T>
                      <T muted small>
                        {fmtDate(h.harvestDate)}
                        {isOwner && h.unitPrice != null ? ` · ${fmtMoney(h.quantityKg * h.unitPrice)}` : ''}
                      </T>
                    </View>
                    <Button small title={t('seasons.qrBtn')} onPress={() => setQrHarvest(h)} />
                  </Row>
                ))}
          </Card>

          <Card
            title={t('seasons.activities')}
            right={canOperate ? <Button small variant="primary" title={t('seasons.logActivity')} onPress={() => setEditing({ kind: 'activity' })} /> : undefined}
          >
            {activities.isPending ? <Loading /> : activities.isError ? <ErrorText error={activities.error} /> :
              activities.data.items.length === 0 ? <Empty>{t('seasons.noActivities')}</Empty> :
                activities.data.items.map((a, i) => (
                  <Row key={a.id} last={i === activities.data.items.length - 1} onPress={canEditFinance ? () => setEditing({ kind: 'activity', item: a }) : undefined}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T bold>{L.activityLabel[a.activityType] ?? a.activityType}</T>
                      <T muted small>
                        {fmtDate(a.performedAt)}
                        {a.material ? ` · ${a.material}${a.quantity != null ? ` (${fmtNumber(a.quantity, 1)} ${a.unit ?? ''})` : ''}` : ''}
                      </T>
                      {a.notes ? <T muted small numberOfLines={2}>{a.notes}</T> : null}
                    </View>
                    {isOwner && <T bold small>{fmtMoney(a.cost)}</T>}
                  </Row>
                ))}
          </Card>
          {canEditFinance && (harvests.data?.items.length || activities.data?.items.length)
            ? <T muted style={{ fontSize: 12 }}>{t('seasons.tapToEdit')}</T> : null}
        </>
      )}

      {editing?.kind === 'harvest' && (
        <HarvestModal seasonId={id} harvest={editing.item} canEditFinance={canEditFinance} onClose={() => setEditing(null)}
          onSaved={() => invalidate('harvests', 'season', 'season-summary', 'overview', 'seasons')} />
      )}
      {editing?.kind === 'activity' && (
        <ActivityModal seasonId={id} activity={editing.item} canEditFinance={canEditFinance} onClose={() => setEditing(null)}
          onSaved={() => invalidate('activities', 'season', 'season-summary', 'overview')} />
      )}
      {editing?.kind === 'season' && s && (
        <SeasonFormModal season={s} onClose={() => setEditing(null)}
          onSaved={() => invalidate('season', 'season-summary', 'seasons', 'overview')}
          onDeleted={() => { invalidate('seasons', 'overview', 'zone-conditions', 'farm-summary'); navigation.goBack(); }} />
      )}
      {editing?.kind === 'status' && s && (
        <SeasonStatusModal season={s} onClose={() => setEditing(null)}
          onSaved={() => invalidate('season', 'season-summary', 'seasons', 'overview', 'zone-conditions', 'farm-summary')} />
      )}

      <QrModal harvest={qrHarvest} onClose={() => setQrHarvest(null)} />
    </Screen>
  );
}

function HarvestModal({ seasonId, harvest, canEditFinance, onClose, onSaved }: {
  seasonId: number; harvest?: HarvestRecord; canEditFinance: boolean; onClose: () => void; onSaved: () => void;
}) {
  const { lang, t } = useI18n();
  const defaultGrade = lang === 'en' ? 'Grade 1' : 'Loại 1';
  const [date, setDate] = useState(toDateInput(harvest?.harvestDate ?? new Date().toISOString()));
  const [qty, setQty] = useState(numStr(harvest?.quantityKg));
  const [grade, setGrade] = useState(harvest?.qualityGrade ?? defaultGrade);
  const [price, setPrice] = useState(numStr(harvest?.unitPrice));
  const [by, setBy] = useState(harvest?.harvestedBy ?? '');
  const [notes, setNotes] = useState(harvest?.notes ?? '');
  const path = harvest ? `/api/harvest-records/${harvest.id}` : null;

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => (path ? api.put(path, body) : api.post('/api/harvest-records', { plantingSeasonId: seasonId, ...body })),
    onSuccess: () => { if (!harvest) notify(t('common.saved'), t('seasons.harvestSaved')); onSaved(); onClose(); },
    onError: (e) => notify(t('form.failed'), e.message),
  });
  const remove = useMutation({
    mutationFn: () => api.del(path!),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => notify(t('form.deleteFailed'), e.message),
  });

  function submit() {
    const dateIso = fromDateInput(date);
    if (!dateIso) { notify(t('form.badDate')); return; }
    save.mutate({
      harvestDate: dateIso,
      quantityKg: parseNum(qty),
      qualityGrade: grade.trim() || defaultGrade,
      unitPrice: canEditFinance ? parseNum(price) : (harvest?.unitPrice ?? null),
      harvestedBy: by.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <FormModal
      title={harvest ? t('harvest.editTitle') : t('seasons.recordHarvest')}
      onClose={onClose}
      onSubmit={submit}
      submitting={save.isPending || remove.isPending}
      canSubmit={(parseNum(qty) ?? 0) > 0}
      onDelete={harvest ? () => confirmDelete(
        t('form.deleteTitle', { name: `${fmtNumber(harvest.quantityKg, 2)} kg · ${fmtDate(harvest.harvestDate)}` }),
        t('form.deleteMsg'), t('common.delete'), t('common.cancel'), () => remove.mutate(),
      ) : undefined}
    >
      <Field label={t('harvest.date')} value={date} onChange={setDate} keyboard="numbers-and-punctuation" />
      <Field label={t('seasons.quantityKg')} value={qty} onChange={setQty} keyboard="decimal-pad" />
      <Field label={t('seasons.grade')} value={grade} onChange={setGrade} />
      {canEditFinance
        ? <Field label={t('seasons.unitPrice')} value={price} onChange={setPrice} keyboard="numeric" />
        : <T muted small>{t('seasons.workerPriceHint')}</T>}
      <Field label={t('seasons.harvestedBy')} value={by} onChange={setBy} />
      <Field label={t('common.notes')} value={notes} onChange={setNotes} multiline />
    </FormModal>
  );
}

const activityTypes: ActivityType[] = ['Fertilizing', 'PestControl', 'Pruning', 'Weeding', 'Seeding', 'SoilPreparation', 'Inspection', 'Other'];

function ActivityModal({ seasonId, activity, canEditFinance, onClose, onSaved }: {
  seasonId: number; activity?: FarmActivity; canEditFinance: boolean; onClose: () => void; onSaved: () => void;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [activityType, setActivityType] = useState<ActivityType>(activity?.activityType ?? 'Fertilizing');
  const [date, setDate] = useState(toDateInput(activity?.performedAt ?? new Date().toISOString()));
  const [material, setMaterial] = useState(activity?.material ?? '');
  const [quantity, setQuantity] = useState(numStr(activity?.quantity));
  const [unit, setUnit] = useState(activity?.unit ?? '');
  const [cost, setCost] = useState(activity && activity.cost ? String(activity.cost) : '');
  const [by, setBy] = useState(activity?.performedBy ?? '');
  const [notes, setNotes] = useState(activity?.notes ?? '');
  const path = activity ? `/api/farm-activities/${activity.id}` : null;

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => (path ? api.put(path, body) : api.post('/api/farm-activities', body)),
    onSuccess: () => { if (!activity) notify(t('common.saved'), t('seasons.activitySaved')); onSaved(); onClose(); },
    onError: (e) => notify(t('form.failed'), e.message),
  });
  const remove = useMutation({
    mutationFn: () => api.del(path!),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => notify(t('form.deleteFailed'), e.message),
  });

  function submit() {
    const dateIso = fromDateInput(date);
    if (!dateIso) { notify(t('form.badDate')); return; }
    save.mutate({
      plantingSeasonId: activity?.plantingSeasonId ?? seasonId,
      activityType,
      performedAt: dateIso,
      material: material.trim() || null,
      quantity: parseNum(quantity),
      unit: unit.trim() || null,
      cost: canEditFinance ? (parseNum(cost) ?? 0) : (activity?.cost ?? 0),
      performedBy: by.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <FormModal
      title={activity ? t('activity.editTitle') : t('seasons.logActivity')}
      onClose={onClose}
      onSubmit={submit}
      submitting={save.isPending || remove.isPending}
      onDelete={activity ? () => confirmDelete(
        t('form.deleteTitle', { name: `${L.activityLabel[activity.activityType] ?? activity.activityType} · ${fmtDate(activity.performedAt)}` }),
        t('form.deleteMsg'), t('common.delete'), t('common.cancel'), () => remove.mutate(),
      ) : undefined}
    >
      <ChipSelect value={activityType} onChange={setActivityType}
        options={activityTypes.map((tp) => ({ value: tp, label: L.activityLabel[tp] }))} />
      <Field label={t('activity.date')} value={date} onChange={setDate} keyboard="numbers-and-punctuation" />
      <Field label={t('seasons.material')} value={material} onChange={setMaterial} />
      <FieldRow>
        <Field label={t('seasons.qtyAmount')} value={quantity} onChange={setQuantity} keyboard="decimal-pad" />
        <Field label={t('seasons.unit')} value={unit} onChange={setUnit} />
      </FieldRow>
      {canEditFinance
        ? <Field label={t('seasons.costVnd')} value={cost} onChange={setCost} keyboard="numeric" />
        : <T muted small>{t('seasons.workerCostHint')}</T>}
      <Field label={t('activity.by')} value={by} onChange={setBy} />
      <Field label={t('common.notes')} value={notes} onChange={setNotes} multiline />
    </FormModal>
  );
}

function QrModal({ harvest, onClose }: { harvest: HarvestRecord | null; onClose: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [qrUri, setQrUri] = useState<string | null>(null);

  const link = useQuery({
    queryKey: ['trace', harvest?.id],
    enabled: !!harvest,
    queryFn: () => api.get<TraceLink>(`/api/harvest-records/${harvest!.id}/trace`),
  });

  useEffect(() => {
    let active = true;
    setQrUri(null);
    if (harvest) {
      api.dataUri(`/api/harvest-records/${harvest.id}/qr?size=10`)
        .then((uri) => { if (active) setQrUri(uri); })
        .catch(() => { if (active) setQrUri(null); });
    }
    return () => { active = false; };
  }, [harvest]);

  return (
    <Modal visible={!!harvest} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line, alignItems: 'center' }]}>
          <T bold style={{ fontSize: 17 }}>{t('seasons.qrTitle')}</T>
          {link.isPending ? <Loading /> : link.isError ? <ErrorText error={link.error} /> : (
            <>
              {qrUri ? (
                <Image source={{ uri: qrUri }} style={{ width: 220, height: 220, borderRadius: 12, backgroundColor: '#ffffff' }} />
              ) : (
                <Loading />
              )}
              <T bold style={{ letterSpacing: 2 }}>{link.data.code.toUpperCase()}</T>
              <T muted small style={{ textAlign: 'center' }}>{t('seasons.qrDesc')}</T>
              <T small numberOfLines={1} style={{ color: theme.primary }}>{link.data.publicUrl}</T>
              <View style={{ flexDirection: 'row', gap: 8, width: '100%', marginTop: 6 }}>
                <View style={{ flex: 1 }}>
                  <Button variant="primary" title={t('seasons.shareLink')}
                    onPress={() => void Share.share({ message: link.data.publicUrl, url: link.data.publicUrl })} />
                </View>
                <View style={{ flex: 1 }}><Button title={t('common.close')} onPress={onClose} /></View>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 18 },
  sheet: { borderWidth: 1, borderRadius: 16, padding: 18, gap: 10 },
});
