/**
 * SERVIZIO DI PATTERN RECOGNITION SINOTTICA (MATRICE DI CLASSIFICAZIONE BARICA MULTI-PATTERN)
 * Classifica in tempo reale la configurazione atmosferica a meso e macro scala
 * basandosi rigorosamente sui parametri fisici reali:
 * - MSLP al suolo (hPa)
 * - Geopotenziale Z500 (gpm)
 * - Temperatura a 850 hPa (°C)
 * - Direzione del Vento in quota/suolo (0° - 360°)
 * - Velocità del Vento (km/h)
 *
 * Fornisce per ogni pattern:
 * - Badge identificativo ad alto contrasto (testo Bianco #FFFFFF)
 * - Sintesi dinamica dell'impatto microclimatico sulla Presila Cosentina
 *   (Celico 820m s.l.m. e Casole Bruzio 671m s.l.m.)
 */

import {
  SynopticPatternId,
  SynopticPatternConfig,
  SYNOPTIC_PATTERNS_CONFIG,
  classifySynopticPatternCore,
  getSinotticaState
} from './unifiedSynopticState';

export type { SynopticPatternId, SynopticPatternConfig };
export { SYNOPTIC_PATTERNS_CONFIG, getSinotticaState };

export interface SynopticPatternResult extends SynopticPatternConfig {
  metrics: {
    mslp: number;
    z500: number;
    t850: number;
    windDir: number;
    windSpeed: number;
  };
  confidenceScore: number;
  diagnosticExplanation: string;
}

export function isAutumnWinterSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1 to 12
  return month >= 10 || month <= 3; // Ottobre, Novembre, Dicembre, Gennaio, Febbraio, Marzo
}

export interface SynopticPatternOptions {
  rain24h?: number;
  deltaZ500?: number;
  deltaMslp?: number;
  deltaT850?: number;
  t500?: number;
  timestamp?: number;
  bypassHysteresis?: boolean;
  forceNew?: boolean;
  cloudCover?: number;
  precipNow?: number;
  precipProb?: number;
}

interface SynopticHistorySample {
  timestamp: number;
  mslp: number;
  z500: number;
  t850: number;
  windDir: number;
  windSpeed: number;
}

interface SynopticStabilityStore {
  confirmedPatternId: SynopticPatternId | null;
  candidatePatternId: SynopticPatternId | null;
  candidateConsecutiveCycles: number;
  lastSyncTimestamp: number;
  history: SynopticHistorySample[];
}

const STABILITY_STORAGE_KEY = 'meteo_presila_synoptic_stability_v3';
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const MAX_HISTORY_SAMPLES = 40;

// Stato in memoria (condiviso e sincronizzato con localStorage in browser)
let inMemoryStabilityState: SynopticStabilityStore = {
  confirmedPatternId: null,
  candidatePatternId: null,
  candidateConsecutiveCycles: 0,
  lastSyncTimestamp: 0,
  history: []
};

function loadStabilityStore(): SynopticStabilityStore {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STABILITY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.history)) {
          inMemoryStabilityState = {
            confirmedPatternId: parsed.confirmedPatternId ?? null,
            candidatePatternId: parsed.candidatePatternId ?? null,
            candidateConsecutiveCycles: parsed.candidateConsecutiveCycles ?? 0,
            lastSyncTimestamp: parsed.lastSyncTimestamp ?? 0,
            history: parsed.history
          };
        }
      }
    } catch {
      // Ignora errori di parsing storage
    }
  }
  return inMemoryStabilityState;
}

function saveStabilityStore(state: SynopticStabilityStore) {
  inMemoryStabilityState = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STABILITY_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora errori storage
    }
  }
}

/**
 * Resetta il buffer di stabilità e l'isteresi (utile per test o cambio manuale forzato)
 */
export function resetSynopticStability() {
  inMemoryStabilityState = {
    confirmedPatternId: null,
    candidatePatternId: null,
    candidateConsecutiveCycles: 0,
    lastSyncTimestamp: 0,
    history: []
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STABILITY_STORAGE_KEY);
    } catch {
      // Ignora
    }
  }
}

/**
 * Restituisce lo stato attuale del filtro di stabilità e isteresi
 */
export function getSynopticStabilityState(): Readonly<SynopticStabilityStore> {
  return loadStabilityStore();
}

/**
 * Valutazione deterministica raw del pattern meteorologico basata sui parametri fisici.
 * Dà priorità assoluta al Geopotenziale Z500 e alla Temperatura T850 rispetto
 * alle micro-oscillazioni delle brezze al suolo.
 */
