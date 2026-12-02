import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession } from '../api/client';
import type { Alert } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { getFormatLang, severityColor } from '../lib/format';

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';
const RealtimeContext = createContext<RealtimeStatus>('disconnected');

/** Kết nối SignalR /hubs/farm: mỗi sự kiện làm mới dữ liệu liên quan trên mọi màn hình đang mở */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');

  useEffect(() => {
    if (!user) return;
    const conn = new HubConnectionBuilder()
      .withUrl('/hubs/farm', { accessTokenFactory: () => getSession()?.token ?? '' })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    const refresh = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    conn.on('sensorData', () => refresh('zone-conditions', 'farm-summary', 'sensor-stats'));
    conn.on('actuatorChanged', () => refresh('actuators', 'overview', 'zone-conditions'));
    conn.on('deviceStatusChanged', () => refresh('devices', 'overview', 'farm-summary'));
    conn.on('irrigationStarted', () => refresh('irrigation-logs', 'actuators', 'overview'));
    conn.on('alertCreated', (alert: Alert) => {
      refresh('alerts', 'overview', 'farm-summary', 'zone-conditions');
      notifications.show({
        color: severityColor[alert?.severity] ?? 'orange',
        title: alert?.title ?? (getFormatLang() === 'en' ? 'New alert' : 'Cảnh báo mới'),
        message: alert?.message,
        autoClose: alert?.severity === 'Critical' ? false : 8000,
      });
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

  return <RealtimeContext.Provider value={status}>{children}</RealtimeContext.Provider>;
}

export const useRealtimeStatus = () => useContext(RealtimeContext);
