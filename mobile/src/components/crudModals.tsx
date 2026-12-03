import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { api } from '../api/client';
import type {
  Actuator, ActuatorType, Crop, DeviceCredentials, DeviceStatus, DeviceType, Farm, IotDevice, IrrigationSchedule,
  Paged, PlantingSeason, SeasonStatus, Zone, ZoneType,
} from '../api/types';
import { useI18n } from '../i18n';
import { getLabels } from '../utils/format';
import {
  ChipSelect, Field, FieldRow, FormModal, MultiChipSelect, SwitchField, confirmDelete, fromDateInput, isTime, notify,
  numStr, parseNum, toDateInput,
} from './form';
import { Button, T } from './ui';

type Done = () => void;

/** Lưu (POST/PUT) và xóa (DELETE) một bản ghi, kèm thông báo lỗi và hỏi xác nhận khi xóa. */
function useCrud<TBody>(opts: { create: string; item?: string; onDone: Done; onDeleted?: Done; label: string }) {
  const { t } = useI18n();
  const save = useMutation({
    mutationFn: (body: TBody) => (opts.item ? api.put(opts.item, body) : api.post(opts.create, body)),
    onSuccess: () => opts.onDone(),
    onError: (e) => notify(t('form.failed'), e.message),
  });
  const remove = useMutation({
    mutationFn: () => api.del(opts.item!),
    onSuccess: () => (opts.onDeleted ?? opts.onDone)(),
    onError: (e) => notify(t('form.deleteFailed'), e.message),
  });
  const askDelete = opts.item
    ? () => confirmDelete(t('form.deleteTitle', { name: opts.label }), t('form.deleteMsg'), t('common.delete'), t('common.cancel'), () => remove.mutate())
    : undefined;
  return { save, remove, askDelete, busy: save.isPending || remove.isPending };
}

// ------------------------------------------------------------------ Nông trại
export function FarmFormModal({ farm, onClose, onSaved, onDeleted }: { farm?: Farm; onClose: Done; onSaved: Done; onDeleted?: Done }) {
  const { t } = useI18n();
  const [name, setName] = useState(farm?.name ?? '');
  const [location, setLocation] = useState(farm?.location ?? '');
  const [area, setArea] = useState(numStr(farm?.areaM2));
  const [lat, setLat] = useState(numStr(farm?.latitude));
  const [lng, setLng] = useState(numStr(farm?.longitude));
  const crud = useCrud({
    create: '/api/farms', item: farm ? `/api/farms/${farm.id}` : undefined, label: farm?.name ?? '',
    onDone: () => { onSaved(); onClose(); }, onDeleted: () => { onDeleted?.(); onClose(); },
  });
  const valid = name.trim() && location.trim() && (parseNum(area) ?? 0) > 0;
  return (
    <FormModal
      title={farm ? t('farm.editTitle') : t('farm.addTitle')}
      onClose={onClose}
      canSubmit={!!valid}
      submitting={crud.busy}
      onDelete={farm ? () => confirmDelete(t('form.deleteTitle', { name: farm.name }), t('farm.deleteMsg'), t('common.delete'), t('common.cancel'), () => crud.remove.mutate()) : undefined}
      onSubmit={() => crud.save.mutate({
        name: name.trim(), location: location.trim(), areaM2: parseNum(area),
        latitude: parseNum(lat), longitude: parseNum(lng), userId: farm?.userId ?? null,
      })}
    >
      <Field label={t('farm.name')} value={name} onChange={setName} />
      <Field label={t('farm.location')} value={location} onChange={setLocation} />
      <Field label={t('farm.area')} value={area} onChange={setArea} keyboard="decimal-pad" />
      <FieldRow>
        <Field label={t('farm.lat')} value={lat} onChange={setLat} keyboard="numbers-and-punctuation" placeholder="10.762" />
        <Field label={t('farm.lng')} value={lng} onChange={setLng} keyboard="numbers-and-punctuation" placeholder="106.660" />
      </FieldRow>
      <T muted style={{ fontSize: 12 }}>{t('farm.coordsHint')}</T>
    </FormModal>
  );
}