function evaluateRawSynopticPattern(
  safeMslp: number,
  safeZ500: number,
  safeT850: number,
  safeWindDir: number,
  safeWindSpeed: number,
  options?: SynopticPatternOptions
): { patternId: SynopticPatternId; confidenceScore: number; diagnostic: string } {
  return classifySynopticPatternCore({
    mslp: safeMslp,
    z500: safeZ500,
    t850: safeT850,
    t500: options?.t500,
    windDir: safeWindDir,
    windSpeed: safeWindSpeed,
    cloudCover: options?.cloudCover,
    precipProb: options?.precipProb,
    precipNow: options?.precipNow,
    rain24h: options?.rain24h,
    deltaZ500: options?.deltaZ500,
    deltaT850: options?.deltaT850
  });
}

/**
 * FUNZIONE CENTRALE RICHIESTA: identifySynopticPattern(mslp, z500, t850, windDir, windSpeed)
 * Algoritmo completo di Pattern Recognition meteorologica multi-parametro con:
 * 1. Filtro di stabilità temporale (Isteresi / Anti-Flicker):
 *    - Non cambia istantaneamente per un singolo spike di vento o pressione;
 *    - Richiede la conferma di parametri stabili per almeno 2 cicli di sync successivi.
 * 2. Buffer di media mobile sulle ultime 3 ore per smussare le fluttuazioni.
 * 3. Pesi di calcolo calibrati: Geopotenziale Z500 (0.40) e T850 (0.35) prioritari rispetto
 *    alla pressione al suolo (0.20) e alle micro-oscillazioni delle brezze (0.05).
 */
