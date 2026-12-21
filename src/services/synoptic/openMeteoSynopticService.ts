/**
 * SERVIZIO OPEN-METEO GLOBAL WEATHER MODELS PER IL MODULO QUADRO SINOTTICO
 * Coordinate Presila Cosentina: Latitudine ~39.31°N, Longitudine ~16.33°E (Celico / Casole Bruzio)
 * 
 * Estrazione parametri reali in tempo reale e forecast:
 * 1. Pressione ridotta al livello del mare (MSLP): individuazione minimi depressionari, saccature o promontori
 * 2. Temperatura a 850 hPa (~1500m): analisi della massa d'aria e avvezioni calde/fredde
 * 3. Geopotenziale a 500 hPa (Z500, ~5500m) e Temperatura a 500 hPa (T500): instabilità in quota, cavi d'onda, gocce fredde
 * 4. Vento a 850 hPa (velocità e direzione)
 * 5. Umidità relativa a 850 hPa e 700 hPa
 * 6. Precipitazioni cumulate
 */

import { fetchOpenMeteoHighRes } from '../openMeteoHighResClient';
import { getSinotticaState, BaricPatternType } from './unifiedSynopticState';
import { enforceRainCoherence } from '../../utils/rainCoherence';

export interface OpenMeteoHourlyStep {
  time: string;
  timestamp: number;
  mslpHpa: number;
  t850C: number;
  z500Gpm: number;
  t500C: number;
  wind850SpeedKmh: number;
  wind850DirDeg: number;
  wind850DirName: string;
  humidity850Pct: number;
  humidity700Pct: number;
  precipitationMm: number;
  t2mC: number;
  cloudCoverPct?: number;
  precipitationProbability?: number;
  weatherCode?: number;
  windSpeed10mKmh?: number;
  windDirection10mDeg?: number;
  windDirection10mName?: string;
  freezingLevelMeters?: number;
  snowfallCm?: number;
}

export interface OpenMeteoSynopticLive {
  acquiredAt: string;
  acquiredTimestamp: number;
  source: string;
  isCached?: boolean;
  coordinates: {
    lat: number;
    lon: number;
    elevation: number;
    area: string;
  };
  current: {
    time: string;
    mslpHpa: number;
    surfacePressureHpa: number;
    t850C: number;
    z500Gpm: number;
    t500C: number;
    lapseRate850To500: number; // T850 - T500 (gradiente termico verticale)
    wind850SpeedKmh: number;
    wind850DirDeg: number;
    wind850DirName: string;
    humidity850Pct: number;
    humidity700Pct: number;
    precipitationMm: number;
    rain24hMm: number;
    rain24hProbMaxPct?: number;
    currentHourPrecipProbPct?: number;
    t2mC: number;
    cloudCoverPct?: number;
    precipitationProbabilityPct?: number;
    weatherCode?: number;
    wind10mSpeedKmh?: number;
    wind10mDirDeg?: number;
    freezingLevelMeters?: number;
  };
  daily?: {
    time: string[];
    temperature2mMax: number[];
    temperature2mMin: number[];
    precipitationSum: number[];
    precipitationProbabilityMax: number[];
    windSpeed10mMax: number[];
    windDirectionDominant: number[];
  };
  hourlyRaw?: any;
  forecastSteps: {
    plus6h: OpenMeteoHourlyStep;
    plus12h: OpenMeteoHourlyStep;
    plus24h: OpenMeteoHourlyStep;
    plus48h: OpenMeteoHourlyStep;
    plus72h: OpenMeteoHourlyStep;
    plus120h: OpenMeteoHourlyStep;
  };
  analysis: {
    baricPatternType: BaricPatternType;
    airMassType: string;
    instabilityEvaluation: string;
    baricTrendDescription: string;
    shortTermTrend: string;
    synthesizedParagraph: string;
    whatTheMapsSay: {
      z500: string;
      t850: string;
      slp: string;
      wind850: string;
      precip: string;
      conclusion: string;
    };
  };
  runInfo?: {
    activeRun: string;
    runHour: string;
    runDate: string;
    nextRun: string;
    modelCycle: string;
  };
}

const STORAGE_KEY = 'open_meteo_synoptic_cache_v5';

