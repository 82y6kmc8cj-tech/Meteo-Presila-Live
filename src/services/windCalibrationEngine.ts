/**
 * MOTORE DI AUTO-CALIBRAZIONE LOCALE DEL VENTO (MOS DIREZIONALE + APPRENDIMENTO DA CENTRALINE)
 *
 * Risolve la sovrastima sistematica delle raffiche e del vento medio delle griglie previsionali
 * (es. Open-Meteo/ICON-D2 che prevede 55-60 km/h mentre le centraline reali registrano 30-35 km/h),
 * introducendo:
 * 1. Matrice iniziale di smorzamento orografico differenziata per direzione (8 quadranti)
 *    e morfologia specifica delle stazioni di Celico (820m) e Casole Bruzio (671m).
 * 2. Auto-apprendimento progressivo tramite Media Mobile Esponenziale (EMA):
 *    ratio_osservato = clamp(raffica_reale / raffica_modello, 0.30, 1.05)
 *    nuovo_fattore = (vecchio_fattore * 0.85) + (ratio_osservato * 0.15)
 * 3. Persistenza locale (localStorage: "wind_calibration_matrix").
 * 4. Applicazione coerente a tutte le previsioni (widget 24h, bollettino domani, testi sintetici e modulo Vento).
 */

export type WindQuadrant = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const WIND_QUADRANTS: WindQuadrant[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export interface WindCalibrationMatrix {
  version: number;
  lastUpdated: number;
  celico: Record<WindQuadrant, number>;
  casole: Record<WindQuadrant, number>;
  samplesCount: {
    celico: Record<WindQuadrant, number>;
    casole: Record<WindQuadrant, number>;
  };
}

export const STORAGE_KEY_WIND_CALIBRATION = 'wind_calibration_matrix';

/**
 * Matrice Iniziale di Baseline Morfologica Presilana:
 *
 * CELICO (820m - Centro abitato su dorsale montana esposta a Est):
 * - Flussi da W / SW / S (180°-315°): 0.55 (forte attrito urbano e vallivo del Cannavino: 60 km/h -> ~33 km/h reali)
 * - Flussi da NE / E / SE (45°-135°): 0.72 (maggiore esposizione ai travasi orientali e brezze catabatiche)
 * - Altre direzioni (N, NW): 0.60
 *
 * CASOLE BRUZIO (671m - Conca pedemontana riparata):
 * - Venti occidentali/meridionali (S, SW, W, NW): 0.48 (forte smorzamento nel catino)
 * - Venti orientali/settentrionali (N, NE, E, SE): 0.45 (frequente calma di fondo o brezza debole)
 */
export const INITIAL_WIND_CALIBRATION_MATRIX: WindCalibrationMatrix = {
  version: 2,
  lastUpdated: 1732270000000,
  celico: {
    N: 0.60,
    NE: 0.72,
    E: 0.72,
    SE: 0.72,
    S: 0.55,
    SW: 0.55,
    W: 0.55,
    NW: 0.60
  },
  casole: {
    N: 0.60,
    NE: 0.72,
    E: 0.72,
    SE: 0.72,
    S: 0.55,
    SW: 0.55,
    W: 0.55,
    NW: 0.60
  },
  samplesCount: {
    celico: { N: 0, NE: 0, E: 0, SE: 0, S: 0, SW: 0, W: 0, NW: 0 },
    casole: { N: 0, NE: 0, E: 0, SE: 0, S: 0, SW: 0, W: 0, NW: 0 }
  }
};

/**
 * Converte i gradi azimutali (0° - 360°) nel quadrante meteorologico standard a 8 settori
 */
export function degreesToQuadrant(deg: number): WindQuadrant {
  const norm = ((deg % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return 'N';
  if (norm >= 22.5 && norm < 67.5) return 'NE';
  if (norm >= 67.5 && norm < 112.5) return 'E';
  if (norm >= 112.5 && norm < 157.5) return 'SE';
  if (norm >= 157.5 && norm < 202.5) return 'S';
  if (norm >= 202.5 && norm < 247.5) return 'SW';
  if (norm >= 247.5 && norm < 292.5) return 'W';
  return 'NW';
}

/**
 * Normalizza il nome stazione
 */
export function normalizeStationKey(station: string): 'celico' | 'casole' {
  const s = station.toLowerCase();
  return s.includes('cas') ? 'casole' : 'celico';
}

/**
 * Carica la matrice di calibrazione da localStorage, unendo i valori appresi con la baseline
 */
export function loadWindCalibrationMatrix(): WindCalibrationMatrix {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...INITIAL_WIND_CALIBRATION_MATRIX };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_WIND_CALIBRATION);
    if (!raw) return { ...INITIAL_WIND_CALIBRATION_MATRIX };

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...INITIAL_WIND_CALIBRATION_MATRIX };

    // Validazione e sanitizzazione campi
    const cleanCelico: Record<WindQuadrant, number> = { ...INITIAL_WIND_CALIBRATION_MATRIX.celico };
    const cleanCasole: Record<WindQuadrant, number> = { ...INITIAL_WIND_CALIBRATION_MATRIX.casole };
    const cleanSamples = {
      celico: { ...INITIAL_WIND_CALIBRATION_MATRIX.samplesCount.celico },
      casole: { ...INITIAL_WIND_CALIBRATION_MATRIX.samplesCount.casole }
    };

    const isLegacyVersion = (parsed.version || 1) < INITIAL_WIND_CALIBRATION_MATRIX.version;

    WIND_QUADRANTS.forEach((q) => {
      if (typeof parsed.celico?.[q] === 'number' && !isNaN(parsed.celico[q])) {
        cleanCelico[q] = Math.min(1.05, Math.max(0.30, Number(parsed.celico[q].toFixed(3))));
      }
      if (!isLegacyVersion && typeof parsed.casole?.[q] === 'number' && !isNaN(parsed.casole[q])) {
        cleanCasole[q] = Math.min(1.05, Math.max(0.30, Number(parsed.casole[q].toFixed(3))));
      }
      if (typeof parsed.samplesCount?.celico?.[q] === 'number') {
        cleanSamples.celico[q] = parsed.samplesCount.celico[q];
      }
      if (!isLegacyVersion && typeof parsed.samplesCount?.casole?.[q] === 'number') {
        cleanSamples.casole[q] = parsed.samplesCount.casole[q];
      }
    });

    return {
      version: INITIAL_WIND_CALIBRATION_MATRIX.version,
      lastUpdated: parsed.lastUpdated || Date.now(),
      celico: cleanCelico,
      casole: cleanCasole,
      samplesCount: cleanSamples
    };
  } catch (err) {
    console.warn('[WindCalibration] Errore lettura matrice calibrazione:', err);
    return { ...INITIAL_WIND_CALIBRATION_MATRIX };
  }
}

