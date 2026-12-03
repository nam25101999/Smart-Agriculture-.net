// Kiểu dữ liệu khớp với JSON của Smart Farm API (camelCase, enum dạng chuỗi)

export type Role = 'Admin' | 'Manager' | 'Farmer';
export type FarmRole = 'Viewer' | 'Worker' | 'Owner';
export type AlertSeverity = 'Info' | 'Warning' | 'Critical';
export type SeasonStatus = 'Planned' | 'Growing' | 'Harvesting' | 'Completed' | 'Failed';
export type ZoneType = 'OpenField' | 'Greenhouse' | 'Hydroponic' | 'VerticalFarm';
export type ActuatorType = 'WaterPump' | 'DripValve' | 'VentilationFan' | 'ShadeCurtain' | 'GrowLight' | 'Heater' | 'Mister';
export type DeviceType = 'SensorStation' | 'ActuatorController' | 'Gateway';
export type DeviceStatus = 'Offline' | 'Online' | 'Maintenance' | 'Error';
export type SensorMetric = 'Temperature' | 'Humidity' | 'SoilMoisture' | 'SoilPh' | 'LightLux' | 'Co2Ppm';
export type ComparisonOperator = 'GreaterThan' | 'GreaterThanOrEqual' | 'LessThan' | 'LessThanOrEqual';
export type ActivityType = 'Fertilizing' | 'PestControl' | 'Pruning' | 'Weeding' | 'Seeding' | 'SoilPreparation' | 'Inspection' | 'Other';
export type CommandSource = 'Manual' | 'Schedule' | 'Automation' | 'AutoOff' | 'Device';
export type FileKind = 'Image' | 'Document';
export type FileOwnerType = 'Farm' | 'Zone' | 'Crop' | 'PlantingSeason' | 'FarmActivity' | 'HarvestRecord' | 'User';

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

// ---------- Người dùng ----------
export interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  role: Role;
  isActive: boolean;
  createdAt?: string;
  lastLoginAt?: string | null;
  notifyByEmail?: boolean;
  telegramChatId?: string | null;
  notifyMinSeverity?: AlertSeverity;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  user: User;
}

// ---------- Dashboard ----------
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
  canViewFinance?: boolean;
  irrigationRunsToday: number;
  waterUsedLitersToday: number;
  recentAlerts: Alert[];
  upcomingHarvests: SeasonProgress[];
}

export interface HarvestReport {
  totalQuantityKg: number;
  totalRevenue: number;
  byCrop: { cropId: number; cropName: string; quantityKg: number; revenue: number; harvestCount: number }[];
  byMonth: { year: number; month: number; quantityKg: number; revenue: number }[];
}

// ---------- Nông trại / khu vực ----------
export interface Farm {
  id: number;
  name: string;
  location: string;
  areaM2: number;
  latitude?: number | null;
  longitude?: number | null;
  userId?: number | null;
  myRole?: FarmRole | null;
  createdAt?: string;
}

export interface FarmMember {
  userId: number;
  fullName: string;
  email: string;
  systemRole: Role;
  role: FarmRole;
  isPrimaryOwner: boolean;
  addedAt: string;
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
  iotDeviceId?: number | null;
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
  canViewFinance?: boolean;
  zones: ZoneConditions[];
}

export interface SensorAggregate {
  periodStart: string;
  sampleCount: number;
  avgTemperature: number;
  avgHumidity: number;
  avgSoilMoisture: number;
  avgSoilPh?: number | null;
  avgLightLux?: number | null;
  avgCo2Ppm?: number | null;
}

// ---------- Thiết bị ----------
export interface IotDevice {
  id: number;
  zoneId: number;
  deviceCode: string;
  name: string;
  deviceType: DeviceType;
  status: DeviceStatus;
  ipAddress?: string | null;
  firmwareVersion?: string | null;
  lastPingAt?: string | null;
}

export interface TelemetryResetResult {
  sensorDataDeleted: number;
  alertsDeleted: number;
  actuatorLogsDeleted: number;
  irrigationLogsDeleted: number;
  devicesReset: number;
}