/**
 * Calcola la corsa attiva (00Z, 06Z, 12Z, 18Z) dei modelli globali (GFS/ICON/ECMWF)
 * sincronizzando rigorosamente la data al giorno corrente ed eliminando blocchi su cache stantie.
 */
export function getSynopticModelRunCycle(): {
  activeRun: string;
  runHour: string;
  runDate: string;
  nextRun: string;
  modelCycle: string;
} {
  const now = new Date();
  const utcHour = now.getUTCHours();
  const utcMinute = now.getUTCMinutes();
  const totalMins = utcHour * 60 + utcMinute;

  let runHour = '00Z';
  let nextRun = '06Z (~10:45 CET)';
  const runDateObj = new Date(now);

  if (totalMins >= 21 * 60 + 45) {
    runHour = '18Z';
    nextRun = '00Z (~04:45 CET)';
  } else if (totalMins >= 15 * 60 + 45) {
    runHour = '12Z';
    nextRun = '18Z (~22:45 CET)';
  } else if (totalMins >= 9 * 60 + 45) {
    runHour = '06Z';
    nextRun = '12Z (~16:45 CET)';
  } else if (totalMins >= 3 * 60 + 45) {
    runHour = '00Z';
    nextRun = '06Z (~10:45 CET)';
  } else {
    runDateObj.setDate(runDateObj.getDate() - 1);
    runHour = '18Z';
    nextRun = '00Z (~04:45 CET)';
  }

  const runDate = runDateObj.toISOString().slice(0, 10);
  const dayStr = runDateObj.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const activeRun = `Corsa ${runHour} (${dayStr})`;

  return {
    activeRun,
    runHour,
    runDate,
    nextRun,
    modelCycle: `NWP Global Model Cycle ${runHour}`
  };
}

/**
 * Converte i gradi del vento nella nomenclatura della Rosa dei Venti in Italiano
 */
export function getItalianWindDirection(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'N (Tramontana)';
  if (normalized >= 22.5 && normalized < 67.5) return 'NE (Grecale)';
  if (normalized >= 67.5 && normalized < 112.5) return 'E (Levante)';
  if (normalized >= 112.5 && normalized < 157.5) return 'SE (Scirocco)';
  if (normalized >= 157.5 && normalized < 202.5) return 'S (Ostro)';
  if (normalized >= 202.5 && normalized < 247.5) return 'SW (Libeccio)';
  if (normalized >= 247.5 && normalized < 292.5) return 'W (Ponente)';
  return 'NW (Maestrale)';
}

/**
 * Genera l'analisi e l'interpretazione fisica sinottica dinamica basata sui dati numerici reali
 * estratti per la Presila Cosentina (Lat 39.31°N, Lon 16.33°E: Celico #2610 e Casole Bruzio).
 */
export function generateDynamicSynopticAnalysis(
  liveMslp: number,
  stepNow: OpenMeteoHourlyStep,
  rain24hSum: number,
  deltaP6h: number,
  deltaP24h: number,
  deltaT850_24h: number,
  rain24hMaxProb?: number
): OpenMeteoSynopticLive['analysis'] {
  const coherent24h = enforceRainCoherence(
    rain24hSum,
    rain24hMaxProb ?? stepNow.precipitationProbability ?? 0
  );
  const sinotticaState = getSinotticaState({
    mslpHpa: liveMslp,
    z500Gpm: stepNow.z500Gpm,
    t850C: stepNow.t850C,
    t500C: stepNow.t500C,
    wind850SpeedKmh: stepNow.wind850SpeedKmh,
    wind850DirDeg: stepNow.wind850DirDeg,
    wind850DirName: stepNow.wind850DirName,
    cloudCoverPct: stepNow.cloudCoverPct ?? 20,
    precipProbPct: coherent24h.rainProb,
    precipNowMm: stepNow.precipitationMm ?? 0,
    rain24hMm: coherent24h.rainMm,
    humidity850Pct: stepNow.humidity850Pct,
    deltaP6h,
    deltaP24h,
    deltaT850_24h
  });

  return sinotticaState.analysisCompat;
}

/**
 * Elabora la risposta JSON di Open-Meteo per generare i parametri e le interpretazioni automatiche
 */