// ------------------------------------------------------------------ Khu vực
const zoneTypes: ZoneType[] = ['OpenField', 'Greenhouse', 'Hydroponic', 'VerticalFarm'];

export function ZoneFormModal({ farmId, zone, onClose, onSaved, onDeleted }: {
  farmId: number; zone?: Zone; onClose: Done; onSaved: Done; onDeleted?: Done;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [name, setName] = useState(zone?.name ?? '');
  const [zoneType, setZoneType] = useState<ZoneType>(zone?.zoneType ?? 'Greenhouse');
  const [area, setArea] = useState(numStr(zone?.areaM2));
  const [soil, setSoil] = useState(zone?.soilType ?? '');
  const [active, setActive] = useState(zone?.isActive ?? true);
  const crud = useCrud({
    create: '/api/zones', item: zone ? `/api/zones/${zone.id}` : undefined, label: zone?.name ?? '',
    onDone: () => { onSaved(); onClose(); }, onDeleted: () => { onDeleted?.(); onClose(); },
  });
  const valid = name.trim() && (parseNum(area) ?? 0) > 0;
  return (
    <FormModal
      title={zone ? t('zone.editTitle') : t('zone.addTitle')}
      onClose={onClose}
      canSubmit={!!valid}
      submitting={crud.busy}
      onDelete={zone ? () => confirmDelete(t('form.deleteTitle', { name: zone.name }), t('zone.deleteMsg'), t('common.delete'), t('common.cancel'), () => crud.remove.mutate()) : undefined}
      onSubmit={() => crud.save.mutate({
        ...(zone ? { isActive: active } : { farmId }),
        name: name.trim(), zoneType, areaM2: parseNum(area), soilType: soil.trim() || null,
      })}
    >
      <Field label={t('zone.name')} value={name} onChange={setName} />
      <ChipSelect label={t('zone.type')} value={zoneType} onChange={setZoneType}
        options={zoneTypes.map((z) => ({ value: z, label: L.zoneTypeLabel[z] }))} />
      <Field label={t('zone.area')} value={area} onChange={setArea} keyboard="decimal-pad" />
      <Field label={t('zone.soil')} value={soil} onChange={setSoil} />
      {zone && <SwitchField label={t('zone.active')} value={active} onChange={setActive} />}
    </FormModal>
  );
}

// ------------------------------------------------------------------ Vụ mùa
export function SeasonFormModal({ season, onClose, onSaved, onDeleted }: {
  season?: PlantingSeason; onClose: Done; onSaved: Done; onDeleted?: Done;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const zones = useQuery({ queryKey: ['zones', 'all'], queryFn: () => api.get<Paged<Zone>>('/api/zones', { pageSize: 200 }), enabled: !season });
  const farms = useQuery({ queryKey: ['farms'], queryFn: () => api.get<Paged<Farm>>('/api/farms', { pageSize: 200 }), enabled: !season });
  const crops = useQuery({ queryKey: ['crops'], queryFn: () => api.get<Crop[]>('/api/crops'), enabled: !season });

  const [zoneId, setZoneId] = useState<number | null>(season?.zoneId ?? null);
  const [cropId, setCropId] = useState<number | null>(season?.cropId ?? null);
  const [code, setCode] = useState('');
  const [start, setStart] = useState(toDateInput(season?.startDate ?? new Date().toISOString()));
  const [expected, setExpected] = useState(toDateInput(season?.expectedHarvestDate));
  const [estYield, setEstYield] = useState(numStr(season?.estimatedYieldKg));
  const [status, setStatus] = useState<SeasonStatus>('Planned');
  const [notes, setNotes] = useState(season?.notes ?? '');

  const crud = useCrud({
    create: '/api/planting-seasons', item: season ? `/api/planting-seasons/${season.id}` : undefined, label: season?.seasonCode ?? '',
    onDone: () => { onSaved(); onClose(); }, onDeleted: () => { onDeleted?.(); onClose(); },
  });

  // Chỉ chọn được khu vực của nông trại mình được quản lý (Owner) hoặc mọi khu vực nếu là Admin/Manager.
  const manageable = new Set(farms.data?.items.filter((f) => !f.myRole || f.myRole === 'Owner').map((f) => f.id));
  const zoneOptions = (zones.data?.items ?? []).filter((z) => z.isActive && manageable.has(z.farmId));
  const farmName = (id: number) => farms.data?.items.find((f) => f.id === id)?.name ?? '';

  function submit() {
    const startIso = fromDateInput(start);
    const expectedIso = expected.trim() ? fromDateInput(expected) : null;
    if (!startIso || (expected.trim() && !expectedIso)) { notify(t('form.badDate')); return; }
    const common = { startDate: startIso, expectedHarvestDate: expectedIso, estimatedYieldKg: parseNum(estYield) ?? 0, notes: notes.trim() || null };
    crud.save.mutate(season ? common : { ...common, zoneId, cropId, seasonCode: code.trim() || null, status });
  }

  return (
    <FormModal
      title={season ? t('season.editTitle') : t('season.addTitle')}
      onClose={onClose}
      canSubmit={season ? !!start.trim() : !!(zoneId && cropId && start.trim())}
      submitting={crud.busy}
      onDelete={crud.askDelete}
      onSubmit={submit}
    >
      {!season && (
        <>
          {zones.isSuccess && zoneOptions.length === 0 ? <T muted small>{t('season.noZones')}</T> : (
            <ChipSelect label={t('season.zone')} value={zoneId} onChange={setZoneId}
              options={zoneOptions.map((z) => ({ value: z.id, label: `${z.name} · ${farmName(z.farmId)}` }))} />
          )}
          {crops.isSuccess && crops.data.length === 0 ? <T muted small>{t('season.noCrops')}</T> : (
            <ChipSelect label={t('season.crop')} value={cropId} onChange={(id) => {
              setCropId(id);
              const days = crops.data?.find((c) => c.id === id)?.growthDurationDays;
              const s = fromDateInput(start);
              if (days && s && !expected.trim()) setExpected(toDateInput(new Date(new Date(s).getTime() + days * 86_400_000).toISOString()));
            }} options={(crops.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
          )}
          <Field label={t('season.code')} value={code} onChange={setCode} autoCapitalize="characters" />
          <ChipSelect label={t('season.status')} value={status} onChange={setStatus}
            options={(['Planned', 'Growing'] as SeasonStatus[]).map((s) => ({ value: s, label: L.seasonStatusLabel[s] }))} />
        </>
      )}
      <Field label={t('season.start')} value={start} onChange={setStart} keyboard="numbers-and-punctuation" placeholder="2026-12-01" />
      <Field label={t('season.expected')} value={expected} onChange={setExpected} keyboard="numbers-and-punctuation" placeholder="2027-02-15" />
      <Field label={t('season.estYield')} value={estYield} onChange={setEstYield} keyboard="decimal-pad" />
      <Field label={t('common.notes')} value={notes} onChange={setNotes} multiline />
    </FormModal>
  );
}

const statuses: SeasonStatus[] = ['Planned', 'Growing', 'Harvesting', 'Completed', 'Failed'];

export function SeasonStatusModal({ season, onClose, onSaved }: { season: PlantingSeason; onClose: Done; onSaved: Done }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [status, setStatus] = useState<SeasonStatus>(season.status);
  const [actual, setActual] = useState(toDateInput(season.actualHarvestDate ?? new Date().toISOString()));
  const save = useMutation({
    mutationFn: (body: unknown) => api.patch(`/api/planting-seasons/${season.id}/status`, body),
    onSuccess: () => { notify(t('season.statusSaved')); onSaved(); onClose(); },
    onError: (e) => notify(t('form.failed'), e.message),
  });
  return (
    <FormModal
      title={t('season.changeStatus')}
      onClose={onClose}
      submitting={save.isPending}
      canSubmit={status !== season.status}
      onSubmit={() => {
        const actualIso = status === 'Completed' ? fromDateInput(actual) : null;
        if (status === 'Completed' && !actualIso) { notify(t('form.badDate')); return; }
        save.mutate({ status, actualHarvestDate: actualIso });
      }}
    >
      <ChipSelect value={status} onChange={setStatus} options={statuses.map((s) => ({ value: s, label: L.seasonStatusLabel[s] }))} />
      {status === 'Completed' && (
        <Field label={t('season.actualDate')} value={actual} onChange={setActual} keyboard="numbers-and-punctuation" />
      )}
    </FormModal>
  );
}

// ------------------------------------------------------------------ Thiết bị IoT
const deviceTypes: DeviceType[] = ['SensorStation', 'ActuatorController', 'Gateway'];
const deviceStatuses: DeviceStatus[] = ['Online', 'Offline', 'Maintenance', 'Error'];

/** Khóa API chỉ hiện một lần: hiện hộp thông báo kèm nút chia sẻ để chép sang thiết bị. */
function useShowKey() {
  const { t } = useI18n();
  return (cred: DeviceCredentials) => {
    const msg = t('device.keyMsg', { code: cred.device.deviceCode, key: cred.apiKey });
    notify(t('device.keyTitle'), msg);
    void Share.share({ message: `${cred.device.deviceCode}\n${cred.apiKey}` }).catch(() => {});
  };
}

export function DeviceFormModal({ zoneId, device, onClose, onSaved }: { zoneId: number; device?: IotDevice; onClose: Done; onSaved: Done }) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const showKey = useShowKey();
  const [code, setCode] = useState(device?.deviceCode ?? '');
  const [name, setName] = useState(device?.name ?? '');
  const [type, setType] = useState<DeviceType>(device?.deviceType ?? 'SensorStation');
  const [status, setStatus] = useState<DeviceStatus>(device?.status ?? 'Offline');
  const [ip, setIp] = useState(device?.ipAddress ?? '');
  const [fw, setFw] = useState(device?.firmwareVersion ?? '');

  const create = useMutation({
    mutationFn: (body: unknown) => api.post<DeviceCredentials>('/api/iot-devices', body),
    onSuccess: (cred) => { onSaved(); onClose(); showKey(cred); },
    onError: (e) => notify(t('form.failed'), e.message),
  });
  const crud = useCrud({
    create: '/api/iot-devices', item: device ? `/api/iot-devices/${device.id}` : undefined, label: device?.name ?? '',
    onDone: () => { onSaved(); onClose(); },
  });
  const regen = useMutation({
    mutationFn: () => api.post<DeviceCredentials>(`/api/iot-devices/${device!.id}/regenerate-key`),
    onSuccess: (cred) => showKey(cred),
    onError: (e) => notify(t('form.failed'), e.message),
  });

  const validCode = /^[A-Za-z0-9_.:-]+$/.test(code.trim());
  const common = { name: name.trim(), deviceType: type, ipAddress: ip.trim() || null, firmwareVersion: fw.trim() || null };
  return (
    <FormModal
      title={device ? t('device.editTitle') : t('device.addTitle')}
      onClose={onClose}
      canSubmit={!!name.trim() && (!!device || validCode)}
      submitting={crud.busy || create.isPending}
      onDelete={crud.askDelete}
      onSubmit={() => (device
        ? crud.save.mutate({ ...common, zoneId: device.zoneId, status })
        : create.mutate({ ...common, zoneId, deviceCode: code.trim() }))}
    >
      {device ? <T small muted>{device.deviceCode} · {t('device.codeHint')}</T> : (
        <Field label={t('device.code')} value={code} onChange={setCode} autoCapitalize="characters" placeholder="ESP32-ZONE-01" />
      )}
      <Field label={t('device.name')} value={name} onChange={setName} />
      <ChipSelect label={t('device.type')} value={type} onChange={setType}
        options={deviceTypes.map((d) => ({ value: d, label: L.deviceTypeLabel[d] }))} />
      {device && (
        <ChipSelect label={t('device.status')} value={status} onChange={setStatus}
          options={deviceStatuses.map((d) => ({ value: d, label: L.deviceStatusLabel[d] }))} />
      )}
      <FieldRow>
        <Field label={t('device.ip')} value={ip} onChange={setIp} keyboard="numbers-and-punctuation" autoCapitalize="none" />
        <Field label={t('device.fw')} value={fw} onChange={setFw} autoCapitalize="none" />
      </FieldRow>
      {device && (
        <Button small title={t('device.regen')} disabled={regen.isPending}
          onPress={() => confirmDelete(t('device.regen'), t('device.regenConfirm'), t('common.confirm'), t('common.cancel'), () => regen.mutate())} />
      )}
    </FormModal>
  );
}

// ------------------------------------------------------------------ Thiết bị điều khiển (relay)
const actuatorTypes: ActuatorType[] = ['WaterPump', 'DripValve', 'VentilationFan', 'ShadeCurtain', 'GrowLight', 'Heater', 'Mister'];

export function ActuatorFormModal({ devices, actuator, onClose, onSaved }: {
  devices: IotDevice[]; actuator?: Actuator; onClose: Done; onSaved: Done;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [deviceId, setDeviceId] = useState<number | null>(actuator?.iotDeviceId ?? devices[0]?.id ?? null);
  const [name, setName] = useState(actuator?.name ?? '');
  const [type, setType] = useState<ActuatorType>(actuator?.actuatorType ?? 'WaterPump');
  const [pin, setPin] = useState(numStr(actuator?.channelPin));
  const crud = useCrud({
    create: '/api/actuators', item: actuator ? `/api/actuators/${actuator.id}` : undefined, label: actuator?.name ?? '',
    onDone: () => { onSaved(); onClose(); },
  });
  const pinNum = parseNum(pin);
  const validPin = pinNum != null && Number.isInteger(pinNum) && pinNum >= 0 && pinNum <= 255;
  return (
    <FormModal
      title={actuator ? t('actuator.editTitle') : t('actuator.addTitle')}
      onClose={onClose}
      canSubmit={!!name.trim() && validPin && (!!actuator || !!deviceId)}
      submitting={crud.busy}
      onDelete={crud.askDelete}
      onSubmit={() => crud.save.mutate({
        ...(actuator ? {} : { iotDeviceId: deviceId }),
        name: name.trim(), actuatorType: type, channelPin: pinNum,
      })}
    >
      {!actuator && (devices.length === 0 ? <T muted small>{t('actuator.needDevice')}</T> : (
        <ChipSelect label={t('actuator.device')} value={deviceId} onChange={setDeviceId}
          options={devices.map((d) => ({ value: d.id, label: `${d.name} (${d.deviceCode})` }))} />
      ))}
      <Field label={t('actuator.name')} value={name} onChange={setName} />
      <ChipSelect label={t('actuator.type')} value={type} onChange={setType}
        options={actuatorTypes.map((a) => ({ value: a, label: L.actuatorLabel[a] }))} />
      <Field label={t('actuator.pin')} value={pin} onChange={setPin} keyboard="number-pad" />
    </FormModal>
  );
}

// ------------------------------------------------------------------ Lịch tưới
export function ScheduleFormModal({ zoneId, schedule, onClose, onSaved }: {
  zoneId: number; schedule?: IrrigationSchedule; onClose: Done; onSaved: Done;
}) {
  const { lang, t } = useI18n();
  const L = getLabels(lang);
  const [title, setTitle] = useState(schedule?.title ?? '');
  const [time, setTime] = useState(schedule?.startTime.slice(0, 5) ?? '06:00');
  const [duration, setDuration] = useState(numStr(schedule?.durationMinutes ?? 15));
  const [water, setWater] = useState(numStr(schedule?.waterVolumeLiters));
  const [days, setDays] = useState<number[]>(
    (schedule?.daysOfWeek ?? '1,2,3,4,5,6,7').split(',').map(Number).filter((d) => d >= 1 && d <= 7),
  );
  const [skipSoil, setSkipSoil] = useState(numStr(schedule?.skipIfSoilMoistureAbove));
  const [skipRain, setSkipRain] = useState(numStr(schedule?.skipIfRainMm));
  const [automated, setAutomated] = useState(schedule?.isAutomated ?? true);
  const [enabled, setEnabled] = useState(schedule?.isEnabled ?? true);
  const crud = useCrud({
    create: '/api/irrigation-schedules', item: schedule ? `/api/irrigation-schedules/${schedule.id}` : undefined, label: schedule?.title ?? '',
    onDone: () => { onSaved(); onClose(); },
  });
  const dur = parseNum(duration);
  return (
    <FormModal
      title={schedule ? t('schedule.editTitle') : t('schedule.addTitle')}
      onClose={onClose}
      canSubmit={!!title.trim() && dur != null && dur >= 1 && dur <= 1440 && days.length > 0}
      submitting={crud.busy}
      onDelete={crud.askDelete}
      onSubmit={() => {
        if (!isTime(time)) { notify(t('schedule.badTime')); return; }
        const [h, m] = time.trim().split(':');
        crud.save.mutate({
          zoneId, title: title.trim(), startTime: `${h.padStart(2, '0')}:${m}:00`, durationMinutes: Math.round(dur!),
          waterVolumeLiters: parseNum(water), daysOfWeek: [...days].sort().join(','),
          skipIfSoilMoistureAbove: parseNum(skipSoil), skipIfRainMm: parseNum(skipRain), isAutomated: automated,
          ...(schedule ? { isEnabled: enabled } : {}),
        });
      }}
    >
      <Field label={t('schedule.title')} value={title} onChange={setTitle} />
      <FieldRow>
        <Field label={t('schedule.time')} value={time} onChange={setTime} keyboard="numbers-and-punctuation" placeholder="06:30" />
        <Field label={t('schedule.duration')} value={duration} onChange={setDuration} keyboard="number-pad" />
      </FieldRow>
      <MultiChipSelect label={t('schedule.days')} values={days} onChange={setDays}
        options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: d, label: L.weekdayShort[d] }))} />
      <Field label={t('schedule.water')} value={water} onChange={setWater} keyboard="decimal-pad" />
      <FieldRow>
        <Field label={t('schedule.skipSoil')} value={skipSoil} onChange={setSkipSoil} keyboard="decimal-pad" />
        <Field label={t('schedule.skipRain')} value={skipRain} onChange={setSkipRain} keyboard="decimal-pad" />
      </FieldRow>
      <SwitchField label={t('schedule.automated')} value={automated} onChange={setAutomated} />
      {schedule && <SwitchField label={t('schedule.enabled')} value={enabled} onChange={setEnabled} />}
    </FormModal>
  );
}

