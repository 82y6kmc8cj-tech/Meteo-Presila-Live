/**
 * Type definitions for:
 * “Bollettino Meteorologico Mattutino – Presila”
 * Centro Operativo Meteorologico della Presila Cosentina
 */

export type BulletinMapMode =
  | 'z500_t850'            // Mappa 1: Z500 + T850
  | 'slp_precip'           // Mappa 2: SLP + Precipitazioni
  | 't850_wind850'         // Mappa 3: T850 + Vento a 850 hPa
  | 'precip_surface_wind'; // Mappa 4: Precipitazioni + Vento al Suolo

export type BulletinDomain = 'presila' | 'calabria' | 'mediterranean' | 'europe';

export type TimelineStepId = '06_utc' | '12_utc' | '18_utc' | '00_utc' | 'p24h' | 'p48h';

export interface ModelRunMetadata {
  modelName: string;
  runTime: string;
  dataTimestamp: string;
  delayMinutes: number;
  isDelayed: boolean;
  notes: string;
}

export interface StationRealtimeMetrics {
  stationId: string;
  stationName: string;
  altitudeMeters: number;
  latitude: number;
  longitude: number;
  timestamp: string;
  temperature: number; // °C
  feelsLike: number; // °C (Wind chill o Heat Index)
  tempMinNight: number; // °C
  tempMaxCurrent: number; // °C
  humidity: number; // %
  dewPoint: number; // °C
  pressureHpa: number; // hPa
  pressureTrend3h: number; // hPa/3h (es. +0.4)
  pressureTrendLabel: 'In aumento' | 'Stazionaria' | 'In calo' | 'Forte calo';
  windSpeedKmh: number;
  windGustKmh: number;
  windDirDeg: number;
  windDirText: string;
  rain1hMm: number;
  rain6hMm: number;
  rain24hMm: number;
  recentRainStatus: string;
  solarRadiationWm2?: number;
  uvIndex?: number;
  skyCondition: string;
  isDataReal: boolean;
  dataLatencySeconds: number;
}

export interface MicroclimaticComparison {
  tempDeltaCelicoMinusCasole: number; // °C
  altitudeDeltaMeters: number;
  measuredVerticalLapseRateCPer100m: number; // °C/100m
  humidityDeltaPercent: number;
  windSpeedRatio: number;
  exposureExplanation: string;
  significantDifferences: string[];
}

export interface SynopticLevelAnalysis {
  level500: {
    z500Gpm: number;
    z500AnomalyGpm: number;
    troughRidgeStatus: string;
    waveAxis: string;
    thermalAdvection500: string;
    cutOffPresence: string;
  };
  level850: {
    t850C: number;
    t850AnomalyC: number;
    windDirDeg: number;
    windDirText: string;
    windSpeedKmh: number;
    thermalAdvection850: string;
    airMassType: string;
  };
  level700: {
    relativeHumidityPercent: number;
    moistureTransport: string;
    liftingCondensationLevelMeters: number;
  };
  level300: {
    jetSpeedKmh: number;
    jetPosition: string;
    quadrantDivergence: string;
    dynamicForcing: string;
  };
  surfaceSlp: {
    slpHpa: number;
    slpAnomalyHpa: number;
    frontTypes: string[];
    isobaricGradient: string;
    baricSystemDescription: string;
  };
  precipitationSynoptic: {
    expectedMm: number;
    spatialPattern: string;
    timingHours: string;
    probabilityPercent: number;
    convectiveRisk: string;
  };
}

export interface SynopticConsistencyResult {
  isCoherent: boolean;
  coherenceScorePercent: number;
  dominantPattern: string;
  checks: {
    z500Check: { label: string; ok: boolean; detail: string };
    t850Check: { label: string; ok: boolean; detail: string };
    wind850Check: { label: string; ok: boolean; detail: string };
    slpCheck: { label: string; ok: boolean; detail: string };
    humidityCheck: { label: string; ok: boolean; detail: string };
    precipCheck: { label: string; ok: boolean; detail: string };
    jetCheck: { label: string; ok: boolean; detail: string };
  };
  synthesisNote: string;
}

export interface TimeSlotForecast {
  skyCondition: string;
  cloudCoverPercent: number;
  temperatureTarget: number;
  windSummary: string;
  rainProbabilityPercent: number;
  expectedPrecipMm: number;
  atmosphericMechanism: string;
}

export interface LocationDailyForecast {
  locationId: 'celico' | 'casole';
  locationName: string;
  altitudeMeters: number;
  morning: TimeSlotForecast;
  afternoon: TimeSlotForecast;
  eveningNight: TimeSlotForecast;
  tMinExpected: number;
  tMaxExpected: number;
  localDynamicsNote: string;
}

export interface ThermalForecastRow {
  location: string;
  altitudeMeters: number;
  tMin: number;
  tMax: number;
  t850Local: number;
  anomalyWmo1991_2020: number; // °C vs climatology
  notes: string;
}

export interface ModelComparisonForecastRow {
  modelName: string;
  gridResolution: string;
  runUsed: string;
  tempCelicoMinMax: string;
  tempCasoleMinMax: string;
  precipExpected24hMm: number;
  windSpeed850Kmh: number;
  synopticPatternIdentified: string;
}