export function parseOpenMeteoSynopticResponse(json: any): OpenMeteoSynopticLive {
  const hourly = json.hourly || {};
  const current = json.current || {};
  const times: string[] = hourly.time || [];

  const now = new Date();
  const nowIso = now.toISOString();

  // Trova l'indice orario più vicino all'ora corrente
  let currIdx = 0;
  const nowTimeVal = now.getTime();
  let minDiff = Infinity;
  for (let i = 0; i < times.length; i++) {
    const tVal = new Date(times[i]).getTime();
    const diff = Math.abs(tVal - nowTimeVal);
    if (diff < minDiff) {
      minDiff = diff;
      currIdx = i;
    }
  }

  // Estrazione indici per le scadenze future (+6h, +12h, +24h, +48h, +72h, +120h)
  const getIndexAtOffset = (hours: number): number => {
    const targetIdx = currIdx + hours;
    return Math.min(targetIdx, times.length - 1);
  };

  const idx6h = getIndexAtOffset(6);
  const idx12h = getIndexAtOffset(12);
  const idx24h = getIndexAtOffset(24);
  const idx48h = getIndexAtOffset(48);
  const idx72h = getIndexAtOffset(72);
  const idx120h = getIndexAtOffset(120);

  const buildStep = (idx: number): OpenMeteoHourlyStep => {
    const tIso = times[idx] || nowIso;
    const windDir = hourly.wind_direction_850hPa?.[idx] ?? 0;
    const wind10mDir = hourly.wind_direction_10m?.[idx] ?? 0;
    return {
      time: tIso,
      timestamp: new Date(tIso).getTime(),
      mslpHpa: parseFloat((hourly.pressure_msl?.[idx] ?? 1015.0).toFixed(1)),
      t850C: parseFloat((hourly.temperature_850hPa?.[idx] ?? 10.0).toFixed(1)),
      z500Gpm: Math.round(hourly.geopotential_height_500hPa?.[idx] ?? 5720),
      t500C: parseFloat((hourly.temperature_500hPa?.[idx] ?? -12.0).toFixed(1)),
      wind850SpeedKmh: Math.round(hourly.wind_speed_850hPa?.[idx] ?? 20),
      wind850DirDeg: Math.round(windDir),
      wind850DirName: getItalianWindDirection(windDir),
      humidity850Pct: Math.round(hourly.relative_humidity_850hPa?.[idx] ?? 70),
      humidity700Pct: Math.round(hourly.relative_humidity_700hPa?.[idx] ?? 50),
      precipitationMm: parseFloat((hourly.precipitation?.[idx] ?? 0.0).toFixed(1)),
      t2mC: parseFloat((hourly.temperature_2m?.[idx] ?? 16.0).toFixed(1)),
      cloudCoverPct: Math.round(hourly.cloud_cover?.[idx] ?? 20),
      precipitationProbability: Math.round(hourly.precipitation_probability?.[idx] ?? 0),
      weatherCode: hourly.weather_code?.[idx] ?? 0,
      windSpeed10mKmh: Math.round(hourly.wind_speed_10m?.[idx] ?? 12),
      windDirection10mDeg: Math.round(wind10mDir),
      windDirection10mName: getItalianWindDirection(wind10mDir),
      freezingLevelMeters: Math.round(hourly.freezing_level_height?.[idx] ?? 3200),
      snowfallCm: parseFloat(((hourly.snowfall?.[idx] ?? 0) * 1).toFixed(1))
    };
  };

  const stepNow = buildStep(currIdx);
  // Usa il valore live corrente da current.pressure_msl se presente, altrimenti hourly
  const liveMslp = current.pressure_msl ? parseFloat(current.pressure_msl.toFixed(1)) : stepNow.mslpHpa;
  const liveT2m = current.temperature_2m ? parseFloat(current.temperature_2m.toFixed(1)) : stepNow.t2mC;

  // Calcolo pioggia e probabilità massima esattamente sullo stesso intervallo delle prossime 24h (currIdx .. currIdx + 23)
  let next24hRainSum = 0;
  let next24hMaxProb = 0;
  const end24hIdx = Math.min(times.length, currIdx + 24);
  for (let i = currIdx; i < end24hIdx; i++) {
    next24hRainSum += hourly.precipitation?.[i] ?? 0;
    const pProb = hourly.precipitation_probability?.[i] ?? 0;
    if (pProb > next24hMaxProb) next24hMaxProb = pProb;
  }
  if (end24hIdx <= currIdx && json.daily?.precipitation_probability_max?.[0] != null) {
    next24hMaxProb = json.daily.precipitation_probability_max[0];
  }
  const coherent24h = enforceRainCoherence(next24hRainSum, next24hMaxProb);

  const step6h = buildStep(idx6h);
  const step12h = buildStep(idx12h);
  const step24h = buildStep(idx24h);
  const step48h = buildStep(idx48h);
  const step72h = buildStep(idx72h);
  const step120h = buildStep(idx120h);

  // Delta e tendenze
  const deltaP6h = step6h.mslpHpa - liveMslp;
  const deltaP24h = step24h.mslpHpa - liveMslp;
  const deltaT850_24h = step24h.t850C - stepNow.t850C;
  const lapseRate = stepNow.t850C - stepNow.t500C; // Gradiente tra 850 e 500 hPa

  // Generazione dinamica rigorosa dell'analisi sinottica
  const analysis = generateDynamicSynopticAnalysis(
    liveMslp,
    stepNow,
    coherent24h.rainMm,
    deltaP6h,
    deltaP24h,
    deltaT850_24h,
    coherent24h.rainProb
  );

  return {
    acquiredAt: now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    acquiredTimestamp: now.getTime(),
    source: 'Open-Meteo High-Res NWP (ICON-D2 / Best Match / ICON-EU / ECMWF IFS)',
    coordinates: {
      lat: json.latitude || 39.31,
      lon: json.longitude || 16.33,
      elevation: json.elevation || 614,
      area: 'Presila Cosentina (Celico 820m / Casole Bruzio 671m)'
    },
    current: {
      time: stepNow.time,
      mslpHpa: liveMslp,
      surfacePressureHpa: current.surface_pressure ?? 935.0,
      t850C: stepNow.t850C,
      z500Gpm: stepNow.z500Gpm,
      t500C: stepNow.t500C,
      lapseRate850To500: parseFloat(lapseRate.toFixed(1)),
      wind850SpeedKmh: stepNow.wind850SpeedKmh,
      wind850DirDeg: stepNow.wind850DirDeg,
      wind850DirName: stepNow.wind850DirName,
      humidity850Pct: stepNow.humidity850Pct,
      humidity700Pct: stepNow.humidity700Pct,
      precipitationMm: stepNow.precipitationMm,
      rain24hMm: coherent24h.rainMm,
      rain24hProbMaxPct: coherent24h.rainProb,
      currentHourPrecipProbPct: stepNow.precipitationProbability ?? 0,
      t2mC: liveT2m,
      cloudCoverPct: current.cloud_cover ?? stepNow.cloudCoverPct ?? 15,
      precipitationProbabilityPct: coherent24h.rainProb,
      weatherCode: current.weather_code ?? stepNow.weatherCode ?? 0,
      wind10mSpeedKmh: Math.round(current.wind_speed_10m ?? stepNow.windSpeed10mKmh ?? 15),
      wind10mDirDeg: Math.round(current.wind_direction_10m ?? stepNow.windDirection10mDeg ?? 30),
      freezingLevelMeters: stepNow.freezingLevelMeters ?? 3200
    },
    daily: json.daily ? {
      time: json.daily.time || [],
      temperature2mMax: json.daily.temperature_2m_max || [],
      temperature2mMin: json.daily.temperature_2m_min || [],
      precipitationSum: json.daily.precipitation_sum || [],
      precipitationProbabilityMax: json.daily.precipitation_probability_max || [],
      windSpeed10mMax: json.daily.wind_speed_10m_max || [],
      windDirectionDominant: json.daily.wind_direction_10m_dominant || []
    } : undefined,
    hourlyRaw: json.hourly,
    forecastSteps: {
      plus6h: step6h,
      plus12h: step12h,
      plus24h: step24h,
      plus48h: step48h,
      plus72h: step72h,
      plus120h: step120h
    },
    analysis,
    runInfo: getSynopticModelRunCycle()
  };
}

