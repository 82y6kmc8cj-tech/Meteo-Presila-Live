/**
 * MOTORE DI AUTO-CALIBRAZIONE TERMICA LOCALE (MOS TERMICO SILENZIOSO IN BACKGROUND)
 *
 * Sistema di auto-apprendimento termico invisibile nell'interfaccia utente.
 * Persiste in localStorage sotto `thermal_calibration_matrix`, separato per stazione
 * (`celico`, `casole`) e suddiviso in 4 regimi atmosferici/orari:
 * 1. NIGHT_CLEAR_CALM: Notte con cielo sereno/poco nuvoloso (cloud_cover < 40%) e vento debole
 *    -> cattura le inversioni termiche forti di Casole Bruzio e il raffreddamento radiativo.
 * 2. NIGHT_CLOUDY_WINDY: Notte nuvolosa (cloud_cover >= 40%) o ventilata.
 * 3. DAY_SUNNY: Ore diurne soleggiate (cloud_cover < 50%, ore 10:00–17:00)
 *    -> cattura il maggior riscaldamento della conca di Casole rispetto ai crinali di Celico.
 * 4. DAY_CLOUDY_RAINY: Ore diurne nuvolose/piovose.
 *
 * Aggiornamento progressivo via Media Mobile Esponenziale (EMA):
 *   delta_T = clamp(T_reale_stazione - T_modello_OpenMeteo_ora_corrente, -4.5, +4.5)
 *   nuovo_delta = (vecchio_delta * 0.85) + (delta_T * 0.15)
 *
 * REGOLA DI INTEGRITÀ ASSOLUTA:
 * Non altera MAI i dati in tempo reale delle centraline LineaMeteo (#2610 e #3124) né lo slot "Adesso".
 * Viene applicato esclusivamente alle previsioni future di Open-Meteo (24h future, Domani 4 fasce, Tendenza 3 giorni).
 */

export type ThermalRegime =
  | 'NIGHT_CLEAR_CALM'
  | 'NIGHT_CLOUDY_WINDY'
  | 'DAY_SUNNY'
  | 'DAY_CLOUDY_RAINY';

export const THERMAL_REGIMES: ThermalRegime[] = [
  'NIGHT_CLEAR_CALM',
  'NIGHT_CLOUDY_WINDY',
  'DAY_SUNNY',
  'DAY_CLOUDY_RAINY'
];

export const CURRENT_THERMAL_MATRIX_VERSION = 2;
export const STORAGE_KEY_THERMAL_CALIBRATION = 'thermal_calibration_matrix';

interface StationThermalSampleMeta {
  hourKey: string;
  temp: number;
  timestamp: number;
}

export interface ThermalCalibrationMatrix {
  version: number;
  lastUpdated: number;
  celico: Record<ThermalRegime, number>;
  casole: Record<ThermalRegime, number>;
  samplesCount: {
    celico: Record<ThermalRegime, number>;
    casole: Record<ThermalRegime, number>;
  };
  lastSampleMeta?: {
    celico?: StationThermalSampleMeta;
    casole?: StationThermalSampleMeta;
  };
  inversionObservedInCalmNight?: boolean;
  lastInversionCheck?: {
    timestamp: number;
    celicoTemp: number;
    casoleTemp: number;
    isInversion: boolean;
  };
}

export interface ThermalConditionContext {
  hour: number;
  cloudCover: number;
  windSpeed: number;
  rainMm?: number;
  weatherCode?: number;
  isoHourKey?: string;
}

/**
 * Baseline microclimatica iniziale neutra della Presila Cosentina (Versione 2):
 * - Gradiente altitudinale fisico reale di base: Celico (820m s.l.m.) parte naturalmente
 *   più fredda di Casole Bruzio (671m s.l.m.) di circa 0.8°C - 1.0°C (differenza di 150m di quota).
 * - Nessuna sottrazione artificiale fissa (-1.8°C o -2°C) sulle notti di Casole.
 * - Baseline notturna inizializzata a delta = 0.0: è solo l'apprendimento orario reale
 *   tra le centraline LineaMeteo e Open-Meteo a modellare eventuali scarti microclimatici.
 */
