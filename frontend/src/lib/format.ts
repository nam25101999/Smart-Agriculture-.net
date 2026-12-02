import dayjs from 'dayjs';

export type FormatLang = 'vi' | 'en';

let currentLang: FormatLang = 'vi';
export function setFormatLang(lang: FormatLang) {
  currentLang = lang;
}
export function getFormatLang(): FormatLang {
  return currentLang;
}

const numberLocale = (lang: FormatLang = currentLang) => (lang === 'en' ? 'en-US' : 'vi-VN');

export const fmtNumber = (v?: number | null, digits = 0, lang: FormatLang = currentLang) =>
  v === undefined || v === null || Number.isNaN(v)
    ? '–'
    : v.toLocaleString(numberLocale(lang), { maximumFractionDigits: digits });

export const fmtMoney = (v?: number | null, lang: FormatLang = currentLang) =>
  v === undefined || v === null ? '–' : `${fmtNumber(v, 0, lang)} ₫`;

/** Rút gọn tiền: 2.400.000 → 2,4 tr (VI) / 2.4M (EN) */
export const fmtMoneyShort = (v: number, lang: FormatLang = currentLang) => {
  const abs = Math.abs(v);
  if (lang === 'en') {
    if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1, lang)}B`;
    if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1, lang)}M`;
    if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0, lang)}K`;
    return fmtNumber(v, 0, lang);
  }
  if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1, lang)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1, lang)} tr`;
  if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0, lang)}k`;
  return fmtNumber(v, 0, lang);
};

export const fmtDate = (iso?: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '–');
export const fmtDateTime = (iso?: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY HH:mm') : '–');
export const fmtTime = (iso: string) => dayjs(iso).format('HH:mm');
export const timeAgo = (iso?: string | null) => (iso ? dayjs(iso).fromNow() : '–');
export const fmtBytes = (b: number) =>
  b >= 1048576 ? `${fmtNumber(b / 1048576, 1)} MB` : `${fmtNumber(b / 1024, 0)} KB`;

/** "2026-12-01" (giờ địa phương) → ISO UTC lúc 00:00 địa phương */
export const dateToIso = (d?: string | null) => (d ? dayjs(d).toISOString() : null);
/** ISO → "YYYY-MM-DD" cho DateInput */
export const isoToDate = (iso?: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : null);

type Options = { value: string; label: string }[];
const opts = (map: Record<string, string>): Options => Object.entries(map).map(([value, label]) => ({ value, label }));

const viMaps = {
  roleLabel: { Admin: 'Quản trị', Manager: 'Quản lý', Farmer: 'Nông dân' } as Record<string, string>,
  farmRoleLabel: { Owner: 'Đồng chủ trại', Worker: 'Nhân công / Kỹ thuật', Viewer: 'Chỉ xem' } as Record<string, string>,
  severityLabel: { Info: 'Thông tin', Warning: 'Cảnh báo', Critical: 'Khẩn cấp' } as Record<string, string>,
  seasonStatusLabel: {
    Planned: 'Kế hoạch', Growing: 'Đang sinh trưởng', Harvesting: 'Đang thu hoạch', Completed: 'Hoàn thành', Failed: 'Thất bại',
  } as Record<string, string>,
  zoneTypeLabel: {
    OpenField: 'Ngoài trời', Greenhouse: 'Nhà kính', Hydroponic: 'Thủy canh', VerticalFarm: 'Canh tác thẳng đứng',
  } as Record<string, string>,
  actuatorLabel: {
    WaterPump: 'Máy bơm', DripValve: 'Van nhỏ giọt', VentilationFan: 'Quạt thông gió', ShadeCurtain: 'Rèm che nắng',
    GrowLight: 'Đèn quang hợp', Heater: 'Máy sưởi', Mister: 'Phun sương',
  } as Record<string, string>,
  deviceTypeLabel: { SensorStation: 'Trạm cảm biến', ActuatorController: 'Bộ điều khiển', Gateway: 'Gateway' } as Record<string, string>,
  deviceStatusLabel: { Online: 'Trực tuyến', Offline: 'Mất kết nối', Maintenance: 'Bảo trì', Error: 'Lỗi' } as Record<string, string>,
  activityLabel: {
    Fertilizing: 'Bón phân', PestControl: 'Phun thuốc BVTV', Pruning: 'Tỉa cành', Weeding: 'Làm cỏ',
    Seeding: 'Gieo hạt / trồng cây con', SoilPreparation: 'Làm đất', Inspection: 'Kiểm tra đồng ruộng', Other: 'Khác',
  } as Record<string, string>,
  sourceLabel: { Manual: 'Thủ công', Schedule: 'Theo lịch', Automation: 'Luật tự động', AutoOff: 'Tự tắt', Device: 'Thiết bị' } as Record<string, string>,
  operatorLabel: { GreaterThan: '>', GreaterThanOrEqual: '≥', LessThan: '<', LessThanOrEqual: '≤' } as Record<string, string>,
  operatorLongLabel: { GreaterThan: 'lớn hơn (>)', GreaterThanOrEqual: 'từ (≥)', LessThan: 'nhỏ hơn (<)', LessThanOrEqual: 'tới (≤)' } as Record<string, string>,
  metricLabel: {
    Temperature: { label: 'Nhiệt độ', unit: '°C' },
    Humidity: { label: 'Độ ẩm không khí', unit: '%' },
    SoilMoisture: { label: 'Độ ẩm đất', unit: '%' },
    SoilPh: { label: 'pH đất', unit: '' },
    LightLux: { label: 'Ánh sáng', unit: 'lux' },
    Co2Ppm: { label: 'CO₂', unit: 'ppm' },
  } as Record<string, { label: string; unit: string }>,
  weekdayOptions: [
    { value: '1', label: 'T2' }, { value: '2', label: 'T3' }, { value: '3', label: 'T4' }, { value: '4', label: 'T5' },
    { value: '5', label: 'T6' }, { value: '6', label: 'T7' }, { value: '7', label: 'CN' },
  ],
  dailyLabel: 'Hằng ngày',
};

const enMaps = {
  roleLabel: { Admin: 'Admin', Manager: 'Manager', Farmer: 'Farmer' } as Record<string, string>,
  farmRoleLabel: { Owner: 'Co-owner', Worker: 'Worker / Tech', Viewer: 'Viewer' } as Record<string, string>,
  severityLabel: { Info: 'Info', Warning: 'Warning', Critical: 'Critical' } as Record<string, string>,
  seasonStatusLabel: {
    Planned: 'Planned', Growing: 'Growing', Harvesting: 'Harvesting', Completed: 'Completed', Failed: 'Failed',
  } as Record<string, string>,
  zoneTypeLabel: {
    OpenField: 'Open Field', Greenhouse: 'Greenhouse', Hydroponic: 'Hydroponic', VerticalFarm: 'Vertical Farm',
  } as Record<string, string>,
  actuatorLabel: {
    WaterPump: 'Water Pump', DripValve: 'Drip Valve', VentilationFan: 'Ventilation Fan', ShadeCurtain: 'Shade Curtain',
    GrowLight: 'Grow Light', Heater: 'Heater', Mister: 'Mister',
  } as Record<string, string>,
  deviceTypeLabel: { SensorStation: 'Sensor Station', ActuatorController: 'Controller', Gateway: 'Gateway' } as Record<string, string>,
  deviceStatusLabel: { Online: 'Online', Offline: 'Offline', Maintenance: 'Maintenance', Error: 'Error' } as Record<string, string>,
  activityLabel: {
    Fertilizing: 'Fertilizing', PestControl: 'Pest Control', Pruning: 'Pruning', Weeding: 'Weeding',
    Seeding: 'Seeding / Planting', SoilPreparation: 'Soil Prep', Inspection: 'Field Inspection', Other: 'Other',
  } as Record<string, string>,
  sourceLabel: { Manual: 'Manual', Schedule: 'Scheduled', Automation: 'Automation', AutoOff: 'Auto-off', Device: 'Device' } as Record<string, string>,
  operatorLabel: { GreaterThan: '>', GreaterThanOrEqual: '≥', LessThan: '<', LessThanOrEqual: '≤' } as Record<string, string>,
  operatorLongLabel: { GreaterThan: 'greater than (>)', GreaterThanOrEqual: 'at least (≥)', LessThan: 'less than (<)', LessThanOrEqual: 'at most (≤)' } as Record<string, string>,
  metricLabel: {
    Temperature: { label: 'Temperature', unit: '°C' },
    Humidity: { label: 'Air humidity', unit: '%' },
    SoilMoisture: { label: 'Soil moisture', unit: '%' },
    SoilPh: { label: 'Soil pH', unit: '' },
    LightLux: { label: 'Light', unit: 'lux' },
    Co2Ppm: { label: 'CO₂', unit: 'ppm' },
  } as Record<string, { label: string; unit: string }>,
  weekdayOptions: [
    { value: '1', label: 'Mon' }, { value: '2', label: 'Tue' }, { value: '3', label: 'Wed' }, { value: '4', label: 'Thu' },
    { value: '5', label: 'Fri' }, { value: '6', label: 'Sat' }, { value: '7', label: 'Sun' },
  ],
  dailyLabel: 'Daily',
};

function buildLabels(lang: FormatLang) {
  const m = lang === 'en' ? enMaps : viMaps;
  return {
    ...m,
    roleOptions: opts(m.roleLabel),
    farmRoleOptions: opts(m.farmRoleLabel),
    severityOptions: opts(m.severityLabel),
    zoneTypeOptions: opts(m.zoneTypeLabel),
    actuatorOptions: opts(m.actuatorLabel),
    deviceTypeOptions: opts(m.deviceTypeLabel),
    deviceStatusOptions: opts(m.deviceStatusLabel),
    activityOptions: opts(m.activityLabel),
    seasonStatusOptions: opts(m.seasonStatusLabel),
    operatorOptions: opts(m.operatorLongLabel),
    metricOptions: Object.entries(m.metricLabel).map(([value, x]) => ({ value, label: `${x.label}${x.unit ? ` (${x.unit})` : ''}` })),
  };
}

const cached = { vi: buildLabels('vi'), en: buildLabels('en') };
export const getLabels = (lang: FormatLang = currentLang) => cached[lang];

export const farmRoleColor: Record<string, string> = { Owner: 'leaf', Worker: 'blue', Viewer: 'gray' };
export const severityColor: Record<string, string> = { Info: 'blue', Warning: 'orange', Critical: 'red' };
export const seasonStatusColor: Record<string, string> = { Planned: 'gray', Growing: 'green', Harvesting: 'yellow', Completed: 'blue', Failed: 'red' };
export const deviceStatusColor: Record<string, string> = { Online: 'green', Offline: 'gray', Maintenance: 'yellow', Error: 'red' };

export const daysLabel = (days: string, lang: FormatLang = currentLang) => {
  const l = getLabels(lang);
  const list = days.split(',').map((d) => d.trim()).filter(Boolean);
  if (list.length === 7) return l.dailyLabel;
  return list.map((d) => l.weekdayOptions.find((w) => w.value === d)?.label ?? d).join(', ');
};