let inMemoryLiveCache: OpenMeteoSynopticLive | null = null;
let lastFetchTime = 0;

/**
 * Carica l'eventuale dato persistito in localStorage per avere valori immediati
 */
export function getStoredSynopticData(): OpenMeteoSynopticLive | null {
  const isFromToday = (item: any): boolean => {
    if (!item) return false;
    const ts = item.acquiredTimestamp || (item.current?.time ? new Date(item.current.time).getTime() : 0);
    if (!ts) return false;
    const d = new Date(ts);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() &&
           d.getMonth() === now.getMonth() &&
           d.getDate() === now.getDate();
  };

  if (inMemoryLiveCache && isFromToday(inMemoryLiveCache)) {
    return inMemoryLiveCache;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isFromToday(parsed)) {
        inMemoryLiveCache = parsed;
        return parsed;
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  } catch (err) {
    // Ignore localStorage errors
  }
  return null;
}

/**
 * Recupera in tempo reale i parametri sinottici da Open-Meteo per la Presila (Celico/Casole).
 * Coordinate richieste: Lat 39.31, Lon 16.33.
 * Effettua prima la chiamata diretta alle API di Open-Meteo con cache-buster `timestamp=`.
 * In caso di indisponibilità di rete, esegue il fallback su proxy interno o localStorage.
 */
