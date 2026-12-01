import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession } from '../api/client';
import type { Alert } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/Toast';

type Status = 'connecting' | 'connected' | 'disconnected';
const RealtimeContext = createContext<Status>('disconnected');

/**
 * Kết nối SignalR /hubs/farm. Mỗi sự kiện làm mới các truy vấn liên quan,
 * nên mọi màn hình đang mở tự cập nhật mà không cần F5.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<Status>('disconnected');

  useEffect(() => {
    if (!user) return;
    const conn: HubConnection = new HubConnectionBuilder()
      .withUrl('/hubs/farm', { accessTokenFactory: () => getSession()?.token ?? '' })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    const refresh = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    conn.on('sensorData', () => refresh('zone-conditions', 'farm-summary', 'sensor-stats'));
    conn.on('actuatorChanged', () => refresh('actuators', 'overview', 'zone-conditions'));
    conn.on('deviceStatusChanged', () => refresh('overview', 'farm-summary'));
    conn.on('irrigationStarted', () => refresh('irrigation-logs', 'actuators', 'overview'));
    conn.on('alertCreated', (alert: Alert) => {
      refresh('alerts', 'overview', 'farm-summary', 'zone-conditions');
      toast.show(alert?.title ?? 'Có cảnh báo mới', alert?.severity === 'Critical' ? 'error' : 'warning');
    });
    conn.onreconnecting(() => setStatus('connecting'));
    conn.onreconnected(() => setStatus('connected'));
    conn.onclose(() => setStatus('disconnected'));

    let cancelled = false;
    setStatus('connecting');
    conn.start()
      .then(() => !cancelled && setStatus('connected'))
      .catch(() => !cancelled && setStatus('disconnected'));

    return () => {
      cancelled = true;
      if (conn.state !== HubConnectionState.Disconnected) void conn.stop();
    };
  }, [user, qc, toast]);

  return <RealtimeContext.Provider value={status}>{children}</RealtimeContext.Provider>;
}

export const useRealtimeStatus = () => useContext(RealtimeContext);
