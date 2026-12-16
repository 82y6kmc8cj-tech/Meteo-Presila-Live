import { PwsObservationData, WeatherRecord } from '../types';
import {
  CELICO_DICEMBRE_2026_DAILY,
  CASOLE_DICEMBRE_2026_DAILY,
  CELICO_NOVEMBRE_2026_DAILY,
  CASOLE_NOVEMBRE_2026_DAILY,
  CELICO_OTTOBRE_2026_DAILY,
  CASOLE_OTTOBRE_2026_DAILY,
  CELICO_SETTEMBRE_2026_DAILY,
  CELICO_SETTEMBRE_2025_DAILY,
  CASOLE_SETTEMBRE_2026_DAILY,
  LineameteoDailyEntry,
  getLineameteoDailyRecordsForMonth
} from '../data/lineameteoDailyRecords';

export interface StationDailyLog {
  date: string; // YYYY-MM-DD
  year: number;
  month: number;
  day: number;
  tempMax: number;
  tempMin: number;
  tempAvg: number;
  humidityAvg: number;
  pressureAvg: number;
  precipTotal: number;
  windSpeedAvg: number;
  windGustMax: number;
  solarMax: number;
  uvMax: number;
  samplesCount: number;
  lastUpdated: string;
  source?: string;
  stationId?: string;
}

const STORAGE_KEY_ICASAL84_DAILY = 'meteo_casole_daily_logs_v1';
const STORAGE_KEY_CELICO_DAILY = 'meteo_celico_daily_logs_v1';
const STORAGE_KEY_SNAPSHOTS = 'meteo_casole_recent_snapshots_v1';