export const INITIAL_THERMAL_CALIBRATION_MATRIX: ThermalCalibrationMatrix = {
  version: CURRENT_THERMAL_MATRIX_VERSION,
  lastUpdated: Date.now(),
  celico: {
    NIGHT_CLEAR_CALM: 0.0,
    NIGHT_CLOUDY_WINDY: 0.0,
    DAY_SUNNY: 0.0,
    DAY_CLOUDY_RAINY: 0.0
  },
  casole: {
    NIGHT_CLEAR_CALM: 0.0,
    NIGHT_CLOUDY_WINDY: 0.0,
    DAY_SUNNY: 0.0,
    DAY_CLOUDY_RAINY: 0.0
  },
  samplesCount: {
    celico: { NIGHT_CLEAR_CALM: 0, NIGHT_CLOUDY_WINDY: 0, DAY_SUNNY: 0, DAY_CLOUDY_RAINY: 0 },
    casole: { NIGHT_CLEAR_CALM: 0, NIGHT_CLOUDY_WINDY: 0, DAY_SUNNY: 0, DAY_CLOUDY_RAINY: 0 }
  },
  inversionObservedInCalmNight: false
};

const DELTA_MIN = -4.5;
const DELTA_MAX = 4.5;
const LEARN_THROTTLE_MS = 10 * 60 * 1000; // Massimo 1 aggiornamento ogni 10 minuti per stessa ora/temperatura

function clampDelta(val: number): number {
  return Math.min(DELTA_MAX, Math.max(DELTA_MIN, Number(val.toFixed(3))));
}

export function normalizeThermalStationKey(station: string): 'celico' | 'casole' {
  return station.toLowerCase().includes('cas') ? 'casole' : 'celico';
}

export function loadThermalCalibrationMatrix(): ThermalCalibrationMatrix {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      ...INITIAL_THERMAL_CALIBRATION_MATRIX,
      celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.celico },
      casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.casole },
      samplesCount: {
        celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.celico },
        casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.casole }
      }
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_THERMAL_CALIBRATION);
    if (!raw) {
      return {
        ...INITIAL_THERMAL_CALIBRATION_MATRIX,
        celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.celico },
        casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.casole },
        samplesCount: {
          celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.celico },
          casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.casole }
        }
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid thermal matrix');
    }

    // Se versione precedente (v1 conteneva il -1.8 artificiale su Casole), azzera e migra a v2
    if (!parsed.version || parsed.version < CURRENT_THERMAL_MATRIX_VERSION) {
      const resetMatrix: ThermalCalibrationMatrix = {
        ...INITIAL_THERMAL_CALIBRATION_MATRIX,
        celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.celico },
        casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.casole },
        samplesCount: {
          celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.celico },
          casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.casole }
        }
      };
      saveThermalCalibrationMatrix(resetMatrix);
      return resetMatrix;
    }

    const cleanCelico = { ...INITIAL_THERMAL_CALIBRATION_MATRIX.celico };
    const cleanCasole = { ...INITIAL_THERMAL_CALIBRATION_MATRIX.casole };
    const cleanSamples = {
      celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.celico },
      casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.casole }
    };

    THERMAL_REGIMES.forEach((regime) => {
      if (typeof parsed.celico?.[regime] === 'number' && !isNaN(parsed.celico[regime])) {
        cleanCelico[regime] = clampDelta(parsed.celico[regime]);
      }
      if (typeof parsed.casole?.[regime] === 'number' && !isNaN(parsed.casole[regime])) {
        cleanCasole[regime] = clampDelta(parsed.casole[regime]);
      }
      if (typeof parsed.samplesCount?.celico?.[regime] === 'number') {
        cleanSamples.celico[regime] = parsed.samplesCount.celico[regime];
      }
      if (typeof parsed.samplesCount?.casole?.[regime] === 'number') {
        cleanSamples.casole[regime] = parsed.samplesCount.casole[regime];
      }
    });

    return {
      version: parsed.version || CURRENT_THERMAL_MATRIX_VERSION,
      lastUpdated: parsed.lastUpdated || Date.now(),
      celico: cleanCelico,
      casole: cleanCasole,
      samplesCount: cleanSamples,
      lastSampleMeta: parsed.lastSampleMeta,
      inversionObservedInCalmNight: Boolean(parsed.inversionObservedInCalmNight),
      lastInversionCheck: parsed.lastInversionCheck
    };
  } catch {
    return {
      ...INITIAL_THERMAL_CALIBRATION_MATRIX,
      celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.celico },
      casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.casole },
      samplesCount: {
        celico: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.celico },
        casole: { ...INITIAL_THERMAL_CALIBRATION_MATRIX.samplesCount.casole }
      }
    };
  }
}

