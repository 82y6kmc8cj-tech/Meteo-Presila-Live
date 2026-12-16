/**
 * Meteorological Data Hub - Core Types & State Definitions
 * Architettura centralizzata di acquisizione, validazione e distribuzione dati
 */

import { LineameteoDailyEntry } from '../../data/lineameteoDailyRecords';
import { PwsObservationData } from '../../types';

export type DataStatusState =
  | 'LIVE'
  | 'AGGIORNATO'
  | 'STORICO'
  | 'PROVVISORIO'
  | 'DEFINITIVO'
  | 'FORECAST'
  | 'NON DISPONIBILE';

/**
 * Standard Weather Record conforme alla specifica Punto 8:
 * - station_id
 * - data (YYYY-MM-DD)
 * - ora (HH:MM:SS)
 * - timestamp (epoch ms)
 * - temperatura
 * - umidità
 * - pressione
 * - vento
 * - direzione_vento
 * - precipitazione
 * - fonte
 * - timestamp_fonte
 * - stato_dato
 */
export interface StandardWeatherRecord {
  station_id: string;
  data: string;
  ora: string;
  timestamp: number;
  temperatura: number | null;
  temperatura_min_giorno?: number | null;
  temperatura_max_giorno?: number | null;
  temperatura_media_giorno?: number | null;
  umidita: number | null;
  pressione: number | null;
  vento: number | null;
  raffica_vento?: number | null;
  direzione_vento: number | null;
  direzione_vento_bussola?: string;
  precipitazione: number | null;
  precipitazione_giornaliera?: number | null;
  solar_radiation?: number | null;
  uv_index?: number | null;
  fonte: 'Wunderground' | 'LineaMeteo' | 'ECMWF' | 'ERA5' | 'Radar' | 'Satellite' | 'Weathercloud';
  timestamp_fonte: number;
  stato_dato: DataStatusState;
  raw_source_ref?: string;
}

/**
 * Stato della fonte per la Tabella "DATA STATUS" (Punto 16)
 */
export interface SourceServiceStatus {
  id: string;
  fonte: 'Wunderground' | 'LineaMeteo' | 'ECMWF' | 'ERA5' | 'Satellite' | 'Radar' | 'Weathercloud';
  stazioneServizio: string;
  ultimoDato: string;
  timestamp: number;
  stato: DataStatusState;
  statoVisuale: '🟢' | '🟡' | '🔴';
  ritardo: string;
  ritardoMinuti: number;
  note: string;
}

/**
 * Stato di sincronizzazione di ciascun modulo dell'applicazione (Punto 5 & 16)
 */
export interface ModuleState {
  moduleId: string;
  moduleName: string;
  primarySource: string;
  lastTimestampUsed: number;
  lastDateFormatted: string;
  isUpToDate: boolean;
  isStaleYesterday: boolean;
  statusDescription: string;
}

/**
 * Modello Previsionale (ECMWF, GFS) - Punto 11
 */
export interface ModelRunInfo {
  model: 'ECMWF IFS' | 'GFS ENS' | 'ICON-EU';
  runTimeUtc: string; // es. "00 UTC", "06 UTC", "12 UTC", "18 UTC"
  runDate: string; // YYYY-MM-DD
  acquiredAtRome: string; // HH:MM
  acquiredTimestamp: number;
  validityRange: string;
  headline: string;
}

/**
 * Dati Sinottici Centralizzati (Punto 12)
 */
export interface SynopticDataState {
  lastRunUtc: string;
  timestampRome: string;
  acquiredTimestamp: number;
  fields: {
    z500Available: boolean;
    t850Available: boolean;
    slpAvailable: boolean;
    wind850Available: boolean;
    wind300Available: boolean;
    precipAvailable: boolean;
    temp2mAvailable: boolean;
    humidityAvailable: boolean;
    vorticityAvailable: boolean;
    sstAvailable: boolean;
  };
  summaryText: string;
}

/**
 * Risultato del Test Obbligatorio di Coerenza (Punto 17)
 */
export interface ObligatoryTestResult {
  timestampTest: string;
  celicoWunderground: {
    stationId: string;
    temperature: number | null;
    timestamp: number;
    formattedTime: string;
    isLive: boolean;
    freshnessNote: string;
  };
  celicoLineameteo: {
    stationId: string;
    lastConsolidatedDate: string;
    lastConsolidatedTempAvg: number | null;
    timestamp: number;
    formattedTime: string;
    isConsolidated: boolean;
  };
  celicoDiffNote: string;
  casoleWunderground: {
    stationId: string;
    temperature: number | null;
    timestamp: number;
    formattedTime: string;
    isLive: boolean;
    freshnessNote: string;
  };
  casoleLineameteo: {
    stationId: string;
    lastConsolidatedDate: string;
    lastConsolidatedTempAvg: number | null;
    timestamp: number;
    formattedTime: string;
    isConsolidated: boolean;
  };
  casoleDiffNote: string;
  modulesChecked: ModuleState[];
  staleModulesCount: number;
  overallPassed: boolean;
  diagnosticMessage: string;
}

/**
 * Report di avvio (Punto 14)
 */
export interface StartupIngestionReport {
  timestamp: string;
  currentRomeTime: string;
  celicoWuStatus: string;
  casoleWuStatus: string;
  lineameteoStatus: string;
  newObservationsIngested: number;
  modulesUpdated: string[];
  modelsActive: string[];
  unchangedDatasets: string[];
  isHealthy: boolean;
}

/**
 * Snapshot completo emesso dal DATA_HUB
 */
export interface DataHubSnapshot {
  systemClockRome: string;
  systemTimeFormatted: string;
  lastGlobalSyncTimestamp: number;
  isSyncing: boolean;
  
  // Live Records
  liveCelico: StandardWeatherRecord | null;
  liveCasole: StandardWeatherRecord | null;
  rawPwsCelico: PwsObservationData | null;
  rawPwsCasole: PwsObservationData | null;

  // Official LineaMeteo Datasets (Distinzione assoluta Punto 4)
  celicoDailyOfficial: LineameteoDailyEntry[];
  casoleDailyOfficial: LineameteoDailyEntry[];
  celicoProvisionalToday: LineameteoDailyEntry | null;
  casoleProvisionalToday: LineameteoDailyEntry | null;

  // Modelli e Sinottica (Punti 11 e 12)
  modelRuns: ModelRunInfo[];
  synopticState: SynopticDataState;

  // Fonti e Moduli (Punto 16)
  sourcesStatus: SourceServiceStatus[];
  moduleStatuses: ModuleState[];

  // Report diagnostici
  startupReport: StartupIngestionReport | null;
  lastTestResult: ObligatoryTestResult | null;
}
