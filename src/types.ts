// Core types for Meteo Presila Live

export interface StandardWeatherRecord {
  id: string;
  stationId: string;
  stationName: string;
  quota_slm: number;
  temperatura: number;
  umidita: number;
  pressione: number;
  punto_rugiada: number;
  vento_velocita: number;
  vento_raffica: number;
  vento_direzione: string;
  vento_gradi?: number;
  windDirectionCompass?: string;
  windDirectionName?: string;
  windSpeed?: number;
  windGust?: number;
  precipitazione_giornaliera: number;
  rateo_precipitazione: number;
  radiazione_solare?: number;
  indice_uv?: number;
  qualita_aria_aqi?: number;
  aggiornato_alle: string;
  timestamp: number;
  fonte?: string;
  isWeathercloudFallback?: boolean;
  weathercloudStationId?: string;
  weathercloudUrl?: string;
  syncSource?: string;
}

export interface PwsObservationData {
  stationId: string;
  stationID?: string;
  stationName?: string;
  neighborhood?: string;
  elevationMeters?: number;
  obsTimeLocal?: string;
  obsTimeUtc?: string;
  epoch?: number;
  temp: number;
  tempMin?: number;
  tempMax?: number;
  tempMinToday?: number;
  tempMaxToday?: number;
  dewpt: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windGust: number;
  windGustMaxToday?: number;
  winddir: number;
  windDirectionCompass?: string;
  windDirectionName?: string;
  precipRate: number;
  precipTotal: number;
  precipTotalToday?: number;
  heatIndex?: number;
  windChill?: number;
  solarRadiation?: number;
  uv?: number;
  source?: string;
  isWeathercloudFallback?: boolean;
  weathercloudStationId?: string;
  weathercloudUrl?: string;
  syncSource?: string;
  [key: string]: any;
}

export interface PwsHourlyPoint {
  timeLocal: string;
  shortTime: string;
  temp: number;
  humidity: number;
  dewpt: number;
  windSpeed: number;
  windGust: number;
  winddir: number;
  pressure: number;
  precipTotal: number;
  solarRadiation?: number;
  uv?: number;
}

export type PwsHistoryPoint = PwsHourlyPoint;

export interface WeatherRecord {
  date: string;
  year?: number;
  month?: number;
  monthName?: string;
  tMin?: number;
  tMax?: number;
  tMed?: number;
  tempMin?: number;
  tempMax?: number;
  tempAvg?: number;
  humidityAvg?: number;
  pressureAvg?: number;
  rain?: number;
  precipTotal?: number;
  windSpeedAvg?: number;
  windGustMax?: number;
  solarMax?: number;
  uvMax?: number;
  isCorrected?: boolean;
  correctionNote?: string;
  [key: string]: any;
}

export interface MonthlySummary {
  year: number;
  month: number;
  monthKey: string;
  monthName: string;
  shortMonthName: string;
  avgTemp: number;
  avgMinTemp: number;
  avgMaxTemp: number;
  absMinTemp: number;
  absMaxTemp: number;
  totalRain: number;
  rainyDays: number;
  maxDailyRain: number;
  daysRecorded: number;
  minMax?: number;
  maxMin?: number;
  avgWind?: number;
  maxWindGust?: number;
  [key: string]: any;
}

export interface YearlySummary {
  year: number;
  avgTemp: number;
  totalRain: number;
  rainyDays: number;
  maxRainDay?: number;
  minTempAbs?: number;
  maxTempAbs?: number;
  monthsCount?: number;
  [key: string]: any;
}

export interface SeasonalSummary {
  season: 'winter' | 'spring' | 'summer' | 'autumn' | string;
  seasonName?: string;
  avgTemp?: number;
  avgMinTemp?: number;
  avgMaxTemp?: number;
  totalRain?: number;
  rainyDays?: number;
  hotDays?: number;
  frostDays?: number;
  anomalyTemp?: number;
  anomalyRain?: number;
  [key: string]: any;
}

export interface MultiYearSeasonalSummary {
  seasonKey?: string;
  seasonName?: string;
  year?: number;
  avgTemp?: number;
  totalRain?: number;
  rainyDays?: number;
  [key: string]: any;
}

export type MeteorologicalSeason =
  | 'inverno'
  | 'primavera'
  | 'estate'
  | 'autunno'
  | 'Inverno'
  | 'Primavera'
  | 'Estate'
  | 'Autunno'
  | 'winter'
  | 'spring'
  | 'summer'
  | 'autumn'
  | string;

