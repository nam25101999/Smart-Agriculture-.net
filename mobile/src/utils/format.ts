// Bản sao từ frontend/src/utils/format.ts
const vi = 'vi-VN';

export const fmtNumber = (v?: number | null, digits = 0) =>
  v === undefined || v === null ? '–' : v.toLocaleString(vi, { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export const fmtMoney = (v?: number | null) => (v === undefined || v === null ? '–' : `${fmtNumber(v)} đ`);

/** Rút gọn tiền: 2.400.000 → 2,4 tr */
export const fmtMoneyShort = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1)} tr`;
  if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0)} k`;
  return fmtNumber(v);
};

export const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(vi) : '–');

export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(vi, { dateStyle: 'short', timeStyle: 'short' }) : '–';

export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(vi, { hour: '2-digit', minute: '2-digit' });

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  return `${Math.floor(s / 86400)} ngày trước`;
}

export const severityLabel: Record<string, string> = { Info: 'Thông tin', Warning: 'Cảnh báo', Critical: 'Khẩn cấp' };

export const seasonStatusLabel: Record<string, string> = {
  Planned: 'Kế hoạch', Growing: 'Đang sinh trưởng', Harvesting: 'Đang thu hoạch', Completed: 'Hoàn thành', Failed: 'Thất bại',
};

export const zoneTypeLabel: Record<string, string> = {
  OpenField: 'Ngoài trời', Greenhouse: 'Nhà kính', Hydroponic: 'Thủy canh', VerticalFarm: 'Thẳng đứng',
};

export const actuatorLabel: Record<string, string> = {
  WaterPump: 'Máy bơm', DripValve: 'Van nhỏ giọt', VentilationFan: 'Quạt thông gió', ShadeCurtain: 'Rèm che',
  GrowLight: 'Đèn quang hợp', Heater: 'Máy sưởi', Mister: 'Phun sương',
};

export const metricLabel: Record<string, { label: string; unit: string }> = {
  Temperature: { label: 'Nhiệt độ', unit: '°C' },
  Humidity: { label: 'Độ ẩm KK', unit: '%' },
  SoilMoisture: { label: 'Độ ẩm đất', unit: '%' },
  SoilPh: { label: 'pH đất', unit: '' },
  LightLux: { label: 'Ánh sáng', unit: 'lux' },
  Co2Ppm: { label: 'CO₂', unit: 'ppm' },
};

export const roleLabel: Record<string, string> = { Admin: 'Quản trị', Manager: 'Quản lý', Farmer: 'Nông dân' };

export const daysLabel = (days: string) => {
  const names = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const list = days.split(',').map((d) => Number(d.trim())).filter((d) => d >= 1 && d <= 7);
  return list.length === 7 ? 'Hằng ngày' : list.map((d) => names[d]).join(', ');
};