export function identifySynopticPattern(
  mslp: number,
  z500: number,
  t850: number,
  windDir: number,
  windSpeed: number,
  options?: SynopticPatternOptions
): SynopticPatternResult {
  const now = options?.timestamp ?? Date.now();

  // 1. Sanitizzazione parametri istantanei
  const safeMslp = typeof mslp === 'number' && !isNaN(mslp) ? mslp : 1015.0;
  const safeZ500 = typeof z500 === 'number' && !isNaN(z500) ? z500 : 5760;
  const safeT850 = typeof t850 === 'number' && !isNaN(t850) ? t850 : 13.0;
  const safeWindDir = typeof windDir === 'number' && !isNaN(windDir) ? ((windDir % 360) + 360) % 360 : 270;
  const safeWindSpeed = typeof windSpeed === 'number' && !isNaN(windSpeed) ? Math.max(0, windSpeed) : 10;

  // Se l'opzione richiede esplicitamente il bypass dell'isteresi (es. test unitari)
  if (options?.bypassHysteresis) {
    const raw = evaluateRawSynopticPattern(safeMslp, safeZ500, safeT850, safeWindDir, safeWindSpeed, options);
    const config = SYNOPTIC_PATTERNS_CONFIG[raw.patternId];
    return {
      ...config,
      metrics: {
        mslp: safeMslp,
        z500: safeZ500,
        t850: safeT850,
        windDir: safeWindDir,
        windSpeed: safeWindSpeed
      },
      confidenceScore: raw.confidenceScore,
      diagnosticExplanation: raw.diagnostic
    };
  }

  // 2. Caricamento e aggiornamento stato di stabilità temporale
  const state = loadStabilityStore();

  // Inserisci il nuovo campione nel buffer storico
  const newSample: SynopticHistorySample = {
    timestamp: now,
    mslp: safeMslp,
    z500: safeZ500,
    t850: safeT850,
    windDir: safeWindDir,
    windSpeed: safeWindSpeed
  };

  // Mantieni solo campioni all'interno della finestra temporale delle ultime 3 ore
  const recentHistory = state.history
    .filter(h => now - h.timestamp <= THREE_HOURS_MS)
    .concat(newSample)
    .slice(-MAX_HISTORY_SAMPLES);

  // 3. Calcolo parametri smussati con media mobile ponderata
  // Pesi del calcolo: Geopotenziale Z500 e Temperatura 850hPa prioritari
  let sumMslp = 0;
  let sumZ500 = 0;
  let sumT850 = 0;
  let sumU = 0;
  let sumV = 0;
  let sumSpeed = 0;
  const count = recentHistory.length;

  for (let i = 0; i < count; i++) {
    const s = recentHistory[i];
    // Peso temporale leggermente progressivo per dare valore alla persistenza
    const weight = 1 + (i / count) * 0.5;
    sumMslp += s.mslp * weight;
    sumZ500 += s.z500 * weight;
    sumT850 += s.t850 * weight;
    sumSpeed += s.windSpeed * weight;

    // Media vettoriale del vento per evitare discontinuità tra 359° e 1°
    const rad = (s.windDir * Math.PI) / 180;
    sumU += Math.sin(rad) * s.windSpeed * weight;
    sumV += Math.cos(rad) * s.windSpeed * weight;
  }

  const weightNorm = recentHistory.reduce((acc, _, i) => acc + (1 + (i / count) * 0.5), 0);
  const smoothedMslp = Number((sumMslp / weightNorm).toFixed(1));
  const smoothedZ500 = Math.round(sumZ500 / weightNorm);
  const smoothedT850 = Number((sumT850 / weightNorm).toFixed(1));
  const smoothedWindSpeed = Number((sumSpeed / weightNorm).toFixed(1));

  // Direzione risultante dalla media vettoriale
  let smoothedWindDir = safeWindDir;
  if (Math.abs(sumU) > 0.001 || Math.abs(sumV) > 0.001) {
    smoothedWindDir = Math.round((Math.atan2(sumU, sumV) * 180) / Math.PI);
    smoothedWindDir = ((smoothedWindDir % 360) + 360) % 360;
  }

  // 4. Valutazione del pattern candidato a partire dai parametri smussati
  const candidateResult = evaluateRawSynopticPattern(
    smoothedMslp,
    smoothedZ500,
    smoothedT850,
    smoothedWindDir,
    smoothedWindSpeed,
    options
  );
  const rawPatternId = candidateResult.patternId;

  // 5. Filtro di Isteresi Temporale (Anti-Flicker):
  // Il pattern non deve cambiare per un singolo spike; richiede almeno 2 cicli di sync consecutivi confermati.
  let confirmedId = state.confirmedPatternId;
  let candidateId = state.candidatePatternId;
  let candidateCycles = state.candidateConsecutiveCycles;

  // Eccezione di sicurezza meteorologica: ciclone profondo, flusso umido o smentita falsa goccia fredda
  const isSevereEmergency = smoothedMslp < 1000.0 && smoothedWindSpeed >= 38.0;
  const isAnticycloneOverride = rawPatternId === 'FLUSSO_UMIDO_OCCIDENTALE' && (confirmedId === 'ANTICICLONE_AZZORRE' || confirmedId === 'ANTICICLONE_AFRICANO');
  const isFalseCutOffOverride = confirmedId === 'GOCCIA_FREDDA' && rawPatternId !== 'GOCCIA_FREDDA';

  if (confirmedId === null || options?.forceNew || isSevereEmergency || isAnticycloneOverride || isFalseCutOffOverride) {
    // Primo avvio, forzatura o superamento categorico dell'anticiclone per stau
    confirmedId = rawPatternId;
    candidateId = null;
    candidateCycles = 0;
  } else if (rawPatternId === confirmedId) {
    // Il pattern rilevato coincide con quello confermato: stabilità preservata, reset candidato
    candidateId = null;
    candidateCycles = 0;
  } else {
    // Rilevato un pattern diverso dal confermato
    if (candidateId === rawPatternId) {
      candidateCycles += 1;
      // Se confermato per almeno 2 cicli consecutivi successivi -> transizione approvata!
      if (candidateCycles >= 2) {
        confirmedId = rawPatternId;
        candidateId = null;
        candidateCycles = 0;
      }
      // Altrimenti: mantiene ancora il pattern confermato precedente (isteresi attiva)
    } else {
      // Primo ciclo in cui appare questo nuovo candidato: registra candidato e mantieni pattern precedente
      candidateId = rawPatternId;
      candidateCycles = 1;
    }
  }

  // Salva il nuovo stato persistente
  state.confirmedPatternId = confirmedId;
  state.candidatePatternId = candidateId;
  state.candidateConsecutiveCycles = candidateCycles;
  state.lastSyncTimestamp = now;
  state.history = recentHistory;
  saveStabilityStore(state);

  // Genera il risultato basato sul pattern CONFERMATO stabile
  const activePatternId = confirmedId;
  const config = SYNOPTIC_PATTERNS_CONFIG[activePatternId];

  // Diagnostica con nota del filtro anti-flicker se applicabile
  let finalDiagnostic = candidateResult.diagnostic;
  if (candidateId && candidateId !== activePatternId) {
    finalDiagnostic += ` [Filtro Stabilità Attivo: Rilevata tendenza verso "${SYNOPTIC_PATTERNS_CONFIG[candidateId].badgeLabel}" in fase di conferma (ciclo 1/2)].`;
  }

  return {
    ...config,
    metrics: {
      mslp: smoothedMslp,
      z500: smoothedZ500,
      t850: smoothedT850,
      windDir: smoothedWindDir,
      windSpeed: smoothedWindSpeed
    },
    confidenceScore: candidateResult.confidenceScore,
    diagnosticExplanation: finalDiagnostic
  };
}