export function saveThermalCalibrationMatrix(matrix: ThermalCalibrationMatrix): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    matrix.lastUpdated = Date.now();
    window.localStorage.setItem(STORAGE_KEY_THERMAL_CALIBRATION, JSON.stringify(matrix));
  } catch {
    // Ignora errori di quota localStorage
  }
}

/**
 * Classifica l'istante/ora nei 4 regimi termici ufficiali:
 * Ritorna null durante le brevi ore di transizione serena alba/tramonto (7-9, 18-19) per l'apprendimento,
 * così da non contaminare i regimi puri NIGHT_CLEAR_CALM e DAY_SUNNY (10:00–17:00).
 */
export function classifyStrictLearningRegime(ctx: ThermalConditionContext): ThermalRegime | null {
  const hour = ((Math.floor(ctx.hour) % 24) + 24) % 24;
  const cloud = ctx.cloudCover ?? 30;
  const wind = ctx.windSpeed ?? 6;
  const rain = ctx.rainMm ?? 0;
  const wmo = ctx.weatherCode ?? 0;

  const isNight = hour < 7 || hour >= 20;
  if (isNight) {
    if (cloud < 40 && wind <= 12 && rain < 0.2) {
      return 'NIGHT_CLEAR_CALM';
    }
    return 'NIGHT_CLOUDY_WINDY';
  }

  // Ore diurne (07:00 - 19:59)
  if (cloud >= 50 || rain >= 0.2 || wmo >= 45) {
    return 'DAY_CLOUDY_RAINY';
  }
  if (hour >= 10 && hour <= 17 && cloud < 50 && rain < 0.2) {
    return 'DAY_SUNNY';
  }

  // Ore di transizione soleggiata (07:00-09:59 o 18:00-19:59)
  return null;
}

/**
 * Apprendimento EMA silenzioso da lettura sensore reale LineaMeteo:
 * delta_T = clamp(T_reale_stazione - T_modello_OpenMeteo_ora_corrente, -4.5, +4.5)
 * nuovo_delta = (vecchio_delta * 0.85) + (delta_T * 0.15)
 */
export function learnThermalCalibration(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  ctx: ThermalConditionContext,
  rawModelTemp: number,
  realStationTemp: number
): boolean {
  // Filtro antispike rigoroso sui dati di ingresso
  if (
    typeof realStationTemp !== 'number' ||
    isNaN(realStationTemp) ||
    realStationTemp < -25 ||
    realStationTemp > 50 ||
    typeof rawModelTemp !== 'number' ||
    isNaN(rawModelTemp) ||
    rawModelTemp < -35 ||
    rawModelTemp > 55
  ) {
    return false;
  }

  const regime = classifyStrictLearningRegime(ctx);
  if (!regime) return false;

  const stationKey = normalizeThermalStationKey(station);
  const matrix = loadThermalCalibrationMatrix();
  const now = Date.now();
  const hourKey = ctx.isoHourKey || `h_${ctx.hour}`;

  // Evita aggiornamenti ridondanti dovuti a re-render ravvicinati sulla stessa ora e stessa misura
  const prevMeta = matrix.lastSampleMeta?.[stationKey];
  if (
    prevMeta &&
    prevMeta.hourKey === hourKey &&
    now - prevMeta.timestamp < LEARN_THROTTLE_MS &&
    Math.abs(prevMeta.temp - realStationTemp) < 0.3
  ) {
    return false;
  }

  const oldDelta = matrix[stationKey][regime] ?? INITIAL_THERMAL_CALIBRATION_MATRIX[stationKey][regime];
  const observedDelta = clampDelta(realStationTemp - rawModelTemp);
  const newDelta = clampDelta(oldDelta * 0.85 + observedDelta * 0.15);

  matrix[stationKey][regime] = newDelta;
  matrix.samplesCount[stationKey][regime] = (matrix.samplesCount[stationKey][regime] || 0) + 1;
  matrix.lastSampleMeta = {
    ...(matrix.lastSampleMeta || {}),
    [stationKey]: {
      hourKey,
      temp: realStationTemp,
      timestamp: now
    }
  };

  saveThermalCalibrationMatrix(matrix);
  return true;
}

