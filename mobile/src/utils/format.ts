export type FormatLang = 'vi' | 'en';

let currentLang: FormatLang = 'vi';
export const setFormatLang = (lang: FormatLang) => { currentLang = lang; };
export const getFormatLang = () => currentLang;
const locale = () => (currentLang === 'en' ? 'en-US' : 'vi-VN');

export const fmtNumber = (v?: number | null, digits = 0) =>
  v === undefined || v === null ? '–' : v.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export const fmtMoney = (v?: number | null) => (v === undefined || v === null ? '–' : `${fmtNumber(v)} ₫`);

export const fmtMoneyShort = (v: number) => {
  const abs = Math.abs(v);
  if (currentLang === 'en') {
    if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1)}B`;
    if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1)}M`;
    if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0)}K`;
    return fmtNumber(v);
  }
  if (abs >= 1e9) return `${fmtNumber(v / 1e9, 1)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(v / 1e6, 1)} tr`;
  if (abs >= 1e3) return `${fmtNumber(v / 1e3, 0)} k`;
  return fmtNumber(v);
};

export const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(locale()) : '–');

export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '–';

export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (currentLang === 'en') {
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  return `${Math.floor(s / 86400)} ngày trước`;
}

export function getLabels(lang: FormatLang) {
  const en = lang === 'en';
  const severityLabel: Record<string, string> = en
    ? { Info: 'Info', Warning: 'Warning', Critical: 'Critical' }
    : { Info: 'Thông tin', Warning: 'Cảnh báo', Critical: 'Khẩn cấp' };

  const seasonStatusLabel: Record<string, string> = en
    ? { Planned: 'Planned', Growing: 'Growing', Harvesting: 'Harvesting', Completed: 'Completed', Failed: 'Failed' }
    : { Planned: 'Kế hoạch', Growing: 'Đang sinh trưởng', Harvesting: 'Đang thu hoạch', Completed: 'Hoàn thành', Failed: 'Thất bại' };

  const zoneTypeLabel: Record<string, string> = en
    ? { OpenField: 'Open field', Greenhouse: 'Greenhouse', Hydroponic: 'Hydroponic', VerticalFarm: 'Vertical farm' }
    : { OpenField: 'Ngoài trời', Greenhouse: 'Nhà kính', Hydroponic: 'Thủy canh', VerticalFarm: 'Thẳng đứng' };

  const actuatorLabel: Record<string, string> = en
    ? {
        WaterPump: 'Water pump', DripValve: 'Drip valve', VentilationFan: 'Ventilation fan',
        ShadeCurtain: 'Shade curtain', GrowLight: 'Grow light', Heater: 'Heater', Mister: 'Mister',
      }
    : {
        WaterPump: 'Máy bơm', DripValve: 'Van nhỏ giọt', VentilationFan: 'Quạt thông gió',
        ShadeCurtain: 'Rèm che', GrowLight: 'Đèn quang hợp', Heater: 'Máy sưởi', Mister: 'Phun sương',
      };

  const metricLabel: Record<string, { label: string; unit: string }> = en
    ? {
        Temperature: { label: 'Temperature', unit: '°C' },
        Humidity: { label: 'Air humidity', unit: '%' },
        SoilMoisture: { label: 'Soil moisture', unit: '%' },
        SoilPh: { label: 'Soil pH', unit: '' },
        LightLux: { label: 'Light', unit: 'lux' },
        Co2Ppm: { label: 'CO₂', unit: 'ppm' },
      }
    : {
        Temperature: { label: 'Nhiệt độ', unit: '°C' },
        Humidity: { label: 'Độ ẩm KK', unit: '%' },
        SoilMoisture: { label: 'Độ ẩm đất', unit: '%' },
        SoilPh: { label: 'pH đất', unit: '' },
        LightLux: { label: 'Ánh sáng', unit: 'lux' },
        Co2Ppm: { label: 'CO₂', unit: 'ppm' },
      };

  const roleLabel: Record<string, string> = en
    ? { Admin: 'Admin', Manager: 'Manager', Farmer: 'Farmer' }
    : { Admin: 'Quản trị', Manager: 'Quản lý', Farmer: 'Nông dân' };

  const farmRoleLabel: Record<string, string> = en
    ? { Owner: 'Co-owner', Worker: 'Worker / Tech', Viewer: 'Viewer' }
    : { Owner: 'Đồng chủ trại', Worker: 'Nhân công / Kỹ thuật', Viewer: 'Chỉ xem' };

  const activityLabel: Record<string, string> = en
    ? {
        Fertilizing: 'Fertilizing', PestControl: 'Pest control', Pruning: 'Pruning', Weeding: 'Weeding',
        Seeding: 'Seeding', SoilPreparation: 'Soil prep', Inspection: 'Inspection', Other: 'Other',
      }
    : {
        Fertilizing: 'Bón phân', PestControl: 'Phun thuốc / BVTV', Pruning: 'Tỉa cành', Weeding: 'Làm cỏ',
        Seeding: 'Gieo / trồng', SoilPreparation: 'Làm đất', Inspection: 'Kiểm tra vườn', Other: 'Khác',
      };

  const deviceTypeLabel: Record<string, string> = en
    ? { SensorStation: 'Sensor station', ActuatorController: 'Actuator controller', Gateway: 'Gateway' }
    : { SensorStation: 'Trạm cảm biến', ActuatorController: 'Bộ điều khiển', Gateway: 'Gateway' };

  const deviceStatusLabel: Record<string, string> = en
    ? { Online: 'Online', Offline: 'Offline', Maintenance: 'Maintenance', Error: 'Error' }
    : { Online: 'Trực tuyến', Offline: 'Mất kết nối', Maintenance: 'Bảo trì', Error: 'Lỗi' };

  /** 1 = Thứ Hai … 7 = Chủ Nhật, giống backend. */
  const weekdayShort: Record<number, string> = en
    ? { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' }
    : { 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 7: 'CN' };

  return {
    severityLabel, seasonStatusLabel, zoneTypeLabel, actuatorLabel, metricLabel, roleLabel, farmRoleLabel, activityLabel,
    deviceTypeLabel, deviceStatusLabel, weekdayShort,
  };
}

export const daysLabel = (days: string) => {
  const names = currentLang === 'en' ? ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const list = days.split(',').map((d) => Number(d.trim())).filter((d) => d >= 1 && d <= 7);
  if (list.length === 7) return currentLang === 'en' ? 'Daily' : 'Hằng ngày';
  return list.map((d) => names[d]).join(', ');
};
