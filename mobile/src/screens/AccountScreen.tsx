import { Alert, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, Row, Screen, T } from '../components/ui';
import type { RealtimeStatus } from '../realtime';
import { roleLabel } from '../utils/format';

export default function AccountScreen({ realtime }: { realtime: RealtimeStatus }) {
  const { user, server, logout } = useAuth();
  return (
    <Screen>
      <Card>
        <Row><T muted style={{ width: 110 }}>Họ tên</T><T bold style={{ flex: 1 }}>{user?.fullName}</T></Row>
        <Row><T muted style={{ width: 110 }}>Email</T><T style={{ flex: 1 }}>{user?.email}</T></Row>
        <Row><T muted style={{ width: 110 }}>Vai trò</T><T style={{ flex: 1 }}>{roleLabel[user?.role ?? ''] ?? user?.role}</T></Row>
        <Row><T muted style={{ width: 110 }}>Máy chủ</T><T style={{ flex: 1 }} numberOfLines={1}>{server}</T></Row>
        <Row last>
          <T muted style={{ width: 110 }}>Realtime</T>
          <T style={{ flex: 1 }}>{realtime === 'connected' ? '🟢 Đã kết nối' : realtime === 'connecting' ? '🟡 Đang kết nối…' : '🔴 Mất kết nối'}</T>
        </Row>
      </Card>
      <View style={{ gap: 8 }}>
        <T muted small>Báo cáo Excel/PDF, mã QR, nhật ký thao tác và cài đặt nâng cao có trên giao diện web.</T>
        <Button title="Đăng xuất" onPress={() => Alert.alert('Đăng xuất', 'Bạn chắc chắn muốn đăng xuất?', [
          { text: 'Hủy', style: 'cancel' }, { text: 'Đăng xuất', style: 'destructive', onPress: () => void logout() },
        ])} />
      </View>
    </Screen>
  );
}
