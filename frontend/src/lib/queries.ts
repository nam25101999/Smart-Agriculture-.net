import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Actuator, Crop, Farm, IotDevice, Paged, PlantingSeason, User, Zone } from '../api/types';

// Danh mục dùng cho ô chọn / tra cứu tên (lấy tối đa 500 bản ghi)

export const useFarms = () =>
  useQuery({ queryKey: ['farms', 'all'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 500 }), staleTime: 60_000 });

export const useZones = (farmId?: number | null) =>
  useQuery({
    queryKey: ['zones', 'all', farmId ?? 'any'],
    queryFn: () => api.get<Paged<Zone>>('/api/zones', { farmId: farmId ?? undefined, pageSize: 500 }),
    staleTime: 60_000,
  });

export const useCrops = () =>
  useQuery({ queryKey: ['crops'], queryFn: () => api.get<Crop[]>('/api/crops'), staleTime: 5 * 60_000 });

export const useSeasons = (zoneId?: number) =>
  useQuery({
    queryKey: ['seasons', 'all', zoneId ?? 'any'],
    queryFn: () => api.get<Paged<PlantingSeason>>('/api/planting-seasons', { zoneId, pageSize: 500 }),
    staleTime: 60_000,
  });

export const useDevices = (filter: { farmId?: number; zoneId?: number }) =>
  useQuery({
    queryKey: ['devices', filter],
    queryFn: () => api.get<Paged<IotDevice>>('/api/iot-devices', { ...filter, pageSize: 500 }),
  });

export const useActuators = (zoneId: number) =>
  useQuery({
    queryKey: ['actuators', zoneId],
    queryFn: () => api.get<Paged<Actuator>>('/api/actuators', { zoneId, pageSize: 500 }),
  });

export const useUsers = (enabled: boolean) =>
  useQuery({
    queryKey: ['users', 'all'], enabled,
    queryFn: () => api.get<Paged<User>>('/api/users', { pageSize: 500 }),
    staleTime: 60_000,
  });

export const toOptions = <T,>(items: T[] | undefined, label: (t: T) => string, value: (t: T) => number) =>
  (items ?? []).map((t) => ({ value: String(value(t)), label: label(t) }));