export async function fetchOpenMeteoSynoptic(force = false): Promise<OpenMeteoSynopticLive> {
  const now = Date.now();
  const currentCycle = getSynopticModelRunCycle();

  // Invalida la cache se la corsa del modello attiva è cambiata (es. rollover 00Z/06Z/12Z/18Z)
  if (inMemoryLiveCache && inMemoryLiveCache.runInfo && inMemoryLiveCache.runInfo.runHour !== currentCycle.runHour) {
    inMemoryLiveCache = null;
  }

  // Se non forzato, sono passati meno di 5 minuti ed è della medesima corsa attiva odierna, usa la cache
  if (!force && inMemoryLiveCache && (now - lastFetchTime < 300000)) {
    return inMemoryLiveCache;
  }

  let jsonResult: any = null;

  // Tentativo 1: Chiamata ad alta risoluzione orografica (ICON-D2 prioritario con fallback trasparente su Best Match, ICON-EU, ECMWF IFS)
  try {
    const highRes = await fetchOpenMeteoHighRes({
      latitude: 39.30,
      longitude: 16.35,
      current: 'pressure_msl,surface_pressure,temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,cloud_cover',
      hourly: 'pressure_msl,temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_850hPa,geopotential_height_500hPa,temperature_500hPa,wind_speed_850hPa,wind_direction_850hPa,relative_humidity_850hPa,relative_humidity_700hPa,freezing_level_height,snowfall',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant',
      forecast_days: 7,
      timezone: 'Europe/Rome'
    });
    jsonResult = highRes.data;
  } catch (directErr) {
    console.warn('Avviso chiamata diretta Open-Meteo High-Res (provo proxy server):', directErr);
  }

  // Tentativo 2: Fallback diretto Open-Meteo senza header personalizzati (evita HTML di /api/synoptic/open-meteo su Cloudflare Pages)
  if (!jsonResult) {
    try {
      const directUrl = `https://api.open-meteo.com/v1/forecast?latitude=39.30&longitude=16.35&current=pressure_msl,surface_pressure,temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,cloud_cover&hourly=pressure_msl,temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_850hPa,geopotential_height_500hPa,temperature_500hPa,wind_speed_850hPa,wind_direction_850hPa,relative_humidity_850hPa,relative_humidity_700hPa,freezing_level_height,snowfall&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant&forecast_days=7&timezone=Europe%2FRome&_t=${now}`;
      const res = await fetch(directUrl, { cache: 'no-store' });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          jsonResult = await res.json();
        }
      }
    } catch (err) {
      console.warn('Avviso: fallback diretto Open-Meteo non disponibile:', err);
    }
  }

  // Se tutti i tentativi di rete falliscono, recupera da cache locale se presente
  if (!jsonResult) {
    const cached = getStoredSynopticData();
    if (cached) {
      return cached;
    }
    throw new Error('Impossibile recuperare i dati Open-Meteo Synoptic in tempo reale.');
  }

  const parsed = parseOpenMeteoSynopticResponse(jsonResult);
  inMemoryLiveCache = parsed;
  lastFetchTime = now;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota
  }

  return parsed;
}
