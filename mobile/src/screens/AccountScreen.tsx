import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, LangSwitch, Row, Screen, T } from '../components/ui';
import { useI18n } from '../i18n';
import { getPushStatus, onPushStatusChange, registerPushAsync } from '../push';
import type { RealtimeStatus } from '../realtime';
import { getLabels } from '../utils/format';

export default function AccountScreen({ realtime }: { realtime: RealtimeStatus }) {
  const { user, server, logout } = useAuth();
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [push, setPush] = useState(getPushStatus());
  useEffect(() => onPushStatusChange(setPush), []);
  return (
    <Screen>
      <Card>
        <Row><T muted style={{ width: 110 }}>{t('account.name')}</T><T bold style={{ flex: 1 }}>{user?.fullName}</T></Row>
        <Row><T muted style={{ width: 110 }}>{t('account.email')}</T><T style={{ flex: 1 }}>{user?.email}</T></Row>
        <Row><T muted style={{ width: 110 }}>{t('account.role')}</T><T style={{ flex: 1 }}>{L.roleLabel[user?.role ?? ''] ?? user?.role}</T></Row>
        <Row><T muted style={{ width: 110 }}>{t('account.server')}</T><T style={{ flex: 1 }} numberOfLines={1}>{server}</T></Row>
        <Row>
          <T muted style={{ width: 110 }}>{t('account.realtime')}</T>
          <T style={{ flex: 1 }}>
            {realtime === 'connected' ? t('account.connected') : realtime === 'connecting' ? t('account.connecting') : t('account.disconnected')}
          </T>
        </Row>
        <Row>
          <T muted style={{ width: 110 }}>{t('account.push')}</T>
          <Pressable style={{ flex: 1 }} disabled={push !== 'denied' && push !== 'error'} onPress={() => void registerPushAsync()}>
            <T>{t(`account.push.${push}`)}</T>
          </Pressable>
        </Row>
        <Row last>
          <T muted style={{ width: 110 }}>{t('account.language')}</T>
          <LangSwitch />
        </Row>
      </Card>
      <View style={{ gap: 8 }}>
        <T muted small>{t('account.webHint')}</T>
        <Button title={t('auth.logout')} onPress={() => Alert.alert(t('auth.logoutTitle'), t('auth.logoutConfirm'), [
          { text: t('common.cancel'), style: 'cancel' }, { text: t('auth.logout'), style: 'destructive', onPress: () => void logout() },
        ])} />
      </View>
    </Screen>
  );
}
