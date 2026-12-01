import dayjs from 'dayjs';

const vi = 'vi-VN';

export const fmtNumber = (v?: number | null, digits = 0) =>
  v === undefined || v === null || Number.isNaN(v) ? '–' : v.toLocaleString(vi, { maximumFractionDigits: digits });

export const fmtMoney = (v?: number | null) => (v === undefined || v === null ? '–' : `${fmtNumber(v)} ₫`);

/** Rút gọn tiền: 2.400.000 → 2,4 tr */
export const fmtMoneyShort = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1)} tr`;
  if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0)}k`;
  return fmtNumber(v);
};

export const fmtDate = (iso?: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '–');
export const fmtDateTime = (iso?: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY HH:mm') : '–');
export const fmtTime = (iso: string) => dayjs(iso).format('HH:mm');
export const timeAgo = (iso?: string | null) => (iso ? dayjs(iso).fromNow() : '–');
export const fmtBytes = (b: number) => (b >= 1048576 ? `${fmtNumber(b / 1048576, 1)} MB` : `${fmtNumber(b / 1024, 0)} KB`);

/** "2026-12-01" (giờ địa phương) → ISO UTC lúc 00:00 địa phương; giữ giờ hiện tại nếu là hôm nay */
export const dateToIso = (d?: string | null) => (d ? dayjs(d).toISOString() : null);
/** ISO → "YYYY-MM-DD" cho DateInput */
export const isoToDate = (iso?: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : null);

type Options = { value: string; label: string }[];
const opts = (map: Record<string, string>): Options => Object.entries(map).map(([value, label]) => ({ value, label }));

export const roleLabel: Record<string, string> = { Admin: 'Quản trị', Manager: 'Quản lý', Farmer: 'Nông dân' };
export const severityLabel: Record<string, string> = { Info: 'Thông tin', Warning: 'Cảnh báo', Critical: 'Khẩn cấp' };
export const severityColor: Record<string, string> = { Info: 'blue', Warning: 'orange', Critical: 'red' };
export const seasonStatusLabel: Record<string, string> = {
  Planned: 'Kế hoạch', Growing: 'Đang sinh trưởng', Harvesting: 'Đang thu hoạch', Completed: 'Hoàn thành', Failed: 'Thất bại',
};
export const seasonStatusColor: Record<string, string> = { Planned: 'gray', Growing: 'green', Harvesting: 'yellow', Completed: 'blue', Failed: 'red' };
export const zoneTypeLabel: Record<string, string> = {
  OpenField: 'Ngoài trời', Greenhouse: 'Nhà kính', Hydroponic: 'Thủy canh', VerticalFarm: 'Canh tác thẳng đứng',
};
export const actuatorLabel: Record<string, string> = {
  WaterPump: 'Máy bơm', DripValve: 'Van nhỏ giọt', VentilationFan: 'Quạt thông gió', ShadeCurtain: 'Rèm che nắng',
  GrowLight: 'Đèn quang hợp', Heater: 'Máy sưởi', Mister: 'Phun sương',
};
export const deviceTypeLabel: Record<string, string> = { SensorStation: 'Trạm cảm biến', ActuatorController: 'Bộ điều khiển', Gateway: 'Gateway' };
export const deviceStatusLabel: Record<string, string> = { Online: 'Trực tuyến', Offline: 'Mất kết nối', Maintenance: 'Bảo trì', Error: 'Lỗi' };
export const deviceStatusColor: Record<string, string> = { Online: 'green', Offline: 'gray', Maintenance: 'yellow', Error: 'red' };
export const activityLabel: Record<string, string> = {
  Fertilizing: 'Bón phân', PestControl: 'Phun thuốc BVTV', Pruning: 'Tỉa cành', Weeding: 'Làm cỏ',
  Seeding: 'Gieo hạt / trồng cây con', SoilPreparation: 'Làm đất', Inspection: 'Kiểm tra đồng ruộng', Other: 'Khác',
};
export const sourceLabel: Record<string, string> = { Manual: 'Thủ công', Schedule: 'Theo lịch', Automation: 'Luật tự động', AutoOff: 'Tự tắt', Device: 'Thiết bị' };
export const operatorLabel: Record<string, string> = { GreaterThan: '>', GreaterThanOrEqual: '≥', LessThan: '<', LessThanOrEqual: '≤' };

export const metricLabel: Record<string, { label: string; unit: string }> = {
  Temperature: { label: 'Nhiệt độ', unit: '°C' },
  Humidity: { label: 'Độ ẩm không khí', unit: '%' },
  SoilMoisture: { label: 'Độ ẩm đất', unit: '%' },
  SoilPh: { label: 'pH đất', unit: '' },
  LightLux: { label: 'Ánh sáng', unit: 'lux' },
  Co2Ppm: { label: 'CO₂', unit: 'ppm' },
};

export const roleOptions = opts(roleLabel);
export const severityOptions = opts(severityLabel);
export const zoneTypeOptions = opts(zoneTypeLabel);
export const actuatorOptions = opts(actuatorLabel);
export const deviceTypeOptions = opts(deviceTypeLabel);
export const deviceStatusOptions = opts(deviceStatusLabel);
export const activityOptions = opts(activityLabel);
export const seasonStatusOptions = opts(seasonStatusLabel);
export const operatorOptions = opts({ GreaterThan: 'lớn hơn (>)', GreaterThanOrEqual: 'từ (≥)', LessThan: 'nhỏ hơn (<)', LessThanOrEqual: 'tới (≤)' });
export const metricOptions = Object.entries(metricLabel).map(([value, m]) => ({ value, label: `${m.label}${m.unit ? ` (${m.unit})` : ''}` }));

export const weekdayOptions = [
  { value: '1', label: 'T2' }, { value: '2', label: 'T3' }, { value: '3', label: 'T4' }, { value: '4', label: 'T5' },
  { value: '5', label: 'T6' }, { value: '6', label: 'T7' }, { value: '7', label: 'CN' },
];
export const daysLabel = (days: string) => {
  const list = days.split(',').map((d) => d.trim()).filter(Boolean);
  if (list.length === 7) return 'Hằng ngày';
  return list.map((d) => weekdayOptions.find((w) => w.value === d)?.label ?? d).join(', ');
};
