import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { api } from '../api/client';
import type {
  ActivityType, Farm, FarmActivity, HarvestRecord, Paged, PlantingSeason, SeasonSummary, TraceLink, Zone,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Badge, Button, Card, Empty, ErrorText, Loading, Progress, Row, Screen, Stat, StatGrid, T } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams, SeasonStackParams } from '../navigation';
import { useTheme } from '../theme';
import { fmtDate, fmtMoney, fmtMoneyShort, fmtNumber, getLabels } from '../utils/format';

type Props = NativeStackScreenProps<SeasonStackParams & FarmStackParams, 'SeasonDetail'>;

export default function SeasonDetailScreen({ route }: Props) {
  const { id } = route.params;
  const theme = useTheme();
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);

  const [showHarvest, setShowHarvest] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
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
            right={canHarvest ? <Button small variant="primary" title={t('seasons.recordHarvest')} onPress={() => setShowHarvest(true)} /> : undefined}
          >
            {harvests.isPending ? <Loading /> : harvests.isError ? <ErrorText error={harvests.error} /> :
              harvests.data.items.length === 0 ? <Empty>{t('seasons.noHarvests')}</Empty> :
                harvests.data.items.map((h, i) => (
                  <Row key={h.id} last={i === harvests.data.items.length - 1}>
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
            right={canOperate ? <Button small variant="primary" title={t('seasons.logActivity')} onPress={() => setShowActivity(true)} /> : undefined}
          >
            {activities.isPending ? <Loading /> : activities.isError ? <ErrorText error={activities.error} /> :
              activities.data.items.length === 0 ? <Empty>{t('seasons.noActivities')}</Empty> :
                activities.data.items.map((a, i) => (
                  <Row key={a.id} last={i === activities.data.items.length - 1}>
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
        </>
      )}

      {showHarvest && (
        <HarvestModal
          seasonId={id}
          canEditFinance={canEditFinance}
          onClose={() => setShowHarvest(false)}
          onSaved={() => {
            ['harvests', 'season', 'season-summary', 'overview', 'seasons'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
          }}
        />
      )}

      {showActivity && (
        <ActivityModal
          seasonId={id}
          canEditFinance={canEditFinance}
          onClose={() => setShowActivity(false)}
          onSaved={() => {
            ['activities', 'season', 'season-summary', 'overview'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
          }}
        />
      )}

      <QrModal harvest={qrHarvest} onClose={() => setQrHarvest(null)} />
    </Screen>
  );
}

function HarvestModal({ seasonId, canEditFinance, onClose, onSaved }: {
  seasonId: number; canEditFinance: boolean; onClose: () => void; onSaved: () => void;
}) {
  const theme = useTheme();
  const { lang, t } = useI18n();
  const defaultGrade = lang === 'en' ? 'Grade 1' : 'Loại 1';
  const [qty, setQty] = useState('');
  const [grade, setGrade] = useState(defaultGrade);
  const [price, setPrice] = useState('');
  const [by, setBy] = useState('');
  const [notes, setNotes] = useState('');

  const save = useMutation({
    mutationFn: () => api.post('/api/harvest-records', {
      plantingSeasonId: seasonId,
      harvestDate: new Date().toISOString(),
      quantityKg: Number(qty.replace(',', '.')),
      qualityGrade: grade.trim() || defaultGrade,
      unitPrice: canEditFinance && price ? Number(price.replace(',', '.')) : null,
      harvestedBy: by.trim() || null,
      notes: notes.trim() || null,
    }),
    onSuccess: () => {
      Alert.alert(t('common.saved'), t('seasons.harvestSaved'));
      onSaved();
      onClose();
    },
    onError: (e) => Alert.alert('Error', e.message),
  });

  const input = [styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card2 }];
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line }]}>
          <T bold style={{ fontSize: 17 }}>{t('seasons.recordHarvest')}</T>
          <TextInput style={input} value={qty} onChangeText={setQty} keyboardType="decimal-pad"
            placeholder={t('seasons.quantityKg')} placeholderTextColor={theme.muted} />
          <TextInput style={input} value={grade} onChangeText={setGrade}
            placeholder={t('seasons.grade')} placeholderTextColor={theme.muted} />
          {canEditFinance ? (
            <TextInput style={input} value={price} onChangeText={setPrice} keyboardType="numeric"
              placeholder={t('seasons.unitPrice')} placeholderTextColor={theme.muted} />
          ) : (
            <T muted small>{t('seasons.workerPriceHint')}</T>
          )}
          <TextInput style={input} value={by} onChangeText={setBy}
            placeholder={t('seasons.harvestedBy')} placeholderTextColor={theme.muted} />
          <TextInput style={input} value={notes} onChangeText={setNotes}
            placeholder={t('common.notes')} placeholderTextColor={theme.muted} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <View style={{ flex: 1 }}><Button title={t('common.cancel')} onPress={onClose} /></View>
            <View style={{ flex: 1 }}>
              <Button variant="primary" title={t('common.save')} disabled={save.isPending || !(Number(qty.replace(',', '.')) > 0)} onPress={() => save.mutate()} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ActivityModal({ seasonId, canEditFinance, onClose, onSaved }: {
  seasonId: number; canEditFinance: boolean; onClose: () => void; onSaved: () => void;
}) {
  const theme = useTheme();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const types: ActivityType[] = ['Fertilizing', 'PestControl', 'Pruning', 'Weeding', 'Seeding', 'SoilPreparation', 'Inspection', 'Other'];
  const [activityType, setActivityType] = useState<ActivityType>('Fertilizing');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');

  const save = useMutation({
    mutationFn: () => api.post('/api/farm-activities', {
      plantingSeasonId: seasonId,
      activityType,
      performedAt: new Date().toISOString(),
      material: material.trim() || null,
      quantity: quantity ? Number(quantity.replace(',', '.')) : null,
      unit: unit.trim() || null,
      cost: canEditFinance && cost ? Number(cost.replace(',', '.')) : 0,
      notes: notes.trim() || null,
    }),
    onSuccess: () => {
      Alert.alert(t('common.saved'), t('seasons.activitySaved'));
      onSaved();
      onClose();
    },
    onError: (e) => Alert.alert('Error', e.message),
  });

  const input = [styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card2 }];
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line }]}>
          <T bold style={{ fontSize: 17 }}>{t('seasons.logActivity')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {types.map((tp) => (
              <Pressable
                key={tp}
                onPress={() => setActivityType(tp)}
                style={{
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1,
                  borderColor: activityType === tp ? theme.primary : theme.line,
                  backgroundColor: activityType === tp ? theme.primarySoft : theme.card2,
                }}
              >
                <T small bold={activityType === tp}>{L.activityLabel[tp]}</T>
              </Pressable>
            ))}
          </View>
          <TextInput style={input} value={material} onChangeText={setMaterial}
            placeholder={t('seasons.material')} placeholderTextColor={theme.muted} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[...input, { flex: 1 }]} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad"
              placeholder={t('seasons.qtyAmount')} placeholderTextColor={theme.muted} />
            <TextInput style={[...input, { flex: 1 }]} value={unit} onChangeText={setUnit}
              placeholder={t('seasons.unit')} placeholderTextColor={theme.muted} />
          </View>
          {canEditFinance ? (
            <TextInput style={input} value={cost} onChangeText={setCost} keyboardType="numeric"
              placeholder={t('seasons.costVnd')} placeholderTextColor={theme.muted} />
          ) : (
            <T muted small>{t('seasons.workerCostHint')}</T>
          )}
          <TextInput style={input} value={notes} onChangeText={setNotes}
            placeholder={t('common.notes')} placeholderTextColor={theme.muted} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <View style={{ flex: 1 }}><Button title={t('common.cancel')} onPress={onClose} /></View>
            <View style={{ flex: 1 }}><Button variant="primary" title={t('common.save')} disabled={save.isPending} onPress={() => save.mutate()} /></View>
          </View>
        </View>
      </View>
    </Modal>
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
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
