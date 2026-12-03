import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { api } from './api/client';
import type { Alert, AlertSeverity } from './api/types';

/**
 * Thông báo trên thanh thông báo điện thoại.
 *
 * Hai lớp:
 * 1. Thông báo đẩy từ máy chủ (Expo Push): hiện cả khi app đã đóng. Cần bản build có projectId EAS;
 *    Expo Go trên Android không nhận được loại này.
 * 2. Thông báo cục bộ: khi app đang mở/chạy nền mà nhận cảnh báo realtime thì app tự hiện thông báo.
 *    Chạy được cả trên Expo Go.
 */

/** Phải trùng ExpoPushSender.AndroidChannelId ở máy chủ */
export const ALERT_CHANNEL_ID = 'alerts';

export type PushStatus =
  | 'unsupported' // web / máy ảo
  | 'denied' // người dùng không cho phép thông báo
  | 'local-only' // chỉ hiện khi app đang chạy (Expo Go Android, hoặc chưa có projectId EAS)
  | 'registered' // nhận cả khi app đã đóng
  | 'error';

const severityRank: Record<AlertSeverity, number> = { Info: 0, Warning: 1, Critical: 2 };

let pushToken: string | null = null;
let status: PushStatus = 'unsupported';
const listeners = new Set<(s: PushStatus) => void>();
const shownAlertIds = new Set<number>();

export const getPushStatus = () => status;
export function onPushStatusChange(listener: (s: PushStatus) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function setStatus(next: PushStatus) {
  status = next;
  listeners.forEach((l) => l(next));
}

const alertIdOf = (data: unknown): number | null => {
  const id = (data as { alertId?: unknown } | undefined)?.alertId;
  return typeof id === 'number' ? id : null;
};

// Hiện thông báo cả khi app đang mở. Một cảnh báo có thể tới hai đường (đẩy + realtime) => chỉ hiện một lần.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const id = alertIdOf(n.request.content.data);
      const duplicate = id !== null && shownAlertIds.has(id);
      if (id !== null) shownAlertIds.add(id);
      return {
        shouldShowBanner: !duplicate,
        shouldShowList: !duplicate,
        shouldPlaySound: !duplicate,
        shouldSetBadge: false,
      };
    },
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ALERT_CHANNEL_ID, {
    name: 'Cảnh báo nông trại',
    description: 'Số đo vượt ngưỡng, thiết bị mất kết nối',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#2F7D32',
  });
}

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
  ?? Constants.easConfig?.projectId;

/** Xin quyền, tạo kênh và đăng ký mã nhận thông báo với máy chủ (gọi sau khi đăng nhập) */
export async function registerPushAsync(): Promise<PushStatus> {
  if (Platform.OS === 'web' || !Device.isDevice) { setStatus('unsupported'); return status; }
  try {
    await ensureChannel();
    if (!(await ensurePermission())) { setStatus('denied'); return status; }

    const id = projectId();
    if ((isRunningInExpoGo() && Platform.OS === 'android') || !id) { setStatus('local-only'); return status; }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await api.post('/api/auth/me/push-tokens', { token, platform: Platform.OS, deviceName: Device.deviceName ?? undefined });
    pushToken = token;
    setStatus('registered');
  } catch {
    // Không lấy được mã (mất mạng, thiếu cấu hình FCM...) => vẫn hiện được khi app đang chạy
    setStatus('local-only');
  }
  return status;
}

/** Huỷ nhận thông báo trên máy này (gọi trước khi đăng xuất, lúc còn token đăng nhập) */
export async function unregisterPushAsync() {
  const token = pushToken;
  pushToken = null;
  if (token) await api.post('/api/auth/me/push-tokens/remove', { token }).catch(() => {});
  setStatus(Platform.OS === 'web' ? 'unsupported' : 'local-only');
}

/** Hiện cảnh báo nhận qua realtime lên thanh thông báo */
export async function showAlertNotification(alert: Alert, minSeverity: AlertSeverity = 'Warning') {
  if (Platform.OS === 'web' || status === 'denied' || status === 'unsupported') return;
  if (severityRank[alert.severity] < severityRank[minSeverity]) return;
  // App chạy nền và máy chủ đã đẩy thông báo này rồi => không hiện thêm
  if (status === 'registered' && AppState.currentState !== 'active') return;
  if (shownAlertIds.has(alert.id)) return;

  const icon = alert.severity === 'Critical' ? '🚨' : alert.severity === 'Warning' ? '⚠️' : 'ℹ️';
  await Notifications.scheduleNotificationAsync({
    identifier: `alert-${alert.id}`,
    content: {
      title: `${icon} ${alert.title}`,
      body: alert.message,
      data: { type: 'alert', alertId: alert.id, zoneId: alert.zoneId, severity: alert.severity },
    },
    trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL_ID } : null,
  }).catch(() => {});
}

/** Theo dõi người dùng bấm vào thông báo (kể cả bấm lúc app đang đóng) */
export function onAlertNotificationTapped(handler: (alertId: number | null) => void) {
  if (Platform.OS === 'web') return () => {};
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    handler(alertIdOf(last.notification.request.content.data));
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) =>
    handler(alertIdOf(r.notification.request.content.data)));
  return () => sub.remove();
}