// Data massima consentita per le osservazioni consolidate ufficiali: ieri (giornata conclusa a mezzanotte nel fuso Europe/Rome)
// Il giorno odierno è in corso ed è gestito separatamente come Provvisorio/In corso.
export function getMaxObservedDate(): string {
  const d = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
  const [y, m, day] = parts.split('-').map(Number);
  const prev = new Date(y, m - 1, day - 1);
  const py = prev.getFullYear();
  const pm = String(prev.getMonth() + 1).padStart(2, '0');
  const pd = String(prev.getDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

export const MAX_OBSERVED_DATE = getMaxObservedDate();

function getStorageKeyForStation(stationId: string = 'ICASAL84'): string {
  const norm = stationId.toUpperCase();
  if (norm.includes('CELIC') || norm.includes('2610')) {
    return STORAGE_KEY_CELICO_DAILY;
  }
  return STORAGE_KEY_ICASAL84_DAILY;
}

/**
 * Converte un record giornaliero Lineameteo in StationDailyLog
 */
export function lineameteoEntryToDailyLog(entry: LineameteoDailyEntry): StationDailyLog {
  return {
    date: entry.date,
    year: entry.year,
    month: entry.month,
    day: entry.day,
    tempMax: entry.tempMax,
    tempMin: entry.tempMin,
    tempAvg: entry.tempAvg,
    humidityAvg: entry.humidityAvg,
    pressureAvg: entry.pressureAvg,
    precipTotal: entry.precipTotal,
    windSpeedAvg: entry.windSpeedAvg,
    windGustMax: entry.windGustMax,
    solarMax: entry.solarMax,
    uvMax: entry.uvMax,
    samplesCount: 24, // 24 rilevazioni orarie / medie giornaliere
    lastUpdated: new Date().toISOString(),
    source: entry.source || 'Archivio Lineameteo',
    stationId: entry.stationId
  };
}
function getAllConsolidatedDailyRecords(isCelico: boolean): LineameteoDailyEntry[] {
  return isCelico
    ? [
        ...CELICO_DICEMBRE_2026_DAILY,
        ...CELICO_NOVEMBRE_2026_DAILY,
        ...CELICO_OTTOBRE_2026_DAILY,
        ...CELICO_SETTEMBRE_2026_DAILY,
        ...CELICO_SETTEMBRE_2025_DAILY
      ]
    : [
        ...CASOLE_DICEMBRE_2026_DAILY,
        ...CASOLE_NOVEMBRE_2026_DAILY,
        ...CASOLE_OTTOBRE_2026_DAILY,
        ...CASOLE_SETTEMBRE_2026_DAILY
      ];
}

/**
 * Sincronizza i dati giornalieri direttamente dall'archivio ufficiale di LineaMeteo #2610
 * o LineaMeteo #3124 per la stazione selezionata.
 */
export function syncLineameteoDailyArchive(stationId: string = 'CELICO_2610'): {
  syncedCount: number;
  logs: Record<string, StationDailyLog>;
} {
  try {
    const key = getStorageKeyForStation(stationId);
    const isCelico = stationId.toUpperCase().includes('CELIC') || stationId.toUpperCase().includes('2610');

    const freshLogs: Record<string, StationDailyLog> = {};
    const entries = getAllConsolidatedDailyRecords(isCelico);

    let addedCount = 0;
    const maxDate = getMaxObservedDate();
    entries.forEach(entry => {
      // Regola fondamentale: escludere rigorosamente date future o giorni in corso non consolidati
      if (entry.date <= maxDate) {
        const log = lineameteoEntryToDailyLog(entry);
        freshLogs[entry.date] = log;
        addedCount++;
      }
    });

    localStorage.setItem(key, JSON.stringify(freshLogs));
    return { syncedCount: addedCount, logs: freshLogs };
  } catch (err) {
    console.error('Errore sincronizzazione archivio LineaMeteo:', err);
    return { syncedCount: 0, logs: getStationDailyLogs(stationId) };
  }
}

/**
 * Salva l'istantanea live esclusivamente per la memoria temporanea delle ultime 24h.
 * REGOLA ASSOLUTA DEL CAPITOLATO (Punto 1 e 2):
 * Weather Underground NON deve essere MAI utilizzato per costruire, aggregare o correggere l'archivio giornaliero.
 */
export function recordStationObservation(obs: PwsObservationData, _stationId: string = 'ICASAL84'): void {
  try {
    // Mantiene solo gli ultimi 50 pacchetti per il grafico telemetrico real-time
    const rawSnapshots = localStorage.getItem(STORAGE_KEY_SNAPSHOTS);
    const snapshots: PwsObservationData[] = rawSnapshots ? JSON.parse(rawSnapshots) : [];
    snapshots.push(obs);
    if (snapshots.length > 50) snapshots.shift();
    localStorage.setItem(STORAGE_KEY_SNAPSHOTS, JSON.stringify(snapshots));
  } catch (err) {
    console.warn('Errore salvataggio snapshot live in localStorage:', err);
  }
}

/**
 * Returns all saved daily logs grouped by date for the specified station.
 * REGOLA ASSOLUTA: Filtra rigorosamente qualsiasi record con data futura (> ieri).
 */
export function getStationDailyLogs(stationId: string = 'ICASAL84'): Record<string, StationDailyLog> {
  const isCelico = stationId.toUpperCase().includes('CELIC') || stationId.toUpperCase().includes('2610');
  const maxDate = getMaxObservedDate();
  try {
    const key = getStorageKeyForStation(stationId);
    const raw = localStorage.getItem(key);
    let parsed: Record<string, StationDailyLog> = raw ? JSON.parse(raw) : {};

    // Inizializzazione automatica per Celico o Casole se vuoti
    if (Object.keys(parsed).length === 0) {
      parsed = {};
      const sourceList = getAllConsolidatedDailyRecords(isCelico);

      sourceList.forEach(entry => {
        if (entry.date <= maxDate) {
          const log = lineameteoEntryToDailyLog(entry);
          log.stationId = isCelico ? '2610' : 'ICASAL84';
          parsed[entry.date] = log;
        }
      });
      localStorage.setItem(key, JSON.stringify(parsed));
    } else {
      // Integrazione automatica dei dati consolidati (es. Dicembre 2026) se mancanti nella cache locale
      let needsUpdate = false;
      const sourceList = getAllConsolidatedDailyRecords(isCelico);
      sourceList.forEach(entry => {
        if (entry.date <= maxDate && !parsed[entry.date]) {
          const log = lineameteoEntryToDailyLog(entry);
          log.stationId = isCelico ? '2610' : 'ICASAL84';
          parsed[entry.date] = log;
          needsUpdate = true;
        }
      });
      if (needsUpdate) {
        localStorage.setItem(key, JSON.stringify(parsed));
      }
    }

    // Filtro attivo: elimina qualsiasi giorno con data futura
    const sanitized: Record<string, StationDailyLog> = {};
    for (const [d, log] of Object.entries(parsed)) {
      if (d <= maxDate) {
        sanitized[d] = log;
      }
    }

    return sanitized;
  } catch {
    // Fallback in-memory garantito e rigorosamente <= maxDate
    const map: Record<string, StationDailyLog> = {};
    const sourceList = getAllConsolidatedDailyRecords(isCelico);

    sourceList.forEach(e => {
      if (e.date <= maxDate) {
        map[e.date] = lineameteoEntryToDailyLog(e);
      }
    });
    return map;
  }
}

/**
 * Computes monthly summaries from saved station logs.
 */
export function getMonthlyStationSummaries(targetYear?: number, stationId: string = 'ICASAL84'): Array<{
  year: number;
  month: number;
  monthName: string;
  tempAvg: number;
  tempMax: number;
  tempMin: number;
  meanTempMax: number;
  meanTempMin: number;
  precipTotal: number;
  rainyDays: number;
  daysLogged: number;
  daysInMonth: number;
  isProvisional: boolean;
}> {
  const logs = Object.values(getStationDailyLogs(stationId));
  const monthNames = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
  ];

  const map: Record<string, {
    year: number;
    month: number;
    temps: number[];
    maxs: number[];
    mins: number[];
    precip: number;
    rainyDays: number;
    daysCount: number;
  }> = {};

  logs.forEach(log => {
    if (targetYear && log.year !== targetYear) return;
    const key = `${log.year}-${String(log.month).padStart(2, '0')}`;
    if (!map[key]) {
      map[key] = {
        year: log.year,
        month: log.month,
        temps: [],
        maxs: [],
        mins: [],
        precip: 0,
        rainyDays: 0,
        daysCount: 0
      };
    }
    map[key].temps.push(log.tempAvg);
    map[key].maxs.push(log.tempMax);
    map[key].mins.push(log.tempMin);
    map[key].precip += log.precipTotal;
    if (log.precipTotal >= 1.0) map[key].rainyDays++;
    map[key].daysCount++;
  });

  return Object.entries(map).map(([key, data]) => {
    const tempAvg = data.temps.length > 0 
      ? Number((data.temps.reduce((a, b) => a + b, 0) / data.temps.length).toFixed(1))
      : 0;
    const tempMax = data.maxs.length > 0 ? Math.max(...data.maxs) : 0;
    const tempMin = data.mins.length > 0 ? Math.min(...data.mins) : 0;
    const meanTempMax = data.maxs.length > 0
      ? Number((data.maxs.reduce((a, b) => a + b, 0) / data.maxs.length).toFixed(1))
      : 0;
    const meanTempMin = data.mins.length > 0
      ? Number((data.mins.reduce((a, b) => a + b, 0) / data.mins.length).toFixed(1))
      : 0;
    const daysInMonth = new Date(data.year, data.month, 0).getDate();
    const isProvisional = data.daysCount < daysInMonth;

    return {
      year: data.year,
      month: data.month,
      monthName: monthNames[data.month - 1],
      tempAvg,
      tempMax,
      tempMin,
      meanTempMax,
      meanTempMin,
      precipTotal: Number(data.precip.toFixed(1)),
      rainyDays: data.rainyDays,
      daysLogged: data.daysCount,
      daysInMonth,
      isProvisional
    };
  }).sort((a, b) => (b.year - a.year) || (b.month - a.month));
}

/**
 * Exports the saved station logs as CSV file for Excel or Numbers.
 */
export function exportStationLogsCSV(stationId: string = 'ICASAL84'): void {
  const logs = Object.values(getStationDailyLogs(stationId)).sort((a, b) => a.date.localeCompare(b.date));
  if (logs.length === 0) {
    console.warn('Nessun dato locale ancora registrato dalla stazione.');
    return;
  }

  const headers = [
    'Data', 'Anno', 'Mese', 'Giorno',
    'T_Media_C', 'T_Max_C', 'T_Min_C',
    'Umidita_Media_%', 'Pressione_hPa',
    'Pioggia_mm', 'Vento_Medio_kmh', 'Raffica_Max_kmh',
    'Radiazione_Max_Wm2', 'UV_Max', 'Campionamenti', 'Fonte_Dati', 'Stazione', 'Ultimo_Aggiornamento'
  ];

  const rows = logs.map(l => [
    l.date, l.year, l.month, l.day,
    l.tempAvg.toString().replace('.', ','),
    l.tempMax.toString().replace('.', ','),
    l.tempMin.toString().replace('.', ','),
    l.humidityAvg,
    l.pressureAvg.toString().replace('.', ','),
    l.precipTotal.toString().replace('.', ','),
    l.windSpeedAvg.toString().replace('.', ','),
    l.windGustMax.toString().replace('.', ','),
    l.solarMax.toString().replace('.', ','),
    l.uvMax.toString().replace('.', ','),
    l.samplesCount,
    l.source || 'Archivio Ufficiale',
    stationId,
    l.lastUpdated
  ]);

  const csvContent = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const stationLabel = stationId.includes('CELIC') || stationId.includes('2610') ? 'Celico_2610_Lineameteo' : 'ICASAL84_Casole';
  a.download = `Stazione_${stationLabel}_Storico_Registrato_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
