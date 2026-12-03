import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { getFormatLang, setFormatLang } from './utils/format';

export type Lang = 'vi' | 'en';

const LANG_KEY = 'smartfarm.lang';
const store = Platform.OS === 'web'
  ? {
      getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
      setItemAsync: async (k: string, v: string) => { globalThis.localStorage?.setItem(k, v); },
    }
  : SecureStore;

const vi = {
  // Common
  'common.tagline': 'Nông nghiệp thông minh',
  'common.save': 'Lưu',
  'common.cancel': 'Hủy',
  'common.confirm': 'Xác nhận',
  'common.delete': 'Xóa',
  'common.add': 'Thêm',
  'common.close': 'Đóng',
  'common.all': 'Tất cả',
  'common.hidden': 'Ẩn',
  'common.ownerOnly': 'Chỉ chủ trại',
  'common.loading': 'Đang tải…',
  'common.days': 'ngày',
  'common.minutes': 'phút',
  'common.liters': 'lít',
  'common.notes': 'Ghi chú',
  'common.you': 'Bạn',
  'common.saved': 'Đã lưu',
  'common.deleted': 'Đã xóa',

  // Tabs & Navigation
  'tab.overview': 'Tổng quan',
  'tab.farms': 'Nông trại',
  'tab.seasons': 'Vụ mùa',
  'tab.alerts': 'Cảnh báo',
  'tab.account': 'Tài khoản',
  'nav.back': 'Quay lại',
  'nav.members': 'Thành viên',
  'nav.seasonDetail': 'Chi tiết vụ mùa',

  // Auth / Login / Register
  'auth.serverUrl': 'Địa chỉ máy chủ',
  'auth.email': 'Email',
  'auth.password': 'Mật khẩu',
  'auth.fullName': 'Họ và tên',
  'auth.phone': 'Số điện thoại (tùy chọn)',
  'auth.login': 'Đăng nhập',
  'auth.loggingIn': 'Đang đăng nhập…',
  'auth.register': 'Đăng ký',
  'auth.registering': 'Đang tạo tài khoản…',
  'auth.noAccount': 'Chưa có tài khoản? Đăng ký miễn phí',
  'auth.hasAccount': 'Đã có tài khoản? Đăng nhập',
  'auth.registerHint': 'Tài khoản mới có quyền Nông dân và tạo nông trại riêng ngay.',
  'auth.logout': 'Đăng xuất',
  'auth.logoutTitle': 'Đăng xuất',
  'auth.logoutConfirm': 'Bạn chắc chắn muốn đăng xuất?',

  // Dashboard
  'dash.summary': '{f} nông trại · {z} khu vực · {a} m²',
  'dash.online': 'Thiết bị online',
  'dash.alerts': 'Cảnh báo',
  'dash.criticalCount': '{n} khẩn cấp',
  'dash.none': 'Không có',
  'dash.running': 'Đang chạy',
  'dash.actuatorsHint': 'bơm, van, quạt…',
  'dash.waterToday': 'Tưới hôm nay',
  'dash.runsCount': '{n} lần',
  'dash.harvestMonth': 'Thu hoạch tháng',
  'dash.profitMonth': 'Lợi nhuận tháng',
  'dash.recentAlerts': 'Cảnh báo gần đây',
  'dash.noAlerts': 'Không có cảnh báo 🎉',
  'dash.upcomingHarvests': 'Sắp thu hoạch',
  'dash.noActiveSeasons': 'Chưa có vụ đang trồng',
  'dash.daysLeft': 'còn {n} ngày',
  'dash.dueToday': 'đã đến hạn',
  'dash.expected': 'Dự kiến {d}',

  // Farms & Members
  'farms.empty': 'Chưa có nông trại',
  'farms.noCoords': 'Nông trại chưa có tọa độ – thêm trên web để xem dự báo.',
  'farms.weather': 'Thời tiết',
  'farms.rain24h': 'Mưa 24h: {v} mm',
  'farms.humidity': 'Độ ẩm {v}%',
  'farms.zones': 'Khu vực canh tác',
  'farms.noZones': 'Chưa có khu vực',
  'farms.alertsCount': '{n} cảnh báo',
  'farms.notPlanted': 'Chưa trồng',
  'farms.revenue': 'Doanh thu',
  'farms.harvest': 'Sản lượng',
  'farms.membersBtn': 'Thành viên',
  'farms.seasonsBtn': 'Vụ mùa',
  'members.title': 'Thành viên nông trại',
  'members.guide': 'Đồng chủ trại xem/sửa tài chính & thiết bị; Nhân công vận hành & ghi sản lượng (ẩn đơn giá/chi phí); Chỉ xem chỉ theo dõi.',
  'members.inviteTitle': 'Mời thành viên theo email',
  'members.emailPlaceholder': 'vd. nhancong@nongtrai.vn',
  'members.roleLabel': 'Quyền trong nông trại',
  'members.addBtn': 'Thêm thành viên',
  'members.empty': 'Chưa có thành viên',
  'members.primaryOwner': 'Chủ gốc',
  'members.added': 'Đã thêm {name}',
  'members.roleUpdated': 'Đã cập nhật quyền',
  'members.removed': 'Đã gỡ thành viên',
  'members.left': 'Bạn đã rời khỏi nông trại',
  'members.leaveBtn': 'Rời nông trại',
  'members.leaveConfirm': 'Bạn sẽ không còn quyền truy cập “{name}”.',
  'members.removeConfirm': 'Gỡ {name} khỏi nông trại?',

  // Zone
  'zone.conditions': 'Điều kiện hiện tại',
  'zone.noReadings': 'Chưa có số liệu',
  'zone.high': 'Cao',
  'zone.low': 'Thấp',
  'zone.optimal': 'Tối ưu',
  'zone.actuators': 'Thiết bị điều khiển',
  'zone.noActuators': 'Chưa có thiết bị',
  'zone.irrigateNow': '💧 Tưới ngay',
  'zone.irrigatePrompt': 'Bật toàn bộ máy bơm và van tưới của khu vực trong:',
  'zone.irrigateMin': '{m} phút',
  'zone.irrigateStarted': 'Đã bắt đầu tưới',
  'zone.irrigateStartedDesc': 'Bơm và van sẽ tự tắt sau {m} phút.',
  'zone.irrigateFailed': 'Không tưới được',
  'zone.controlFailed': 'Không điều khiển được',
  'zone.controlReason': 'Điều khiển từ app',
  'zone.offAt': 'tắt lúc {t}',
  'zone.running': 'Đang chạy',
  'zone.schedules': 'Lịch tưới',
  'zone.noSchedules': 'Chưa có lịch tưới',
  'zone.skipRain': 'hoãn nếu mưa ≥ {v} mm',
  'zone.photos': 'Ảnh khu vực',
  'zone.noPhotos': 'Chưa có ảnh',
  'zone.takePhoto': '📷 Chụp',
  'zone.pickPhoto': '🖼 Chọn',
  'zone.photoUploaded': 'Đã tải ảnh lên',
  'zone.photoFailed': 'Không tải được ảnh',
  'zone.permRequired': 'Cần quyền truy cập',
  'zone.permCamera': 'Hãy cho phép dùng camera.',
  'zone.permGallery': 'Hãy cho phép truy cập thư viện ảnh.',
  'zone.viewerHint': 'Quyền Chỉ xem: không thể bật/tắt thiết bị, tưới hoặc tải ảnh lên.',

  // Seasons, Activities, Harvests, QR
  'seasons.empty': 'Chưa có vụ mùa',
  'seasons.yieldLabel': 'Sản lượng',
  'seasons.estSuffix': 'dự kiến',
  'seasons.revenue': 'Doanh thu',
  'seasons.cost': 'Chi phí',
  'seasons.profit': 'Lợi nhuận',
  'seasons.lockedNotice': 'Vụ mùa đã kết thúc — số liệu thu hoạch & chi phí đã khóa sổ với nông dân.',
  'seasons.harvests': 'Các lần thu hoạch',
  'seasons.noHarvests': 'Chưa có lần thu hoạch nào',
  'seasons.recordHarvest': '+ Thu hoạch',
  'seasons.activities': 'Nhật ký canh tác',
  'seasons.noActivities': 'Chưa có công việc nào',
  'seasons.logActivity': '+ Công việc',
  'seasons.quantityKg': 'Khối lượng (kg)',
  'seasons.grade': 'Phân loại',
  'seasons.unitPrice': 'Đơn giá (₫/kg)',
  'seasons.harvestedBy': 'Người thu hoạch',
  'seasons.workerPriceHint': 'Nhân công chỉ ghi sản lượng; đơn giá do chủ trại nhập.',
  'seasons.harvestSaved': 'Đã lưu lần thu hoạch',
  'seasons.taskType': 'Loại công việc',
  'seasons.material': 'Vật tư (vd. NPK 16-16-8)',
  'seasons.qtyAmount': 'Số lượng',
  'seasons.unit': 'Đơn vị',
  'seasons.costVnd': 'Chi phí (₫)',
  'seasons.workerCostHint': 'Nhân công chỉ ghi công việc; chi phí do chủ trại nhập.',
  'seasons.activitySaved': 'Đã lưu công việc',
  'seasons.qrTitle': 'Mã QR truy xuất nguồn gốc',
  'seasons.qrDesc': 'Người mua quét để xem nguồn gốc & nhật ký canh tác (không hiện giá hay chi phí).',
  'seasons.shareLink': 'Chia sẻ link QR',
  'seasons.qrBtn': 'Mã QR',

  // Alerts & Account
  'alerts.open': 'Chưa xử lý',
  'alerts.done': 'Đã xử lý',
  'alerts.empty': 'Không có cảnh báo',
  'alerts.resolve': 'Đánh dấu đã xử lý',
  'alerts.resolveAll': 'Xử lý tất cả',
  'alerts.resolveAllConfirm': 'Đánh dấu toàn bộ cảnh báo đang mở là đã xử lý?',
  'alerts.resolvedBy': 'Xử lý bởi {by} · {at}',
  'account.name': 'Họ tên',
  'account.email': 'Email',
  'account.role': 'Vai trò',
  'account.server': 'Máy chủ',
  'account.push': 'Thông báo',
  'account.push.registered': 'Bật – nhận cả khi đã đóng app',
  'account.push.local-only': 'Chỉ khi app đang chạy',
  'account.push.denied': 'Bị chặn – bật trong Cài đặt máy (chạm để thử lại)',
  'account.push.unsupported': 'Không hỗ trợ trên thiết bị này',
  'account.push.error': 'Lỗi đăng ký (chạm để thử lại)',
  'account.realtime': 'Realtime',
  'account.language': 'Ngôn ngữ',
  'account.connected': '🟢 Đã kết nối',
  'account.connecting': '🟡 Đang kết nối…',
  'account.disconnected': '🔴 Mất kết nối',
  'account.webHint': 'Báo cáo Excel/PDF, nhật ký thao tác và thiết bị nâng cao có trên giao diện web.',
  'realtime.criticalTitle': '⚠️ Cảnh báo khẩn cấp',
};