/**
 * Salva la matrice aggiornata su localStorage
 */
export function saveWindCalibrationMatrix(matrix: WindCalibrationMatrix): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    matrix.lastUpdated = Date.now();
    window.localStorage.setItem(STORAGE_KEY_WIND_CALIBRATION, JSON.stringify(matrix));
  } catch (err) {
    console.warn('[WindCalibration] Impossibile salvare matrice:', err);
  }
}

/**
 * Ripristina la matrice alle impostazioni orografiche predefinite
 */
export function resetWindCalibrationToDefaults(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY_WIND_CALIBRATION);
  } catch {}
}

/**
 * Restituisce il coefficiente di smorzamento calibrato per stazione e direzione azimutale
 */
export function getCalibratedWindFactor(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  degrees: number = 270
): number {
  const key = normalizeStationKey(station);
  const quad = degreesToQuadrant(degrees);
  const matrix = loadWindCalibrationMatrix();
  const factor = matrix[key][quad];

  if (typeof factor === 'number' && !isNaN(factor) && factor >= 0.30 && factor <= 1.05) {
    return factor;
  }

  return INITIAL_WIND_CALIBRATION_MATRIX[key][quad];
}

/**
 * Motore di Auto-Apprendimento Progressivo da Rilevazioni Reali delle Centraline:
 *
 * Quando la centralina rileva una raffica reale valida e il modello grezzo indicava >= 15 km/h:
 * 1. ratio_osservato = clamp(raffica_reale / raffica_modello, 0.30, 1.05)
 * 2. nuovo_fattore = (vecchio_fattore * 0.85) + (ratio_osservato * 0.15)
 * 3. Aggiorna e persiste la matrice per il quadrante corrispondente.
 */
const lastWindSampleMap: Record<'celico' | 'casole', { timestamp: number; gust: number; quadrant: WindQuadrant } | null> = {
  celico: null,
  casole: null
};
const WIND_LEARN_THROTTLE_MS = 10 * 60 * 1000;

