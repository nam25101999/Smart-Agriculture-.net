import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { api } from '../api/client';
import type { FarmMember, FarmRole } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Badge, Button, Card, Empty, ErrorText, Loading, Row, Screen, T } from '../components/ui';
import { useI18n } from '../i18n';
import type { FarmStackParams } from '../navigation';
import { useTheme } from '../theme';
import { fmtDate, getLabels } from '../utils/format';

const roleTone = (r: FarmRole) => (r === 'Owner' ? 'good' : r === 'Worker' ? 'info' : 'neutral');

export default function FarmMembersScreen({ route, navigation }: NativeStackScreenProps<FarmStackParams, 'FarmMembers'>) {
  const { farmId, farmName, canManageFarm } = route.params;
  const theme = useTheme();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<FarmRole>('Worker');

  const q = useQuery({
    queryKey: ['farm-members', farmId],
    queryFn: () => api.get<FarmMember[]>(`/api/farms/${farmId}/members`),
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['farm-members', farmId] });
    void qc.invalidateQueries({ queryKey: ['farms'] });
  };

  const add = useMutation({
    mutationFn: () => api.post<FarmMember>(`/api/farms/${farmId}/members`, { email: email.trim(), role }),
    onSuccess: (m) => {
      setEmail('');
      Alert.alert(t('common.saved'), t('members.added', { name: m.fullName }));
      refresh();
    },
    onError: (e) => Alert.alert('Error', e.message),
  });

  const updateRole = useMutation({
    mutationFn: ({ userId, nextRole }: { userId: number; nextRole: FarmRole }) =>
      api.put(`/api/farms/${farmId}/members/${userId}`, { role: nextRole }),
    onSuccess: () => {
      Alert.alert(t('common.saved'), t('members.roleUpdated'));
      refresh();
    },
    onError: (e) => Alert.alert('Error', e.message),
  });

  const remove = useMutation({
    mutationFn: (userId: number) => api.del(`/api/farms/${farmId}/members/${userId}`),
    onSuccess: (_, userId) => {
      refresh();
      if (userId === user?.id) {
        Alert.alert(t('members.leaveBtn'), t('members.left'));
        navigation.popToTop();
      } else {
        Alert.alert(t('common.deleted'), t('members.removed'));
      }
    },
    onError: (e) => Alert.alert('Error', e.message),
  });

  const roles: FarmRole[] = ['Viewer', 'Worker', 'Owner'];

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ backgroundColor: theme.infoSoft, borderRadius: 12, padding: 12 }}>
        <T small style={{ color: theme.info }}>{t('members.guide')}</T>
      </View>

      {canManageFarm && (
        <Card title={t('members.inviteTitle')}>
          <View style={{ gap: 10 }}>
            <TextInput
              style={[styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card2 }]}
              value={email}
              onChangeText={setEmail}
              placeholder={t('members.emailPlaceholder')}
              placeholderTextColor={theme.muted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <T small muted>{t('members.roleLabel')}</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {roles.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  style={{
                    flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 8, borderWidth: 1, alignItems: 'center',
                    borderColor: role === r ? theme.primary : theme.line,
                    backgroundColor: role === r ? theme.primarySoft : theme.card2,
                  }}
                >
                  <T small bold={role === r} numberOfLines={1}>{L.farmRoleLabel[r]}</T>
                </Pressable>
              ))}
            </View>
            <Button
              variant="primary"
              title={t('members.addBtn')}
              disabled={add.isPending || !email.trim()}
              onPress={() => add.mutate()}
            />
          </View>
        </Card>
      )}

      <Card title={t('members.title')}>
        {q.isPending ? <Loading /> : q.isError ? <ErrorText error={q.error} /> : q.data.length === 0 ? (
          <Empty>{t('members.empty')}</Empty>
        ) : q.data.map((m, i) => (
          <Row key={m.userId} last={i === q.data.length - 1}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <T bold>{m.fullName}</T>
                {m.isPrimaryOwner && <Badge tone="good">{t('members.primaryOwner')}</Badge>}
                {m.userId === user?.id && <Badge>{t('common.you')}</Badge>}
              </View>
              <T muted small>{m.email} · {L.roleLabel[m.systemRole] ?? m.systemRole} · {fmtDate(m.addedAt)}</T>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2, alignItems: 'center' }}>
                <Badge tone={roleTone(m.role)}>{L.farmRoleLabel[m.role]}</Badge>
                {canManageFarm && !m.isPrimaryOwner && roles.filter((r) => r !== m.role).map((r) => (
                  <Button
                    key={r}
                    small
                    title={L.farmRoleLabel[r]}
                    onPress={() => updateRole.mutate({ userId: m.userId, nextRole: r })}
                    disabled={updateRole.isPending}
                  />
                ))}
              </View>
            </View>
            {!m.isPrimaryOwner && (canManageFarm || m.userId === user?.id) && (
              <Button
                small
                variant="ghost"
                title={m.userId === user?.id ? t('members.leaveBtn') : t('common.delete')}
                onPress={() => {
                  const isSelf = m.userId === user?.id;
                  Alert.alert(
                    isSelf ? t('members.leaveBtn') : t('common.delete'),
                    isSelf ? t('members.leaveConfirm', { name: farmName }) : t('members.removeConfirm', { name: m.fullName }),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: isSelf ? t('members.leaveBtn') : t('common.delete'), style: 'destructive', onPress: () => remove.mutate(m.userId) },
                    ],
                  );
                }}
              />
            )}
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