/**
 * Registra il confronto simultaneo in tempo reale tra le centraline Celico e Casole.
 * Determina se esiste una reale inversione termica al suolo (Casole più fredda di Celico)
 * in condizioni di calma notturna.
 */
export function updateSimultaneousStationObservation(
  celicoTemp?: number | null,
  casoleTemp?: number | null,
  windSpeed?: number | null,
  cloudCover?: number | null,
  hour?: number
): void {
  if (
    typeof celicoTemp !== 'number' || isNaN(celicoTemp) ||
    typeof casoleTemp !== 'number' || isNaN(casoleTemp)
  ) {
    return;
  }

  const now = new Date();
  const currentHour = hour != null ? hour : now.getHours();
  const isNight = currentHour < 7 || currentHour >= 20;
  const wind = windSpeed ?? 5;
  const cloud = cloudCover ?? 20;

  const matrix = loadThermalCalibrationMatrix();

  // Inversione reale possibile solo di notte con calma di vento (<= 8 km/h) e cielo sereno (cloud < 40%)
  if (isNight && wind <= 8 && cloud < 40) {
    // Se Casole è effettivamente più fredda di Celico di almeno 0.3°C
    const isInversion = casoleTemp < (celicoTemp - 0.3);
    matrix.inversionObservedInCalmNight = isInversion;
    matrix.lastInversionCheck = {
      timestamp: Date.now(),
      celicoTemp,
      casoleTemp,
      isInversion
    };
  } else {
    // In notti ventilate o nuvolose, la stratificazione è standard (nessuna inversione locale valida)
    if (isNight) {
      matrix.inversionObservedInCalmNight = false;
    }
  }

  saveThermalCalibrationMatrix(matrix);
}

/**
 * Verifica se l'apprendimento reale delle centraline in condizioni di calma piatta
 * ha effettivamente registrato un'inversione termica locale.
 */
export function isCalmInversionObserved(): boolean {
  const matrix = loadThermalCalibrationMatrix();
  if (!matrix.inversionObservedInCalmNight) return false;
  // Scade dopo 18 ore se non riconfermata da letture notturne
  if (matrix.lastInversionCheck && Date.now() - matrix.lastInversionCheck.timestamp > 18 * 3600 * 1000) {
    return false;
  }
  return true;
}

/**
 * Restituisce il correttivo termico (°C) appreso per una determinata stazione e contesto orario futuro,
 * interpolando in modo continuo le fasce di alba e tramonto.
 */