export function learnWindCalibration(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  degrees: number,
  rawModelGust: number,
  realStationGust: number
): {
  updated: boolean;
  station: 'celico' | 'casole';
  quadrant: WindQuadrant;
  oldFactor: number;
  newFactor: number;
  ratioObserved: number;
} | null {
  // Filtro antispike e soglia minima di ventilazione modello
  if (
    typeof rawModelGust !== 'number' ||
    rawModelGust < 15 ||
    typeof realStationGust !== 'number' ||
    realStationGust <= 0 ||
    realStationGust >= 180 ||
    isNaN(realStationGust)
  ) {
    return null;
  }

  const stationKey = normalizeStationKey(station);
  const quadrant = degreesToQuadrant(degrees);
  const now = Date.now();
  const prev = lastWindSampleMap[stationKey];
  if (
    prev &&
    prev.quadrant === quadrant &&
    now - prev.timestamp < WIND_LEARN_THROTTLE_MS &&
    Math.abs(prev.gust - realStationGust) < 2.5
  ) {
    return null;
  }

  const matrix = loadWindCalibrationMatrix();

  const oldFactor = matrix[stationKey][quadrant] ?? INITIAL_WIND_CALIBRATION_MATRIX[stationKey][quadrant];

  // Rapporto reale osservato clampato tra 0.30 e 1.05
  const ratioObserved = Math.min(1.05, Math.max(0.30, realStationGust / rawModelGust));

  // Media Mobile Esponenziale (EMA): 85% memoria storica + 15% nuovo campione
  const newFactorUnclamped = oldFactor * 0.85 + ratioObserved * 0.15;
  const newFactor = Math.min(1.05, Math.max(0.30, Number(newFactorUnclamped.toFixed(3))));

  // Aggiorna matrice
  matrix[stationKey][quadrant] = newFactor;
  matrix.samplesCount[stationKey][quadrant] = (matrix.samplesCount[stationKey][quadrant] || 0) + 1;
  saveWindCalibrationMatrix(matrix);
  lastWindSampleMap[stationKey] = { timestamp: now, gust: realStationGust, quadrant };

  return {
    updated: true,
    station: stationKey,
    quadrant,
    oldFactor,
    newFactor,
    ratioObserved: Number(ratioObserved.toFixed(3))
  };
}

/**
 * Calibra il vento grezzo del modello per una data stazione e direzione:
 * Applica il fattore orografico appreso alla raffica e al vento medio.
 */
export function calibrateWind(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  degrees: number,
  rawGust: number,
  rawSpeed?: number
): {
  calibratedGust: number;
  calibratedSpeed: number;
  factorUsed: number;
  quadrant: WindQuadrant;
} {
  const stationKey = normalizeStationKey(station);
  const quadrant = degreesToQuadrant(degrees);
  const factor = getCalibratedWindFactor(stationKey, degrees);

  const safeRawGust = Math.max(0, rawGust || 0);
  const safeRawSpeed = rawSpeed != null ? Math.max(0, rawSpeed) : Math.round(safeRawGust * 0.65);

  // La raffica subisce il fattore di smorzamento orografico calibrato
  const calibratedGust = Math.max(1, Math.round(safeRawGust * factor));

  // Il vento medio subisce smorzamento proporzionale (non deve mai superare la raffica)
  // Per il vento medio usiamo un fattore leggermente superiore per preservare il gust ratio fisico (1.3x - 1.6x)
  const speedFactor = Math.min(1.0, factor * 1.15);
  const calibratedSpeed = Math.min(calibratedGust, Math.max(0, Math.round(safeRawSpeed * speedFactor)));

  return {
    calibratedGust,
    calibratedSpeed,
    factorUsed: factor,
    quadrant
  };
}

/**
 * Restituisce i dettagli diagnostici attuali della matrice per visualizzazione UI o debug
 */
export function getWindCalibrationDiagnostics(station: 'celico' | 'casole' | 'CELICO' | 'CASOLE') {
  const key = normalizeStationKey(station);
  const matrix = loadWindCalibrationMatrix();

  return {
    station: key === 'celico' ? 'Celico (820m)' : 'Casole Bruzio (671m)',
    stationKey: key,
    matrix: matrix[key],
    baseline: INITIAL_WIND_CALIBRATION_MATRIX[key],
    samples: matrix.samplesCount[key],
    lastUpdated: matrix.lastUpdated
  };
}
