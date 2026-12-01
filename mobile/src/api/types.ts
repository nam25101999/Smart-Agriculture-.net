// Bản sao từ frontend/src/api/types.ts – sửa ở cả hai nơi khi API thay đổi
// Kiểu dữ liệu khớp với JSON của Smart Farm API (camelCase, enum dạng chuỗi)

export type Role = 'Admin' | 'Manager' | 'Farmer';
export type AlertSeverity = 'Info' | 'Warning' | 'Critical';
export type SeasonStatus = 'Planned' | 'Growing' | 'Harvesting' | 'Completed' | 'Failed';
export type ZoneType = 'OpenField' | 'Greenhouse' | 'Hydroponic' | 'VerticalFarm';
export type ActuatorType = 'WaterPump' | 'DripValve' | 'VentilationFan' | 'ShadeCurtain' | 'GrowLight' | 'Heater' | 'Mister';
export type FileKind = 'Image' | 'Document';

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  role: Role;
  isActive: boolean;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  user: User;
}

export interface Alert {
  id: number;
  zoneId: number;
  iotDeviceId?: number | null;
  alertType: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  isResolved: boolean;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
}

export interface AlertCount { total: number; info: number; warning: number; critical: number; }

export interface SeasonProgress {
  seasonId: number;
  seasonCode: string;
  cropName: string;
  zoneName: string;
  expectedHarvestDate?: string | null;
  daysToHarvest?: number | null;
  progressPercent: number;
}

export interface Overview {
  farmCount: number;
  zoneCount: number;
  totalAreaM2: number;
  deviceCount: number;
  onlineDevices: number;
  offlineDevices: number;
  activeActuators: number;
  activeSeasons: number;
  unresolvedAlerts: AlertCount;
  harvestKgThisMonth: number;
  revenueThisMonth: number;
  costThisMonth: number;
  irrigationRunsToday: number;
  waterUsedLitersToday: number;
  recentAlerts: Alert[];
  upcomingHarvests: SeasonProgress[];
}

export interface Farm {
  id: number;
  name: string;
  location: string;
  areaM2: number;
  latitude?: number | null;
  longitude?: number | null;
  userId?: number | null;
}

export interface Zone {
  id: number;
  farmId: number;
  name: string;
  zoneType: ZoneType;
  areaM2: number;
  soilType?: string | null;
  isActive: boolean;
}

export interface SensorReading {
  id: number;
  zoneId?: number | null;
  deviceCode: string;
  temperature: number;
  humidity: number;
  soilMoisture: number;
  soilPh?: number | null;
  lightLux?: number | null;
  co2Ppm?: number | null;
  recordedAt: string;
}

export interface MetricStatus {
  metric: string;
  value?: number | null;
  optimalMin?: number | null;
  optimalMax?: number | null;
  status: 'Optimal' | 'Low' | 'High' | 'Unknown';
}

export interface ZoneConditions {
  zoneId: number;
  zoneName: string;
  currentCrop?: string | null;
  activeSeasonCode?: string | null;
  latestReading?: SensorReading | null;
  metrics: MetricStatus[];
  activeActuators: number;
  unresolvedAlerts: number;
}

export interface FarmSummary {
  farmId: number;
  farmName: string;
  areaM2: number;
  zoneCount: number;
  deviceCount: number;
  onlineDeviceCount: number;
  activeSeasonCount: number;
  unresolvedAlertCount: number;
  totalHarvestKg: number;
  totalRevenue: number;
  zones: ZoneConditions[];
}

export interface SensorAggregate {
  periodStart: string;
  sampleCount: number;
  avgTemperature: number;
  avgHumidity: number;
  avgSoilMoisture: number;
}

export interface Actuator {
  id: number;
  iotDeviceId: number;
  name: string;
  actuatorType: ActuatorType;
  channelPin: number;
  isActive: boolean;
  lastTriggeredAt?: string | null;
  autoOffAt?: string | null;
}

export interface IrrigationSchedule {
  id: number;
  zoneId: number;
  title: string;
  startTime: string;
  durationMinutes: number;
  waterVolumeLiters?: number | null;
  daysOfWeek: string;
  skipIfSoilMoistureAbove?: number | null;
  skipIfRainMm?: number | null;
  isAutomated: boolean;
  isEnabled: boolean;
  lastRunAt?: string | null;
}

export interface IrrigationLog {
  id: number;
  zoneId: number;
  irrigationScheduleId?: number | null;
  source: string;
  startedAt: string;
  durationMinutes: number;
  waterVolumeLiters?: number | null;
  actuatorCount: number;
  notes?: string | null;
}

export interface CurrentWeather {
  time: string;
  temperatureC?: number | null;
  humidityPercent?: number | null;
  precipitationMm?: number | null;
  windSpeedKmh?: number | null;
  description?: string | null;
}

export interface DailyWeather {
  date: string;
  temperatureMinC?: number | null;
  temperatureMaxC?: number | null;
  precipitationMm?: number | null;
  precipitationProbability?: number | null;
  description?: string | null;
}

export interface Weather {
  current?: CurrentWeather | null;
  rainNext24hMm: number;
  daily: DailyWeather[];
}

export interface PlantingSeason {
  id: number;
  zoneId: number;
  cropId: number;
  seasonCode: string;
  startDate: string;
  expectedHarvestDate?: string | null;
  status: SeasonStatus;
  estimatedYieldKg: number;
  actualYieldKg: number;
}

export interface HarvestRecord {
  id: number;
  plantingSeasonId: number;
  harvestDate: string;
  quantityKg: number;
  qualityGrade: string;
  unitPrice?: number | null;
  harvestedBy?: string | null;
  traceCode?: string | null;
}

export interface TraceLink {
  harvestRecordId: number;
  code: string;
  publicUrl: string;
  qrImageUrl: string;
}

export interface ReportRow { harvestKg: number; revenue: number; cost: number; profit: number; }

export interface ProductionReport {
  title: string;
  periodLabel: string;
  totals: ReportRow & {
    seasonCount: number;
    harvestCount: number;
    activityCount: number;
    profitMarginPercent?: number | null;
  };
  byMonth: (ReportRow & { year: number; month: number })[];
  byCrop: (ReportRow & { cropName: string })[];
  bySeason: (ReportRow & { seasonId: number; seasonCode: string; cropName: string; zoneName: string; farmName: string; status: SeasonStatus })[];
  costByActivity: { activityType: string; label: string; count: number; cost: number }[];
}

export interface AuditLog {
  id: number;
  userId?: number | null;
  userName?: string | null;
  action: 'Create' | 'Update' | 'Delete';
  entityType: string;
  entityId?: string | null;
  changes?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface FileItem {
  id: number;
  kind: FileKind;
  url: string;
  downloadUrl: string;
  originalFileName?: string | null;
  caption?: string | null;
  sizeBytes: number;
  createdAt: string;
}