export interface DeviceCredentials { device: IotDevice; apiKey: string; }

export interface Actuator {
  id: number;
  iotDeviceId: number;
  name: string;
  actuatorType: ActuatorType;
  channelPin: number;
  isActive: boolean;
  lastTriggeredAt?: string | null;
  autoOffAt?: string | null;
  description?: string | null;
}

export interface AutomationRule {
  id: number;
  zoneId: number;
  name: string;
  metric: SensorMetric;
  operator: ComparisonOperator;
  threshold: number;
  actuatorId: number;
  turnOn: boolean;
  durationMinutes?: number | null;
  cooldownMinutes: number;
  isEnabled: boolean;
  lastTriggeredAt?: string | null;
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
  source: CommandSource;
  startedAt: string;
  durationMinutes: number;
  waterVolumeLiters?: number | null;
  actuatorCount: number;
  notes?: string | null;
}

// ---------- Cảnh báo ----------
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

// ---------- Thời tiết ----------
export interface Weather {
  current?: {
    time: string;
    temperatureC?: number | null;
    humidityPercent?: number | null;
    precipitationMm?: number | null;
    windSpeedKmh?: number | null;
    description?: string | null;
  } | null;
  rainNext24hMm: number;
  hourly: { time: string; temperatureC?: number | null; precipitationMm?: number | null; precipitationProbability?: number | null }[];
  daily: {
    date: string;
    temperatureMinC?: number | null;
    temperatureMaxC?: number | null;
    precipitationMm?: number | null;
    precipitationProbability?: number | null;
    weatherCode?: number | null;
    description?: string | null;
  }[];
}

// ---------- Cây trồng / vụ mùa ----------
export interface Crop {
  id: number;
  name: string;
  category?: string | null;
  optimalTempMin: number;
  optimalTempMax: number;
  optimalHumidityMin: number;
  optimalHumidityMax: number;
  optimalSoilMoistureMin?: number | null;
  optimalSoilMoistureMax?: number | null;
  optimalPhMin?: number | null;
  optimalPhMax?: number | null;
  growthDurationDays?: number | null;
  description?: string | null;
}

export interface PlantingSeason {
  id: number;
  zoneId: number;
  cropId: number;
  seasonCode: string;
  startDate: string;
  expectedHarvestDate?: string | null;
  actualHarvestDate?: string | null;
  status: SeasonStatus;
  estimatedYieldKg: number;
  actualYieldKg: number;
  notes?: string | null;
}

export interface SeasonSummary {
  seasonId: number;
  seasonCode: string;
  cropName: string;
  zoneName: string;
  status: SeasonStatus;
  startDate: string;
  expectedHarvestDate?: string | null;
  daysSinceStart: number;
  daysToHarvest?: number | null;
  estimatedYieldKg: number;
  actualYieldKg: number;
  yieldAchievementPercent: number;
  yieldPerM2: number;
  harvestCount: number;
  revenue: number;
  totalCost: number;
  profit: number;
  canViewFinance?: boolean;
  canEditFinance?: boolean;
  costByActivity: Record<string, number>;
}

export interface FarmActivity {
  id: number;
  plantingSeasonId: number;
  activityType: ActivityType;
  performedAt: string;
  material?: string | null;
  quantity?: number | null;
  unit?: string | null;
  cost: number;
  performedBy?: string | null;
  notes?: string | null;
}

export interface HarvestRecord {
  id: number;
  plantingSeasonId: number;
  harvestDate: string;
  quantityKg: number;
  qualityGrade: string;
  unitPrice?: number | null;
  harvestedBy?: string | null;
  notes?: string | null;
  traceCode?: string | null;
}

export interface TraceLink {
  harvestRecordId: number;
  code: string;
  publicUrl: string;
  qrImageUrl: string;
}

// ---------- Báo cáo ----------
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

// ---------- Nhật ký thao tác ----------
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

// ---------- File ----------
export interface FileItem {
  id: number;
  kind: FileKind;
  url: string;
  downloadUrl: string;
  originalFileName?: string | null;
  caption?: string | null;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}
