// =========================================================================
// SYNOPTIC EVOLUTION ENGINE - TYPE DEFINITIONS
// Presila Atmospheric & Climate Observatory
// =========================================================================

export type SynopticDomain =
  | 'calabria'        // Focus Calabria & Presila: Lat 39.30, Lon 16.35, Zoom 8
  | 'italy'           // Focus Italia & Mediterraneo Centrale: Lat 41.50, Lon 13.50, Zoom 6
  | 'europe'          // Area Continentale Europea: Lat 46.00, Lon 12.00, Zoom 4
  | 'mediterranean'   // Bacino del Mediterraneo: Lat 37.50, Lon 16.00, Zoom 5
  | 'atlantic'        // Area Atlantica & Nord Europa: Lat 48.00, Lon -5.00, Zoom 3
  | 'italy_calabria'; // Alias di compatibilità regionale

export interface SynopticDomainInfo {
  id: SynopticDomain;
  name: string;
  shortName: string;
  bounds: {
    minLon: number; // degrees East
    maxLon: number;
    minLat: number; // degrees North
    maxLat: number;
  };
  description: string;
}

export type SynopticVariable =
  | 'z500'          // Geopotenziale a 500 hPa + anomalie
  | 't850'          // Temperatura a 850 hPa + isoterme
  | 'slp'           // Pressione al livello del mare (SLP)
  | 'wind850'       // Vento a 850 hPa (vettori, velocità, direzione, advezione)
  | 'wind300'       // Vento a 300 hPa (Corrente a Getto, jet streaks)
  | 'precip'        // Precipitazione (cumulata 6h/12h/24h/48h/72h)
  | 'temp2m'        // Temperatura a 2 metri
  | 'humidity'      // Umidità relativa RH 700 hPa / RH 850 hPa
  | 'vorticity500'  // Vorticità relativa a 500 hPa
  | 'sst';          // Temperatura Superficiale del Mare

export type SynopticComboMap =
  | 'combo_z500_t850'   // MAPPA SINOTTICA PRINCIPALE (Default): Z500 + T850 + Vento
  | 'combo_slp_wind850' // MAPPA DINAMICA: SLP + Vento 850 hPa
  | 'combo_slp_precip'  // MAPPA PRECIPITATIVA: SLP + Precipitazioni
  | 'combo_z500_wind300'; // MAPPA JET: Z500 + Vento 300 hPa

export type ActiveMapMode = SynopticVariable | SynopticComboMap;

export type PrecipPeriod = '6h' | '12h' | '24h' | '48h' | '72h';

export type SynopticScenarioId =
  | 'mediterranean_low_rain'
  | 'balkan_trough_cold_ne'
  | 'atlantic_trough_passage'
  | 'subtropical_heatwave';

export interface SynopticScenarioInfo {
  id: SynopticScenarioId;
  name: string;
  badge: string;
  shortDesc: string;
  isSpecificTestScenario?: boolean;
}

export type SynopticDataTier =
  | 'A_OBSERVED'    // Osservazione reale in situ al suolo
  | 'B_REANALYSIS'  // Reanalisi ERA5 0.25° (Passato)
  | 'C_FORECAST'    // Previsione numerica IFS/GFS/AIFS (Futuro)
  | 'D_INTERPRETATION'; // Spiegazione meteorologica inferita

export interface SynopticProvenanceMetadata {
  dataset: string;           // e.g. "ECMWF ERA5 Reanalysis" | "ECMWF IFS 0.1°" | "Linea Meteo Celico #2610"
  tier: SynopticDataTier;
  level: string;             // e.g. "500 hPa", "850 hPa", "Superficie (2m)", "Superficie marina"
  variable: string;          // e.g. "Geopotential Height (Z500)", "Sea Level Pressure (SLP)"
  spatialResolution: string; // e.g. "0.25° x 0.25° (~28 km)", "0.1° x 0.1°", "Punto stazione"
  temporalResolution: string;// e.g. "Oraria / Snapshot 12:00 UTC"
  referenceTimestamp: string;// ISO timestamp
  climatologyBaseline: string;// e.g. "WMO 1991-2020 Standard Normal"
  domainName: string;
  isAnalyticalInterpretation: boolean;
}

// Synoptic pressure and flow structures
export interface SynopticPressureCenter {
  id: string;
  type: 'LOW' | 'HIGH' | 'CUT_OFF' | 'THERMAL_LOW';
  lat: number;
  lon: number;
  value: number; // hPa for SLP or gpm for Z500
  label: string;
  centralPressureAnomaly?: number; // vs 1991-2020
  deepeningRate24h?: number; // hPa/24h (negativo = approfondimento)
  movementVector?: string; // e.g. "Verso ESE a 35 km/h"
}