export interface MultiYearMonthlyComparison {
  month: number;
  monthName: string;
  yearsData?: Record<number, {
    avgTemp: number;
    totalRain: number;
    rainyDays: number;
  }>;
  [key: string]: any;
}

export interface WeatherNewsItem {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  publishedAt: string;
  readTimeMinutes?: number;
  tags: string[];
  importance?: 'normal' | 'high' | 'alert';
  authorOrSource?: string;
  sourceUrl?: string;
  date?: string;
  badge?: string;
  badgeColor?: string;
  featured?: boolean;
  relatedLocation?: string;
  keyData?: any;
  [key: string]: any;
}

export type NewsCategory = 'meteo' | 'clima' | 'analisi' | 'didattica' | 'allerte' | 'agrometeo' | 'sila' | 'presila' | 'scenari' | string;

export type WeatherAlertType =
  | 'RAIN'
  | 'FROST'
  | 'GALE'
  | 'STORM'
  | 'BOLLETTINO_SERALE'
  | 'MALTEMPO'
  | 'TEMPORALE'
  | 'CALDO'
  | 'FREDDO'
  | 'PIOGGIA'
  | string;
export type WeatherAlert = WeatherAlertItem;

export interface NotificationSettings {
  enabled: boolean;
  rainAlerts: boolean;
  frostAlerts: boolean;
  windAlerts: boolean;
  eveningBulletin: boolean;
  [key: string]: any;
}

export interface RealTimeRainNowcast {
  isRainingNow: boolean;
  intensityMmH: number;
  trendNext60Min: string;
  radarEchoStatus: string;
  stationsActiveCount: number;
  [key: string]: any;
}

export interface CurrentWeatherObservation extends Partial<StandardWeatherRecord> {
  [key: string]: any;
}

export interface ForecastHour {
  time?: string;
  temp?: number;
  humidity?: number;
  precipProb?: number;
  precipMm?: number;
  weatherCode?: number;
  windSpeed?: number;
  windDirection?: string;
  fullIsoTime?: string;
  [key: string]: any;
}

export interface ForecastDay {
  date: string;
  tempMin: number;
  tempMax: number;
  precipProb?: number;
  precipMm?: number;
  weatherCode: number;
  conditionText: string;
  hours?: ForecastHour[];
  hourly?: ForecastHour[];
  iconType?: string;
  dayOfWeek?: string;
  dayShort?: string;
  formattedDate?: string;
  isToday?: boolean;
  apparentTempMax?: number;
  [key: string]: any;
}

export interface WeatherForecastData {
  lastUpdated?: string;
  days?: ForecastDay[];
  city?: string;
  [key: string]: any;
}

export interface DailyBulletinLocation {
  name: string;
  elevation: number;
  tMin: number;
  tMax: number;
  condition: string;
  wind: string;
  [key: string]: any;
}

export interface WeeklyPhenomenonDay {
  dayName?: string;
  dateStr?: string;
  icon?: string;
  summary?: string;
  date?: string;
  dayOfWeek?: string;
  casole?: any;
  celico?: any;
  [key: string]: any;
}

export interface ThreeDayForecastDay {
  date?: string;
  dayName: string;
  condition?: string;
  tMin?: number;
  tMax?: number;
  rainMm?: number;
  [key: string]: any;
}

export interface TomorrowBulletinDetails {
  headline?: string;
  morning?: string;
  afternoon?: string;
  evening?: string;
  night?: string;
  [key: string]: any;
}

export interface WeatherBulletinData {
  issueDate: string;
  validUntil?: string;
  headline?: string;
  synopticSituation?: string;
  presilaEvolution?: string;
  locations?: DailyBulletinLocation[];
  tomorrowDetails?: TomorrowBulletinDetails;
  threeDayOutlook?: ThreeDayForecastDay[];
  formattedTime?: string;
  edition?: string;
  synopticSummary?: string;
  casole?: any;
  celico?: any;
  weeklySummary?: any;
  microclimaticComparison?: any;
  [key: string]: any;
}

export interface ERA5PressureLevelObservation {
  level: number;
  temperature: number;
  geopotentialHeight: number;
  relativeHumidity: number;
  windSpeed: number;
  windDirection: number;
}

export type AtmosphericPressureLevel = 1000 | 925 | 850 | 700 | 500 | 300 | 200;