const en: Record<keyof typeof vi, string> = {
  'common.tagline': 'Smart Agriculture Platform',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.delete': 'Delete',
  'common.add': 'Add',
  'common.close': 'Close',
  'common.all': 'All',
  'common.hidden': 'Hidden',
  'common.ownerOnly': 'Owner only',
  'common.loading': 'Loading…',
  'common.days': 'days',
  'common.minutes': 'min',
  'common.liters': 'L',
  'common.notes': 'Notes',
  'common.you': 'You',
  'common.saved': 'Saved',
  'common.deleted': 'Deleted',

  'tab.overview': 'Overview',
  'tab.farms': 'Farms',
  'tab.seasons': 'Seasons',
  'tab.alerts': 'Alerts',
  'tab.account': 'Account',
  'nav.back': 'Back',
  'nav.members': 'Members',
  'nav.seasonDetail': 'Season detail',

  'auth.serverUrl': 'Server URL',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.fullName': 'Full name',
  'auth.phone': 'Phone (optional)',
  'auth.login': 'Sign in',
  'auth.loggingIn': 'Signing in…',
  'auth.register': 'Create account',
  'auth.registering': 'Creating account…',
  'auth.noAccount': "Don't have an account? Sign up free",
  'auth.hasAccount': 'Already have an account? Sign in',
  'auth.registerHint': 'New accounts start as Farmer and can create their own farms right away.',
  'auth.logout': 'Sign out',
  'auth.logoutTitle': 'Sign out',
  'auth.logoutConfirm': 'Are you sure you want to sign out?',

  'dash.summary': '{f} farms · {z} zones · {a} m²',
  'dash.online': 'Online devices',
  'dash.alerts': 'Alerts',
  'dash.criticalCount': '{n} critical',
  'dash.none': 'None',
  'dash.running': 'Running',
  'dash.actuatorsHint': 'pumps, valves, fans…',
  'dash.waterToday': 'Watered today',
  'dash.runsCount': '{n} runs',
  'dash.harvestMonth': 'Month harvest',
  'dash.profitMonth': 'Month profit',
  'dash.recentAlerts': 'Recent alerts',
  'dash.noAlerts': 'No alerts 🎉',
  'dash.upcomingHarvests': 'Upcoming harvests',
  'dash.noActiveSeasons': 'No active seasons',
  'dash.daysLeft': '{n}d left',
  'dash.dueToday': 'due',
  'dash.expected': 'Expected {d}',

  'farms.empty': 'No farms yet',
  'farms.noCoords': 'No coordinates set – add on web to view weather forecast.',
  'farms.weather': 'Weather',
  'farms.rain24h': '24h rain: {v} mm',
  'farms.humidity': 'Humidity {v}%',
  'farms.zones': 'Zones',
  'farms.noZones': 'No zones yet',
  'farms.alertsCount': '{n} alerts',
  'farms.notPlanted': 'Idle',
  'farms.revenue': 'Revenue',
  'farms.harvest': 'Yield',
  'farms.membersBtn': 'Members',
  'farms.seasonsBtn': 'Seasons',
  'members.title': 'Farm members',
  'members.guide': 'Co-owner has full finance & device access; Worker operates pumps & logs work/yield (prices hidden); Viewer is read-only.',
  'members.inviteTitle': 'Invite member by email',
  'members.emailPlaceholder': 'e.g. worker@farm.com',
  'members.roleLabel': 'Farm role',
  'members.addBtn': 'Add member',
  'members.empty': 'No members yet',
  'members.primaryOwner': 'Primary',
  'members.added': 'Added {name}',
  'members.roleUpdated': 'Role updated',
  'members.removed': 'Member removed',
  'members.left': 'You left the farm',
  'members.leaveBtn': 'Leave farm',
  'members.leaveConfirm': 'You will lose access to "{name}".',
  'members.removeConfirm': 'Remove {name} from this farm?',

  'zone.conditions': 'Current conditions',
  'zone.noReadings': 'No telemetry yet',
  'zone.high': 'High',
  'zone.low': 'Low',
  'zone.optimal': 'Optimal',
  'zone.actuators': 'Actuators',
  'zone.noActuators': 'No actuators',
  'zone.irrigateNow': '💧 Irrigate now',
  'zone.irrigatePrompt': 'Turn on all zone pumps and valves for:',
  'zone.irrigateMin': '{m} min',
  'zone.irrigateStarted': 'Irrigation started',
  'zone.irrigateStartedDesc': 'Pumps and valves will auto-off after {m} min.',
  'zone.irrigateFailed': 'Irrigation failed',
  'zone.controlFailed': 'Control failed',
  'zone.controlReason': 'Mobile control',
  'zone.offAt': 'off at {t}',
  'zone.running': 'Running',
  'zone.schedules': 'Schedules',
  'zone.noSchedules': 'No schedules',
  'zone.skipRain': 'skip if rain ≥ {v} mm',
  'zone.photos': 'Zone photos',
  'zone.noPhotos': 'No photos yet',
  'zone.takePhoto': '📷 Camera',
  'zone.pickPhoto': '🖼 Library',
  'zone.photoUploaded': 'Photo uploaded',
  'zone.photoFailed': 'Upload failed',
  'zone.permRequired': 'Permission required',
  'zone.permCamera': 'Please allow camera access.',
  'zone.permGallery': 'Please allow photo library access.',
  'zone.viewerHint': 'Viewer role: cannot control devices, irrigate, or upload photos.',

  'seasons.empty': 'No seasons yet',
  'seasons.yieldLabel': 'Yield',
  'seasons.estSuffix': 'est.',
  'seasons.revenue': 'Revenue',
  'seasons.cost': 'Cost',
  'seasons.profit': 'Profit',
  'seasons.lockedNotice': 'Season closed — harvest and cost figures are locked for farmers.',
  'seasons.harvests': 'Harvests',
  'seasons.noHarvests': 'No harvests recorded yet',
  'seasons.recordHarvest': '+ Harvest',
  'seasons.activities': 'Activity logs',
  'seasons.noActivities': 'No activities logged yet',
  'seasons.logActivity': '+ Activity',
  'seasons.quantityKg': 'Weight (kg)',
  'seasons.grade': 'Grade',
  'seasons.unitPrice': 'Unit price (₫/kg)',
  'seasons.harvestedBy': 'Harvested by',
  'seasons.workerPriceHint': 'Workers record quantity only; owners enter unit prices.',
  'seasons.harvestSaved': 'Harvest saved',
  'seasons.taskType': 'Activity type',
  'seasons.material': 'Material (e.g. NPK 16-16-8)',
  'seasons.qtyAmount': 'Quantity',
  'seasons.unit': 'Unit',
  'seasons.costVnd': 'Cost (₫)',
  'seasons.workerCostHint': 'Workers record tasks only; owners enter costs.',
  'seasons.activitySaved': 'Activity saved',
  'seasons.qrTitle': 'Traceability QR Code',
  'seasons.qrDesc': 'Buyers scan to inspect origin & activity logs (prices and costs are hidden).',
  'seasons.shareLink': 'Share QR link',
  'seasons.qrBtn': 'QR Code',

  'alerts.open': 'Unresolved',
  'alerts.done': 'Resolved',
  'alerts.empty': 'No alerts',
  'alerts.resolve': 'Mark resolved',
  'alerts.resolveAll': 'Resolve all',
  'alerts.resolveAllConfirm': 'Mark all open alerts as resolved?',
  'alerts.resolvedBy': 'Resolved by {by} · {at}',
  'account.name': 'Name',
  'account.email': 'Email',
  'account.role': 'Role',
  'account.server': 'Server',
  'account.push': 'Notifications',
  'account.push.registered': 'On – even when app is closed',
  'account.push.local-only': 'Only while app is running',
  'account.push.denied': 'Blocked – enable in phone Settings (tap to retry)',
  'account.push.unsupported': 'Not supported on this device',
  'account.push.error': 'Registration failed (tap to retry)',
  'account.realtime': 'Realtime',
  'account.language': 'Language',
  'account.connected': '🟢 Connected',
  'account.connecting': '🟡 Connecting…',
  'account.disconnected': '🔴 Disconnected',
  'account.webHint': 'Excel/PDF reports, audit logs, and advanced device config are available on web.',
  'realtime.criticalTitle': '⚠️ Critical Alert',
};

export type TranslationKey = keyof typeof vi;
const dictionaries: Record<Lang, Record<TranslationKey, string>> = { vi, en };

interface I18nContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getFormatLang());

  useEffect(() => {
    store.getItemAsync(LANG_KEY).then((saved) => {
      if (saved === 'en' || saved === 'vi') {
        setFormatLang(saved);
        setLangState(saved);
      }
    }).catch(() => {});
  }, []);

  const setLang = (next: Lang) => {
    setFormatLang(next);
    setLangState(next);
    void store.setItemAsync(LANG_KEY, next).catch(() => {});
  };

  const t = (key: TranslationKey, params?: Record<string, string | number>) => {
    let text = dictionaries[lang][key] ?? vi[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