export interface SynopticTroughRidgeAxis {
  id: string;
  type: 'TROUGH' | 'RIDGE' | 'OMEGA_BLOCK' | 'COL';
  coordinates: [number, number][]; // [lon, lat] points tracing the axis
  tilt: 'Positivo (SW-NE)' | 'Neutro (N-S)' | 'Negativo (SE-NW)';
  dynamicIntensity: 'Debole' | 'Moderata' | 'Profonda / Baroclina';
  description: string;
}

export interface JetStreakItem {
  lat: number;
  lon: number;
  windSpeedKnots: number;
  windSpeedKmh: number;
  divergenceQuad: 'Uscita Sinistra (Forcing Conconvettivo)' | 'Ingresso Destro' | 'Asse Centrale Neutro';
  jetType: 'Getto Polare' | 'Getto Subtropicale' | 'Fusione Jet (Double Jet)';
}

export interface FrontalDiscontinuity {
  id: string;
  type: 'COLD' | 'WARM' | 'OCCLUDED' | 'STATIONARY' | 'UNDETERMINED';
  coordinates: [number, number][];
  thermalGradientCPer100km: number;
  confidenceScore: number; // 0-100%
  methodology: string; // e.g. "TFP (Thermal Front Parameter) su T850 + Convergenza Vento 10m"
}

// Timeframe snapshot in the evolution sequence
export interface SynopticEvolutionTimeframe {
  offsetHours: number; // -72, -48, -24, 0, 24, 48, 72, 120
  offsetLabel: string; // "T-72h", "T-48h", "T-24h", "T0 (Attuale)", "T+24h", "T+48h", "T+72h", "T+120h"
  validTimeUtc: string;
  dataTier: SynopticDataTier;
  dataSourceName: string;
  provenance: SynopticProvenanceMetadata;
  
  // Parametri sinottici macro
  pressureCenters: SynopticPressureCenter[];
  axes: SynopticTroughRidgeAxis[];
  jetStreaks: JetStreakItem[];
  fronts: FrontalDiscontinuity[];
  
  // Valori verticali estratti sopra la cella Presila (39.25°N, 16.25°E)
  presilaProfile: {
    z500Gpm: number;
    z500AnomalyGpm: number;
    t850C: number;
    t850AnomalyC: number;
    t500C?: number; // Temperatura a 500 hPa (~5500m) da modelli Open-Meteo
    slpHpa: number; // Pressione ridotta al livello del mare (MSLP)
    slpAnomalyHpa: number;
    vorticity500: number; // 10^-5 s^-1
    wind850SpeedKmh: number;
    wind850DirDeg: number;
    wind850DirName: string; // e.g. "NNE (Grecale)", "SW (Libeccio)"
    wind300SpeedKmh: number;
    wind300DirDeg: number;
    t2mEstimatedC: number;
    humidity700Pct: number;
    humidity850Pct: number;
    rain24hMm: number;
    precip6hMm?: number;
    precip12hMm?: number;
    precip48hMm?: number;
    precip72hMm?: number;
    convectivePrecipMm?: number;
    snowRisk?: boolean;
    slopeDistribution?: {
      tyrrhenianMm: number;
      ionianMm: number;
      presilaMm: number;
    };
    airMassSource: {
      regionName: string; // e.g. "Balcani / Russia (Artico-Continentale)"
      trajectorySector: string; // "N-NE" | "NW" | "W" | "SW" | "SE"
      thermalCharacteristics: string;
    };
    sstTirrenoC: number;
    sstIonioC: number;
  };

  // Sintesi diagnostica strutturata
  synopticSummary: {
    z500Structure: string;
    t850AirMass: string;
    slpConfiguration: string;
    jetPosition: string;
    movement24h: string;
    consequencesEurope: string;
    consequencesMediterranean: string;
    consequencesCalabria: string;
    localImpactPresila: string;
  };
}