export interface ClimateIndexCorrelationItem {
  indexName: string;
  correlationCoeff?: number;
  significance?: string;
  description?: string;
  [key: string]: any;
}

export interface SeaSurfaceTemperatureRecord {
  basin: string;
  currentTemp: number;
  anomaly: number;
  baseline1991_2020: number;
  [key: string]: any;
}

export interface ERA5StationMetadata {
  stationId?: string;
  id?: string;
  name?: string;
  lat?: number;
  lon?: number;
  elevationReal?: number;
  elevationEra5Grid?: number;
  gridDeltaH?: number;
  stationRealElevation?: number;
  [key: string]: any;
}

export interface StationERA5ValidationMetrics {
  stationId?: string;
  month?: number;
  monthName?: string;
  tempBias?: number;
  rainBiasMm?: number;
  [key: string]: any;
}

export interface ERA5DailySurfaceRecord {
  date: string;
  t2m?: number;
  t2mMin?: number;
  t2mMax?: number;
  totalPrecip?: number;
  mslp?: number;
  wind10m?: number;
  [key: string]: any;
}

export interface ClimateTimelinePoint {
  date?: string;
  year?: number;
  month?: number;
  tempAnomaly?: number;
  precipAnomaly?: number;
  [key: string]: any;
}

export interface ClimateCorrelationResult {
  variable?: string;
  coefficient?: number;
  pValue?: number;
  significance?: string;
  [key: string]: any;
}

export interface NearbyStationRainData {
  stationId: string;
  name: string;
  rainRate?: number;
  rainTotal?: number;
  distanceKm?: number;
  [key: string]: any;
}

export interface CorrectionAuditItem {
  id: string;
  timestamp?: number | string;
  parameter?: string;
  originalValue?: any;
  correctedValue?: any;
  reason?: string;
  [key: string]: any;
}

export interface HistoricalAnalogueCase {
  id: string;
  date?: string;
  synopticPattern?: string;
  similarityScore?: number;
  description?: string;
  [key: string]: any;
}

export interface AirMassClusterItem {
  id: string;
  name: string;
  origin?: string;
  frequency?: number;
  thermalCharacteristics?: string;
  [key: string]: any;
}

export interface ERA5ClimatologicalNormal {
  month: number;
  monthName: string;
  tMean?: number;
  tMin?: number;
  tMax?: number;
  precipitationMm?: number;
  [key: string]: any;
}

export type DataProvenanceTier = string | {
  tier?: number;
  label?: string;
  source?: string;
  resolution?: string;
  uncertaintyEstimate?: string;
  [key: string]: any;
};

export interface PresilaMicroclimaticPairItem {
  timestamp?: string;
  tCelico?: number;
  tCasole?: number;
  deltaT?: number;
  inversionActive?: boolean;
  [key: string]: any;
}

export interface ClimateTrendItem {
  metric?: string;
  variable?: string;
  metricLabel?: string;
  period?: string;
  linearTrendPerDecade?: number;
  trendDecade?: number;
  pVal?: number;
  pValue?: number;
  unit: string;
  [key: string]: any;
}

export interface QualityControlAuditReport {
  stationId?: string;
  validationTimestamp?: number;
  status?: 'passed' | 'warning' | 'error';
  notes?: string;
  [key: string]: any;
}

export interface PresilaMonthlyScientificReport {
  month: number;
  year: number;
  title?: string;
  executiveSummary?: string;
  temperatureAnalysis?: string;
  precipitationAnalysis?: string;
  anomaliesSummary?: string;
  [key: string]: any;
}

export interface ExtremeWeatherEventCatalogItem {
  id: string;
  date?: string;
  eventName?: string;
  category?: string;
  severityScore?: number;
  description?: string;
  name?: string;
  startDate?: string;
  endDate?: string;
  [key: string]: any;
}

export interface WeatherAlertItem {
  id: string;
  type: string;
  severity: string;
  title: string;
  description?: string;
  timestamp?: number | string;
  timeFormatted?: string;
  stationId?: string;
  stationName?: string;
  metrics?: {
    label: string;
    value: string;
  }[];
  active?: boolean;
  [key: string]: any;
}

export type AppTab = 
  | 'overview'
  | 'bulletin'
  | 'intelligence'
  | 'synoptic'
  | 'climate_era5'
  | 'wind_cannavino'
  | 'radar'
  | 'archive'
  | 'spaghetti'
  | 'rainfall'
  | 'more';