export function getCalibratedThermalDelta(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  ctx: ThermalConditionContext
): number {
  const stationKey = normalizeThermalStationKey(station);
  const matrix = loadThermalCalibrationMatrix();
  const deltas = matrix[stationKey];

  const hour = ((Math.floor(ctx.hour) % 24) + 24) % 24;
  const cloud = ctx.cloudCover ?? 30;
  const wind = ctx.windSpeed ?? 6;
  const rain = ctx.rainMm ?? 0;
  const wmo = ctx.weatherCode ?? 0;

  // Notte (20:00 - 06:59)
  if (hour < 7 || hour >= 20) {
    const isCalmClear = cloud < 40 && wind <= 8 && rain < 0.2;
    let nightDelta = isCalmClear ? deltas.NIGHT_CLEAR_CALM : deltas.NIGHT_CLOUDY_WINDY;

    // Vincolo di realismo: per Casole Bruzio (671m), il correttivo notturno non deve mai essere
    // forzatamente negativo su notti standard o in assenza di un'inversione realmente registrata
    if (stationKey === 'casole' && nightDelta < 0 && (!isCalmClear || !isCalmInversionObserved())) {
      nightDelta = 0.0;
    }

    return nightDelta;
  }

  // Giorno nuvoloso / piovoso / nebbioso
  if (cloud >= 50 || rain >= 0.2 || wmo >= 45) {
    return deltas.DAY_CLOUDY_RAINY;
  }

  // Fascia diurna soleggiata piena (10:00 - 17:00)
  if (hour >= 10 && hour <= 17) {
    return deltas.DAY_SUNNY;
  }

  // Transizione alba serena (07:00 - 09:59): passaggio graduale da regime notturno a soleggiato
  if (hour >= 7 && hour <= 9) {
    let nightDelta = (wind <= 8 && cloud < 40 && rain < 0.2) ? deltas.NIGHT_CLEAR_CALM : deltas.NIGHT_CLOUDY_WINDY;
    if (stationKey === 'casole' && nightDelta < 0 && !isCalmInversionObserved()) {
      nightDelta = 0.0;
    }
    const weightDay = hour === 7 ? 0.3 : hour === 8 ? 0.6 : 0.85;
    return clampDelta(nightDelta * (1 - weightDay) + deltas.DAY_SUNNY * weightDay);
  }

  // Transizione tramonto sereno (18:00 - 19:59): passaggio graduale da soleggiato a regime notturno
  let nightDelta = (wind <= 8 && cloud < 40 && rain < 0.2) ? deltas.NIGHT_CLEAR_CALM : deltas.NIGHT_CLOUDY_WINDY;
  if (stationKey === 'casole' && nightDelta < 0 && !isCalmInversionObserved()) {
    nightDelta = 0.0;
  }
  const weightNight = hour === 18 ? 0.45 : 0.75;
  return clampDelta(deltas.DAY_SUNNY * (1 - weightNight) + nightDelta * weightNight);
}

/**
 * Applica il correttivo termico appreso esclusivamente su una temperatura prevista futura di Open-Meteo.
 */
export function calibrateForecastTemperature(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  ctx: ThermalConditionContext,
  rawForecastTemp: number
): number {
  const delta = getCalibratedThermalDelta(station, ctx);
  return Number((rawForecastTemp + delta).toFixed(1));
}

/**
 * Calibra le temperature minima e massima giornaliere previste (per "Dettaglio Domani" e "Tendenza a 3 Giorni").
 */
export function calibrateDailyForecastMinMax(
  station: 'celico' | 'casole' | 'CELICO' | 'CASOLE',
  params: {
    rawMin: number;
    rawMax: number;
    avgCloudCover: number;
    maxWindSpeed: number;
    rainMm: number;
    weatherCode?: number;
  }
): { minTemp: number; maxTemp: number } {
  const stationKey = normalizeThermalStationKey(station);
  const matrix = loadThermalCalibrationMatrix();
  const deltas = matrix[stationKey];

  const isClearNight =
    (params.avgCloudCover < 40 || (params.weatherCode !== undefined && params.weatherCode <= 2)) &&
    params.maxWindSpeed <= 8 &&
    params.rainMm < 0.2;

  const isSunnyDay =
    (params.avgCloudCover < 50 || (params.weatherCode !== undefined && params.weatherCode <= 2)) &&
    params.rainMm < 0.5;

  let minDelta = isClearNight ? deltas.NIGHT_CLEAR_CALM : deltas.NIGHT_CLOUDY_WINDY;
  const maxDelta = isSunnyDay ? deltas.DAY_SUNNY : deltas.DAY_CLOUDY_RAINY;

  // Vincolo di realismo: per Casole Bruzio (671m), il minDelta notturno non deve essere
  // forzatamente negativo (sottrazioni artificiali) a meno che l'apprendimento reale in calma
  // piatta non abbia registrato un'inversione
  if (stationKey === 'casole' && minDelta < 0 && (!isClearNight || !isCalmInversionObserved())) {
    minDelta = 0.0;
  }

  const minTemp = Number((params.rawMin + minDelta).toFixed(1));
  const maxTemp = Number(Math.max(minTemp + 0.5, params.rawMax + maxDelta).toFixed(1));

  return { minTemp, maxTemp };
}