// ------------------------------------------------------------------ Cây trồng
export function CropFormModal({ crop, onClose, onSaved }: { crop?: Crop; onClose: Done; onSaved: Done }) {
  const { t } = useI18n();
  const [name, setName] = useState(crop?.name ?? '');
  const [category, setCategory] = useState(crop?.category ?? '');
  // Cây mới: điền sẵn ngưỡng phổ biến giống bản web, để chỉ cần nhập tên là lưu được.
  const [tMin, setTMin] = useState(numStr(crop ? crop.optimalTempMin : 18));
  const [tMax, setTMax] = useState(numStr(crop ? crop.optimalTempMax : 28));
  const [hMin, setHMin] = useState(numStr(crop ? crop.optimalHumidityMin : 60));
  const [hMax, setHMax] = useState(numStr(crop ? crop.optimalHumidityMax : 80));
  const [sMin, setSMin] = useState(numStr(crop?.optimalSoilMoistureMin));
  const [sMax, setSMax] = useState(numStr(crop?.optimalSoilMoistureMax));
  const [pMin, setPMin] = useState(numStr(crop?.optimalPhMin));
  const [pMax, setPMax] = useState(numStr(crop?.optimalPhMax));
  const [days, setDays] = useState(numStr(crop?.growthDurationDays));
  const [description, setDescription] = useState(crop?.description ?? '');
  const crud = useCrud({
    create: '/api/crops', item: crop ? `/api/crops/${crop.id}` : undefined, label: crop?.name ?? '',
    onDone: () => { onSaved(); onClose(); },
  });
  const pairs: [number | null, number | null][] = [
    [parseNum(tMin), parseNum(tMax)], [parseNum(hMin), parseNum(hMax)], [parseNum(sMin), parseNum(sMax)], [parseNum(pMin), parseNum(pMax)],
  ];
  const required = name.trim() && pairs[0][0] != null && pairs[0][1] != null && pairs[1][0] != null && pairs[1][1] != null;
  return (
    <FormModal
      title={crop ? t('crop.editTitle') : t('crop.addTitle')}
      onClose={onClose}
      canSubmit={!!required}
      submitting={crud.busy}
      onDelete={crud.askDelete}
      onSubmit={() => {
        if (pairs.some(([a, b]) => a != null && b != null && a > b)) { notify(t('crop.rangeError')); return; }
        const d = parseNum(days);
        crud.save.mutate({
          name: name.trim(), category: category.trim() || null,
          optimalTempMin: pairs[0][0], optimalTempMax: pairs[0][1], optimalHumidityMin: pairs[1][0], optimalHumidityMax: pairs[1][1],
          optimalSoilMoistureMin: pairs[2][0], optimalSoilMoistureMax: pairs[2][1], optimalPhMin: pairs[3][0], optimalPhMax: pairs[3][1],
          growthDurationDays: d == null ? null : Math.round(d), description: description.trim() || null,
        });
      }}
    >
      <Field label={t('crop.name')} value={name} onChange={setName} />
      <Field label={t('crop.category')} value={category} onChange={setCategory} />
      <RangeFields label={t('crop.temp')} min={tMin} max={tMax} setMin={setTMin} setMax={setTMax} />
      <RangeFields label={t('crop.humidity')} min={hMin} max={hMax} setMin={setHMin} setMax={setHMax} />
      <RangeFields label={t('crop.soil')} min={sMin} max={sMax} setMin={setSMin} setMax={setSMax} />
      <RangeFields label={t('crop.ph')} min={pMin} max={pMax} setMin={setPMin} setMax={setPMax} />
      <Field label={t('crop.days')} value={days} onChange={setDays} keyboard="number-pad" />
      <Field label={t('crop.description')} value={description} onChange={setDescription} multiline />
    </FormModal>
  );
}

function RangeFields({ label, min, max, setMin, setMax }: {
  label: string; min: string; max: string; setMin: (v: string) => void; setMax: (v: string) => void;
}) {
  const { t } = useI18n();
  return (
    <View style={{ gap: 4 }}>
      <T small bold>{label}</T>
      <FieldRow>
        <Field label={t('form.minLabel')} value={min} onChange={setMin} keyboard="numbers-and-punctuation" />
        <Field label={t('form.maxLabel')} value={max} onChange={setMax} keyboard="numbers-and-punctuation" />
      </FieldRow>
    </View>
  );
}