// Synoptic Consistency Check Result
export interface SynopticConsistencyCheckResult {
  dominantPatternDetected:
    | 'DEPRESSIONE_MEDITERRANEA_PIOGGE'
    | 'SACCATURA_BALCANICA_FREDDA'
    | 'SACCATURA_ATLANTICA'
    | 'ANTICICLONE_SUBTROPICALE'
    | 'ANTICICLONE_AZZORRE'
    | 'CUT_OFF_CICLONICO'
    | 'TRANSIZIONE_MISTA'
    | 'ANTICICLONE_AFRICANO'
    | 'SACCATURA_BALCANICA'
    | 'GOCCIA_FREDDA'
    | 'CICLONE_MEDITERRANEO'
    | 'PALUDE_BARICA'
    | 'FLUSSO_UMIDO_OCCIDENTALE'
    | 'BLANDO_PROMONTORIO';
  confidenceScore: number; // 0-100%
  isPhysicallyConsistent: boolean;
  alertInconsistencyMessage?: string;
  criteriaValidation: {
    z500Check: { label: string; ok: boolean; detail: string };
    t850Check: { label: string; ok: boolean; detail: string };
    slpCheck: { label: string; ok: boolean; detail: string };
    wind850Check: { label: string; ok: boolean; detail: string };
    precipCheck: { label: string; ok: boolean; detail: string };
    vorticityCheck: { label: string; ok: boolean; detail: string };
    jetCheck: { label: string; ok: boolean; detail: string };
  };
  whatTheMapsSay: {
    z500: string;
    t850: string;
    slp: string;
    wind850: string;
    precip: string;
    conclusion: string;
  };
  presilaImpactChain: {
    t850: string;
    airMass: string;
    wind: string;
    humidity: string;
    precipitation: string;
    orography: string;
    celicoCasoleEffect: string;
  };
}

// 9-Steps Atlantic to Presila Cascade
export interface AtlanticToPresilaStep {
  stepNumber: number;
  regionCode: 'ATLANTIC' | 'W_EUROPE' | 'C_EUROPE' | 'W_MED' | 'C_MED' | 'ITALY' | 'CALABRIA' | 'PRESILA' | 'CELICO_CASOLE';
  regionName: string;
  dominantStructure: string;
  airMassOrigin: string;
  t850Typical: string;
  z500Typical: string;
  slpTypical: string;
  moistureAndAdvection: string;
  orographicInteraction: string;
  potentialPrecipitation: string;
  localAtmosphericResponse: string;
}

// Event Detection Catalog Item
export interface SynopticDetectedEvent {
  id: string;
  startDate: string;
  endDate: string;
  durationHours: number;
  eventType:
    | 'Saccatura Atlantica Baroclina'
    | 'Espansione Anticiclonica Subtropicale'
    | 'Ondata di Calore Sahariana'
    | 'Irruzione Fredda Artico-Continentale'
    | 'Cut-Off Ciclonico Tirrenico'
    | 'Ciclogenesi Mediterranea Orogrfica'
    | 'Gradiente Termico Severo / Fronte Freddo'
    | 'Stau Orogrfico Presila / Sila Occidentale'
    | 'Episodio di Foehn / Caduta di Vento'
    | 'Blocco Atmosferico a Omega'
    | 'Marine Heatwave Tirreno-Ionio';
  intensityCriterion: string; // Quantitative justification (e.g. "T850 > +22°C per > 72h con Z-score > +2.5σ")
  intensityTier: 'Moderata' | 'Severa' | 'Eccezionale / Storica';
  affectedDomain: string;
  drivingSynopticStructure: string;
  observedImpactCalabria: string;
  observedImpactCelicoCasole: string;
}

// Numerical Forecast Verification Record (Forecast vs Reality)
export interface ForecastVerificationCase {
  id: string;
  forecastModel: 'ECMWF IFS (0.1°)' | 'GFS (0.25°)' | 'ECMWF AIFS (AI)';
  initializationTimeUtc: string;
  leadTimeHours: 24 | 48 | 72;
  targetValidTimeUtc: string;
  variable: 'Z500' | 'T850' | 'SLP' | 'Temperatura 2m' | 'Precipitazioni 24h';
  forecastValue: number;
  reanalysisEra5Value: number;
  stationCelicoValue?: number;
  stationCasoleValue?: number;
  errorMae: number; // |Forecast - Reality|
  errorBias: number; // Forecast - Reality
  positionalErrorKm?: number; // Errore di traiettoria del minimo barico
  temporalLagHours?: number; // Ritardo o anticipo del fronte
  evaluationNotes: string;
}

// Ensemble Spread & Uncertainty
export interface EnsembleUncertaintyMetric {
  variable: 'Z500 a 500 hPa' | 'T850 a 850 hPa' | 'SLP al suolo' | 'Precipitazione 24h';
  leadTimeHours: 24 | 48 | 72 | 120 | 168;
  ensembleMean: number;
  ensembleMedian: number;
  deterministicValue: number;
  ensembleSpreadStdDev: number;
  percentile10: number;
  percentile90: number;
  uncertaintyClassification: 'Bassa Incertezza' | 'Media Incertezza' | 'Alta Incertezza';
  physicalCause: string;
}
