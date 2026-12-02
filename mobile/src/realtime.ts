import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert as RNAlert } from 'react-native';
import { getBaseUrl, getSession } from './api/client';
import type { Alert, User } from './api/types';
import { getFormatLang } from './utils/format';

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

/** Nhận sự kiện realtime từ /hubs/farm và làm mới dữ liệu đang hiển thị */
export function useRealtime(user: User | null): RealtimeStatus {
  const qc = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');

  useEffect(() => {
    if (!user || !getBaseUrl()) return;
    const conn = new HubConnectionBuilder()
      .withUrl(`${getBaseUrl()}/hubs/farm`, { accessTokenFactory: () => getSession()?.token ?? '' })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();

    const refresh = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    conn.on('sensorData', () => refresh('zone-conditions', 'farm-summary'));
    conn.on('actuatorChanged', () => refresh('actuators', 'overview'));
    conn.on('deviceStatusChanged', () => refresh('overview', 'farm-summary'));
    conn.on('irrigationStarted', () => refresh('actuators', 'overview'));
    conn.on('alertCreated', (a: Alert) => {
      refresh('alerts', 'overview', 'farm-summary', 'zone-conditions');
      if (a?.severity === 'Critical') {
        const title = getFormatLang() === 'en' ? '⚠️ Critical Alert' : '⚠️ Cảnh báo khẩn cấp';
        RNAlert.alert(title, `${a.title}\n${a.message}`);
      }
    });
    conn.onreconnecting(() => setStatus('connecting'));
    conn.onreconnected(() => setStatus('connected'));
    conn.onclose(() => setStatus('disconnected'));

    let cancelled = false;
    setStatus('connecting');
    conn.start().then(() => !cancelled && setStatus('connected')).catch(() => !cancelled && setStatus('disconnected'));
    return () => {
      cancelled = true;
      if (conn.state !== HubConnectionState.Disconnected) void conn.stop();
    };
  }, [user, qc]);

  return status;
}