export interface ForecastVerificationPoint {
  parameter: string;
  yesterdayForecast: string | number;
  yesterdayObserved: string | number;
  absoluteError: number;
  unit: string;
  evaluation: 'Ottima' | 'Buona' | 'Accettabile' | 'Critica';
  notes: string;
}

export interface WeatherAlertItem {
  id: string;
  type: 'RAIN' | 'THUNDERSTORM' | 'WIND' | 'HEAT' | 'COLD' | 'FOG' | 'SNOW' | 'MARINE';
  icon: string;
  severity: 'VERDE' | 'GIALLA' | 'ARANCIONE' | 'ROSSA';
  title: string;
  thresholdExceeded: string;
  forecastValue: string;
  timeWindow: string;
  riskInterpretation: string;
  affectedLocations: string[];
}

export interface TimelineKeyframe {
  stepId: TimelineStepId;
  label: string;
  timeUtc: string;
  z500Gpm: number;
  t850C: number;
  slpHpa: number;
  precipMm: number;
  wind850SpeedKmh: number;
  wind850DirDeg: number;
  skyCondition: string;
  description: string;
}

export interface PresilaMorningBulletinData {
  metadata: {
    issueDateStr: string;
    issueTimeStr: string;
    bulletinTitle: string;
    editionLabel: string;
    modelRuns: ModelRunMetadata[];
    telemetryTimestamp: string;
    isTelemetryRealtime: boolean;
    dataFreshnessStatus: string;
  };

  synthesis: {
    headline: string;
    summaryParagraph: string;
    overallConfidence: 'Alta confidenza' | 'Media confidenza' | 'Bassa confidenza';
    confidenceScorePercent: number;
    synopticRegime: string;
  };

  currentObservation: {
    celico: StationRealtimeMetrics;
    casole: StationRealtimeMetrics;
    comparison: MicroclimaticComparison;
  };

  synopticAnalysis: SynopticLevelAnalysis;

  consistencyCheck: SynopticConsistencyResult;

  forecastCelico: LocationDailyForecast;
  forecastCasole: LocationDailyForecast;

  thermalForecast: {
    table: ThermalForecastRow[];
    physicalExplanation: string;
  };

  precipitationForecast: {
    rainProbabilityPercent: number;
    expectedAccumulationMinMm: number;
    expectedAccumulationMaxMm: number;
    peakTimeWindow: string;
    intensityCategory: 'Nessuna' | 'Debole' | 'Moderata' | 'Forte / Rovesci' | 'Temporale';
    stratiformVsConvectiveExplanation: string;
    stormRisk: 'Basso' | 'Medio' | 'Elevato';
    multiModelConsensusSummary: string;
  };

  windForecast: {
    surfaceWindCelico: string;
    surfaceWindCasole: string;
    wind850Hpa: string;
    wind300HpaJet: string;
    orographicEffectsPresila: string;
  };

  radarSatellite: {
    activeRadarSites: { name: string; status: string; band: string; elevationMeters: number }[];
    recentSatelliteOverview: string;
    recentRadarReflectivityDbz: number;
    currentPrecipitationHeading: string;
    observedVsForecastCheck: string;
    radarPettinascuraFocus: string;
  };

  ensembleUncertainty: {
    t850SpreadStdDev: number;
    t850Percentile10: number;
    t850Percentile90: number;
    precipSpreadMm: number;
    slpSpreadHpa: number;
    confidenceLevel: 'Alta confidenza' | 'Media confidenza' | 'Bassa confidenza';
    quantitativeCriteriaExplanation: string;
  };

  modelConsensus: {
    table: ModelComparisonForecastRow[];
    whatAllModelsSee: string;
    whereModelsDiverge: string;
  };

  climateIndicesContext: {
    naoIndex: number;
    aoIndex: number;
    wemoiIndex: number;
    ensoStatus: string;
    backgroundRoleExplanation: string;
  };

  atmosphericMechanismNarrative: {
    chainTitle: string;
    atlanticStep: string;
    europeStep: string;
    mediterraneanStep: string;
    calabriaStep: string;
    presilaStep: string;
  };

  yesterdayComparison: {
    yesterdayDateLabel?: string;
    tempDeltaValue?: string;
    tempDeltaSubText?: string;
    slpDeltaValue?: string;
    slpDeltaSubText?: string;
    t850DeltaValue?: string;
    t850DeltaSubText?: string;
    precipDeltaValue?: string;
    precipDeltaSubText?: string;
    tempDelta24h: string;
    slpDelta24h: string;
    windDelta24h: string;
    t850Delta24h: string;
    z500Delta24h: string;
    precipDelta24h: string;
    synopticEvolutionShift: string;
    isForecastChangedSignificantly: boolean;
    changeAnalysisText: string;
  };

  yesterdayVerification: {
    verificationDate: string;
    evaluationOverall: string;
    meanAbsoluteErrorTmin: number;
    meanAbsoluteErrorTmax: number;
    meanAbsoluteErrorRain: number;
    table: ForecastVerificationPoint[];
    historicalPerformancePresila: string;
  };

  weatherAlerts: {
    activeAlerts: WeatherAlertItem[];
    overallRiskTier: 'VERDE' | 'GIALLA' | 'ARANCIONE' | 'ROSSA';
    riskEvaluationSummary: string;
  };

  timeline: TimelineKeyframe[];
}
