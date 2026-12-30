/**
 * SERVIZIO PREVISIONALE 24H CON ASSIMILAZIONE DATI REALI E NOWCASTING
 * Stile Apple Meteo per Celico (820m s.l.m.) e Casole Bruzio (671m s.l.m.)
 *
 * 1. Sorgente Open-Meteo dedicata per località e quota:
 *    - Celico: Lat 39.3135, Lon 16.3388, Quota 820m
 *    - Casole Bruzio: Lat 39.2889, Lon 16.3314, Quota 671m
 * 2. Assimilazione dati reali:
 *    - Slot "Adesso" ancorato ai dati live LineaMeteo (#2610 e #3124)
 *    - Forzatura pioggia se rain_rate > 0 mm/h
 *    - Correzione Bias Termico sfumato (100% ora +1, 60% ora +2, 30% ora +3, 0% da ora +4)
 *    - Continuità pluviometrica ore +1 e +2 (no salti irreali a sole pieno)
 * 3. Calibrazione microclimatica:
 *    - Casole: Inversione termica notturna nel catino e massime diurne miti (+2°C)
 *    - Celico: Ventilazione orientale/catabatica e rimescolamento notturno sui crinali
 */

import { calibrateWind, learnWindCalibration, degreesToQuadrant } from './windCalibrationEngine';
import {
  learnThermalCalibration,
  getCalibratedThermalDelta,
  calibrateForecastTemperature,
  isCalmInversionObserved
} from './thermalCalibrationEngine';
import { enforceRainCoherence } from '../utils/rainCoherence';

export interface HourlyForecastSlot {
  isNow: boolean;
  timeLabel: string; // "Adesso", "01", "02", ... "23", "00"
  fullIsoTime: string; // "2026-11-17T16:00"
  hour: number; // 0-23
  temp: number; // °C
  rainProb: number; // 0-100%
  rainMm: number; // mm
  cloudCover: number; // %
  windSpeed: number; // km/h
  windGust: number; // km/h
  windDir?: number; // deg
  windCompass?: string; // N, NE, E, ...
  weatherCode: number;
  isNight: boolean;
  iconType:
    | 'clear'
    | 'clearNight'
    | 'partlyCloudy'
    | 'partlyCloudyNight'
    | 'cloudy'
    | 'drizzle'
    | 'rain'
    | 'thunderstorm'
    | 'snow'
    | 'fog';
  conditionLabel: string;
}

export interface Station24hForecast {
  stationKey: 'CELICO' | 'CASOLE';
  stationName: string;
  stationId: string;
  elevation: number;
  summaryText: string;
  maxGustKmh: number;
  maxTemp: number;
  minTemp: number;
  observedMinToday?: number;
  observedMaxToday?: number;
  forecastNightMin?: number;
  rainTotalMm: number;
  slots: HourlyForecastSlot[]; // 25 slots (Adesso + 24 ore future)
  lastUpdated: number;
}

export const STATION_FORECAST_COORDS = {
  CELICO: {
    lat: 39.3135,
    lon: 16.3388,
    elevation: 820,
    name: 'Celico',
    pwsId: '#2610'
  },
  CASOLE: {
    lat: 39.2889,
    lon: 16.3314,
    elevation: 671,
    name: 'Casole Bruzio',
    pwsId: '#3124'
  }
} as const;

export interface LiveStationTelemetry {
  temp?: number;
  tempMinToday?: number;
  tempMaxToday?: number;
  rainRate?: number;
  windSpeed?: number;
  windGust?: number;
  windGustMaxToday?: number;
  humidity?: number;
  conditionLabel?: string;
}

// Cache in memoria e localStorage
const CACHE_KEY_PREFIX = 'meteo_presila_hourly24h_v3_';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minuti

/**
 * Risolve l'iconType e la label descrittiva dal codice WMO e dalla fascia giorno/notte
 */
export function resolveWmoCondition(
  weatherCode: number,
  isNight: boolean,
  rainRate: number = 0
): { iconType: HourlyForecastSlot['iconType']; conditionLabel: string } {
  if (rainRate > 0) {
    if (rainRate >= 5.0) return { iconType: 'rain', conditionLabel: 'Pioggia forte' };
    if (rainRate >= 1.5) return { iconType: 'rain', conditionLabel: 'Pioggia moderata' };
    return { iconType: 'rain', conditionLabel: 'Pioggia debole' };
  }

  switch (weatherCode) {
    case 0:
      return {
        iconType: isNight ? 'clearNight' : 'clear',
        conditionLabel: isNight ? 'Cielo sereno' : 'Soleggiato'
      };
    case 1:
      return {
        iconType: isNight ? 'partlyCloudyNight' : 'partlyCloudy',
        conditionLabel: isNight ? 'Poco nuvoloso' : 'Prevalentemente soleggiato'
      };
    case 2:
      return {
        iconType: isNight ? 'partlyCloudyNight' : 'partlyCloudy',
        conditionLabel: 'Parzialmente nuvoloso'
      };
    case 3:
      return {
        iconType: 'cloudy',
        conditionLabel: 'Cielo coperto'
      };
    case 45:
    case 48:
      return {
        iconType: 'fog',
        conditionLabel: 'Foschia o nebbia'
      };
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return {
        iconType: 'drizzle',
        conditionLabel: 'Pioviggine'
      };
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return {
        iconType: 'rain',
        conditionLabel: weatherCode >= 65 || weatherCode === 82 ? 'Rovesci di pioggia' : 'Pioggia'
      };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return {
        iconType: 'snow',
        conditionLabel: 'Neve sui rilievi'
      };
    case 95:
    case 96:
    case 99:
      return {
        iconType: 'thunderstorm',
        conditionLabel: 'Temporale'
      };
    default:
      return {
        iconType: isNight ? 'partlyCloudyNight' : 'partlyCloudy',
        conditionLabel: 'Variabile'
      };
  }
}

/**
 * Ottiene l'ora corrente nel fuso orario di Roma (Europe/Rome)
 */
export function getRomeCurrentDateTime(): {
  isoHourPrefix: string; // es. "2026-11-17T15:"
  currentHour: number; // 15
  fullDateStr: string; // "2026-11-17"
} {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  });

  const parts = formatter.formatToParts(now);
  const year = parts.find(p => p.type === 'year')?.value || '2026';
  const month = parts.find(p => p.type === 'month')?.value || '11';
  const day = parts.find(p => p.type === 'day')?.value || '17';
  const hour = parts.find(p => p.type === 'hour')?.value || '12';

  const fullDateStr = `${year}-${month}-${day}`;
  const isoHourPrefix = `${fullDateStr}T${hour}:`;
  const currentHour = parseInt(hour, 10);

  return { isoHourPrefix, currentHour, fullDateStr };
}

/**
 * Chiamata Open-Meteo dedicata per località
 */
export async function fetchStationRawHourlyForecast(
  location: 'CELICO' | 'CASOLE',
  forceRefresh: boolean = false
): Promise<any> {
  const config = STATION_FORECAST_COORDS[location];
  const cacheKey = `${CACHE_KEY_PREFIX}${location}`;

  if (!forceRefresh && typeof window !== 'undefined' && window.localStorage) {
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.timestamp && Date.now() - parsed.timestamp < CACHE_TTL_MS && parsed?.data) {
          return parsed.data;
        }
      }
    } catch {
      // Ignora errori di parsing cache
    }
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${config.lat}&longitude=${config.lon}&elevation=${config.elevation}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover&daily=wind_gusts_10m_max&timezone=Europe%2FRome&forecast_days=3&_t=${Date.now()}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store'
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = await res.json();
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(
          cacheKey,
          JSON.stringify({ timestamp: Date.now(), data })
        );
      } catch {
        // Ignora quota superata
      }
    }
    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[Hourly24hForecast] Fallback per ${location}:`, err);
    // Tenta di usare vecchia cache anche se scaduta
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const cached = window.localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.data) return parsed.data;
        }
      } catch {
        // Ignora
      }
    }
    // Genera fallback sintetico fisicamente coerente per non rompere l'interfaccia
    return generateSyntheticHourlyFallback(location);
  }
}

/**
 * Assimilazione dati in tempo reale e nowcasting 24 ore
 */
export function buildStation24hForecast(
  location: 'CELICO' | 'CASOLE',
  rawOpenMeteo: any,
  liveTelemetry?: LiveStationTelemetry | null
): Station24hForecast {
  const config = STATION_FORECAST_COORDS[location];
  const hourly = rawOpenMeteo?.hourly || {};
  const times: string[] = hourly.time || [];
  const temps: number[] = hourly.temperature_2m || [];
  const rainProbs: number[] = hourly.precipitation_probability || [];
  const rains: number[] = hourly.precipitation || [];
  const weatherCodes: number[] = hourly.weather_code || [];
  const windSpeeds: number[] = hourly.wind_speed_10m || [];
  const windGusts: number[] = hourly.wind_gusts_10m || [];
  const windDirs: number[] = hourly.wind_direction_10m || [];
  const cloudCovers: number[] = hourly.cloud_cover || [];

  const { isoHourPrefix, currentHour } = getRomeCurrentDateTime();

  // Trova indice dell'ora corrente in Open-Meteo (fuso Europe/Rome)
  let currIdx = times.findIndex(t => t.startsWith(isoHourPrefix));
  if (currIdx === -1) {
    // Cerca l'indice più vicino
    const nowIso = new Date().toISOString();
    let minDiff = Infinity;
    for (let i = 0; i < times.length; i++) {
      const diff = Math.abs(new Date(times[i]).getTime() - Date.now());
      if (diff < minDiff) {
        minDiff = diff;
        currIdx = i;
      }
    }
  }
  if (currIdx < 0) currIdx = 0;

  // Dati reali puri dalla centralina LineaMeteo (nessuna alterazione MOS)
  const hasRealTemp = liveTelemetry?.temp != null && !isNaN(liveTelemetry.temp) && liveTelemetry.temp >= -25 && liveTelemetry.temp <= 50;
  const realTemp = hasRealTemp
    ? (liveTelemetry!.temp as number)
    : (temps[currIdx] ?? (location === 'CELICO' ? 14.8 : 16.5));
  const realRainRate = liveTelemetry?.rainRate != null && !isNaN(liveTelemetry.rainRate)
    ? liveTelemetry.rainRate
    : 0;
  const isRealRainActive = realRainRate > 0;

  // Direzione e vento grezzo del modello nell'ora corrente
  const defaultDir = location === 'CELICO' ? 270 : 260;
  const nowModelDir = windDirs[currIdx] ?? defaultDir;
  const nowModelGust = windGusts[currIdx] ?? 15;
  const nowModelSpeed = windSpeeds[currIdx] ?? 10;
  const nowModelCloud = cloudCovers[currIdx] ?? 30;
  const nowHour = parseInt(times[currIdx]?.slice(11, 13) ?? String(currentHour), 10);
  const nowWeatherCodeRaw = weatherCodes[currIdx] ?? 0;

  // Auto-apprendimento MOS anemometrico silenzioso (aggiorna solo la matrice futura, mai i dati reali)
  if (
    liveTelemetry?.windGust != null &&
    !isNaN(liveTelemetry.windGust) &&
    liveTelemetry.windGust > 0 &&
    liveTelemetry.windGust < 180 &&
    nowModelGust >= 15
  ) {
    learnWindCalibration(location, nowModelDir, nowModelGust, liveTelemetry.windGust);
  }

  // Auto-apprendimento MOS termico silenzioso (aggiorna thermal_calibration_matrix in localStorage)
  const modelNowTemp = temps[currIdx] ?? realTemp;
  if (hasRealTemp && temps[currIdx] != null && !isNaN(temps[currIdx])) {
    learnThermalCalibration(
      location,
      {
        hour: nowHour,
        cloudCover: nowModelCloud,
        windSpeed: liveTelemetry?.windSpeed ?? nowModelSpeed,
        rainMm: realRainRate,
        weatherCode: nowWeatherCodeRaw,
        isoHourKey: times[currIdx]
      },
      modelNowTemp,
      realTemp
    );
  }

  // 1. Calcolo Scarto Termico residuo (dopo il regime MOS appreso) per continuità dolce sulle prime 3 ore future
  const nowRegimeDelta = getCalibratedThermalDelta(location, {
    hour: nowHour,
    cloudCover: nowModelCloud,
    windSpeed: liveTelemetry?.windSpeed ?? nowModelSpeed,
    rainMm: realRainRate,
    weatherCode: nowWeatherCodeRaw
  });
  const residualBias = hasRealTemp
    ? Math.max(-4.5, Math.min(4.5, (realTemp - modelNowTemp) - nowRegimeDelta))
    : 0;

  // 2. Costruzione Slot 0: "Adesso" (Ancorato al 100% ai dati puri reali dei sensori LineaMeteo)
  const isNowNight = nowHour < 7 || nowHour >= 20;

  let nowWeatherCode = nowWeatherCodeRaw;
  let nowRainProb = rainProbs[currIdx] ?? 0;
  let nowRainMm = rains[currIdx] ?? 0;

  if (isRealRainActive) {
    nowWeatherCode = realRainRate >= 5.0 ? 65 : (realRainRate >= 2.0 ? 63 : 61);
    nowRainProb = 100;
    nowRainMm = Math.max(nowRainMm, realRainRate);
  } else {
    const coherentNow = enforceRainCoherence(nowRainMm, nowRainProb);
    nowRainProb = coherentNow.rainProb;
    nowRainMm = coherentNow.rainMm;
  }

  const { iconType: nowIcon, conditionLabel: nowLabel } = resolveWmoCondition(
    nowWeatherCode,
    isNowNight,
    realRainRate
  );

  // Per lo slot "Adesso" i sensori reali di vento e raffica non vengono MAI alterati da alcun MOS
  const nowWindSpeed = liveTelemetry?.windSpeed != null && !isNaN(liveTelemetry.windSpeed)
    ? Math.round(liveTelemetry.windSpeed)
    : Math.round(nowModelSpeed);
  const nowWindGust = liveTelemetry?.windGust != null && !isNaN(liveTelemetry.windGust)
    ? Math.round(liveTelemetry.windGust)
    : Math.round(nowModelGust);

  const slotNow: HourlyForecastSlot = {
    isNow: true,
    timeLabel: 'Adesso',
    fullIsoTime: times[currIdx] || new Date().toISOString(),
    hour: nowHour,
    temp: Math.round(realTemp * 10) / 10,
    rainProb: Math.round(nowRainProb),
    rainMm: Math.round(nowRainMm * 10) / 10,
    cloudCover: Math.round(nowModelCloud || (isRealRainActive ? 90 : 30)),
    windSpeed: nowWindSpeed,
    windGust: nowWindGust,
    windDir: nowModelDir,
    windCompass: degreesToQuadrant(nowModelDir),
    weatherCode: nowWeatherCode,
    isNight: isNowNight,
    iconType: nowIcon,
    conditionLabel: liveTelemetry?.conditionLabel || nowLabel
  };

  // 3. Costruzione rigorosa dei 24 slot orari successivi (currentHour + 1 fino a +24h)
  const subsequentSlots: HourlyForecastSlot[] = [];

  for (let step = 1; step <= 24; step++) {
    const idx = currIdx + step;
    if (idx >= times.length) break;

    const timeStr = times[idx];
    const h = parseInt(timeStr.slice(11, 13), 10);
    const isNight = h < 7 || h >= 20;

    let baseTemp = temps[idx] ?? (realTemp - 1.0);
    let baseRainProb = rainProbs[idx] ?? 0;
    let baseRainMm = rains[idx] ?? 0;
    let baseCloud = cloudCovers[idx] ?? 20;
    let baseWind = windSpeeds[idx] ?? 8;
    let baseGust = windGusts[idx] ?? 14;
    let wCode = weatherCodes[idx] ?? 0;

    // Calibrazione orografica MOS differenziata per direzione azimutale e stazione:
    // Sostituisce il vecchio fattore fisso con la matrice direzionale e auto-apprendimento:
    const stepDir = windDirs[idx] ?? nowModelDir;
    const { calibratedGust, calibratedSpeed } = calibrateWind(location, stepDir, baseGust, baseWind);
    baseGust = calibratedGust;
    baseWind = calibratedSpeed;

    // A. Calibrazione MOS Termica Silenziosa (da thermal_calibration_matrix per stazione e regime):
    // Applicata esclusivamente alle ore future (Adesso + 1h fino a +24h)
    baseTemp = calibrateForecastTemperature(
      location,
      {
        hour: h,
        cloudCover: baseCloud,
        windSpeed: baseWind,
        rainMm: baseRainMm,
        weatherCode: wCode
      },
      baseTemp
    );

    // B. Correzione Bias Termico residuo (Prime 3 ore future per continuità dolce da Adesso):
    if (step === 1) {
      baseTemp += residualBias * 1.0;
    } else if (step === 2) {
      baseTemp += residualBias * 0.6;
    } else if (step === 3) {
      baseTemp += residualBias * 0.3;
    }

    // C. Continuità Pluviometrica / Copertura (Ora +1 e +2):
    // Se c'è pioggia reale in corso al pluviometro, evita salti irreali a sole pieno
    if (isRealRainActive) {
      if (step === 1) {
        baseRainProb = Math.max(baseRainProb, 75);
        if (wCode < 51) wCode = 61; // Pioggia debole/moderata
        baseCloud = Math.max(baseCloud, 80);
      } else if (step === 2) {
        baseRainProb = Math.max(baseRainProb, 50);
        if (wCode < 3) wCode = 3; // Almeno coperto/nuvoloso
        baseCloud = Math.max(baseCloud, 65);
      }
    } else if (baseCloud >= 80 && wCode < 3) {
      wCode = 3;
    }

    const { iconType, conditionLabel } = resolveWmoCondition(wCode, isNight);
    const coherentStep = enforceRainCoherence(baseRainMm, baseRainProb);

    subsequentSlots.push({
      isNow: false,
      timeLabel: String(h).padStart(2, '0'), // "01", "02", ... "23", "00"
      fullIsoTime: timeStr,
      hour: h,
      temp: Math.round(baseTemp * 10) / 10,
      rainProb: coherentStep.rainProb,
      rainMm: coherentStep.rainMm,
      cloudCover: Math.round(baseCloud),
      windSpeed: Math.round(baseWind),
      windGust: Math.round(baseGust),
      windDir: stepDir,
      windCompass: degreesToQuadrant(stepDir),
      weatherCode: wCode,
      isNight,
      iconType,
      conditionLabel
    });
  }

  const allSlots = [slotNow, ...subsequentSlots];

  // 4. Calcolo Statistiche 24h & Sintesi Testuale Dinamica (max 2 righe)
  const futureSlots = subsequentSlots;
  const { fullDateStr: todayRomeIso } = getRomeCurrentDateTime();
  const remainingTodaySlots = allSlots.filter(s => s.fullIsoTime?.startsWith(todayRomeIso));
  const todaySlotsForExtremes = remainingTodaySlots.length > 0 ? remainingTodaySlots : allSlots;

  const forecastRemainingMaxToday = Math.max(...todaySlotsForExtremes.map(s => s.temp));
  const forecastRemainingMinToday = Math.min(...todaySlotsForExtremes.map(s => s.temp));

  const hasObsMaxToday =
    typeof liveTelemetry?.tempMaxToday === 'number' &&
    !isNaN(liveTelemetry.tempMaxToday) &&
    liveTelemetry.tempMaxToday >= -25 &&
    liveTelemetry.tempMaxToday <= 55;
  const hasObsMinToday =
    typeof liveTelemetry?.tempMinToday === 'number' &&
    !isNaN(liveTelemetry.tempMinToday) &&
    liveTelemetry.tempMinToday >= -30 &&
    liveTelemetry.tempMinToday <= 50;

  const observedMaxToday = hasObsMaxToday ? (liveTelemetry!.tempMaxToday as number) : undefined;
  const observedMinToday = hasObsMinToday ? (liveTelemetry!.tempMinToday as number) : undefined;

  // Estremi odierni coerenti con la card principale della stazione (identici per Celico e Casole Bruzio):
  // - Massima oggi: Math.max(maxStazioneOggi, maxPrevistaRimanenteOggi)
  // - Minima oggi:  Math.min(minStazioneOggi, minPrevistaRimanenteOggi)
  const maxTemp = hasObsMaxToday
    ? Math.max(observedMaxToday!, forecastRemainingMaxToday)
    : Math.max(...allSlots.map(s => s.temp));
  const minTemp = hasObsMinToday
    ? Math.min(observedMinToday!, forecastRemainingMinToday)
    : Math.min(...allSlots.map(s => s.temp));

  // Minima prevista per la prossima notte (ore notturne future, distinta dalla minima già registrata oggi)
  const futureNightSlots = futureSlots.filter(s => s.isNight);
  const forecastNightMin =
    futureNightSlots.length > 0
      ? Math.round(Math.min(...futureNightSlots.map(s => s.temp)) * 10) / 10
      : undefined;

  const rawRainTotalMm = Math.round(futureSlots.reduce((acc, s) => acc + s.rainMm, 0) * 10) / 10;
  const rawMaxRainProb = Math.max(...futureSlots.map(s => s.rainProb), 0);
  const coherent24hSummary = enforceRainCoherence(rawRainTotalMm, rawMaxRainProb);
  const rainTotalMm = coherent24hSummary.rainMm;
  const maxRainProb = coherent24hSummary.rainProb;
  // Picco reale giornaliero della stazione (già in km/h, nessuna conversione né moltiplicatore)
  const recordedPeak =
    typeof liveTelemetry?.windGustMaxToday === 'number' && !isNaN(liveTelemetry.windGustMaxToday) && liveTelemetry.windGustMaxToday > 0
      ? liveTelemetry.windGustMaxToday
      : (typeof liveTelemetry?.windGust === 'number' && !isNaN(liveTelemetry.windGust) && liveTelemetry.windGust > 0
          ? liveTelemetry.windGust
          : 0);

  // Fallback previsionale basato sugli slot orari calibrati (mai sul picco grezzo daily di Open-Meteo che sui crinali di Celico arriva a 127 km/h)
  const calibratedSlotMaxGust = Math.max(...allSlots.map(s => s.windGust), 10);

  // Logica identica per Celico e Casole Bruzio:
  // usa esattamente la raffica massima reale della stazione in km/h quando disponibile,
  // altrimenti usa il massimo orario calibrato con tetto di sicurezza a 55 km/h.
  const maxGustKmh = recordedPeak > 0
    ? Math.round(recordedPeak)
    : Math.min(calibratedSlotMaxGust, 55);

  const summaryText = buildStation24hSummaryText({
    location,
    maxGustKmh,
    minTemp: Math.round(minTemp * 10) / 10,
    maxTemp: Math.round(maxTemp * 10) / 10,
    nextNightMin: forecastNightMin,
    rainTotalMm,
    maxRainProb,
    rainProbDisplay: coherent24hSummary.rainProbDisplay
  });

  return {
    stationKey: location,
    stationName: config.name,
    stationId: config.pwsId,
    elevation: config.elevation,
    summaryText,
    maxGustKmh,
    maxTemp: Math.round(maxTemp * 10) / 10,
    minTemp: Math.round(minTemp * 10) / 10,
    observedMinToday,
    observedMaxToday,
    forecastNightMin,
    rainTotalMm,
    slots: allSlots,
    lastUpdated: Date.now()
  };
}

/**
 * Genera la sintesi testuale 24h in modo identico per Celico e Casole Bruzio,
 * sempre coerente con il valore reale delle raffiche massime (maxGustKmh) e
 * con gli estremi termici effettivi registrati oggi dalla stazione (minTemp / maxTemp).
 */
function buildStation24hSummaryText(params: {
  location: 'CELICO' | 'CASOLE';
  maxGustKmh: number;
  minTemp: number;
  maxTemp: number;
  nextNightMin?: number;
  rainTotalMm: number;
  maxRainProb: number;
  rainProbDisplay: string;
}): string {
  const { location, maxGustKmh, minTemp, maxTemp, nextNightMin, rainTotalMm, maxRainProb, rainProbDisplay } = params;
  const isCasole = location === 'CASOLE';
  const placeLabel = isCasole ? 'a Casole Bruzio' : 'nel centro abitato';
  const hasDistinctNightMin =
    typeof nextNightMin === 'number' &&
    !isNaN(nextNightMin) &&
    Math.abs(nextNightMin - minTemp) >= 0.3;

  if (maxGustKmh >= 60) {
    return `Burrasca sinottica con venti tempestosi e raffiche intense fino a ${maxGustKmh} km/h ${placeLabel} (estremi oggi: ${minTemp.toFixed(1)}°C / ${maxTemp.toFixed(1)}°C).`;
  }
  if (rainTotalMm >= 0.5 || maxRainProb >= 60) {
    const rainDetail = rainTotalMm > 0
      ? `${rainTotalMm.toFixed(1)} mm attesi, probabilità max ${rainProbDisplay}`
      : `intermittenti, probabilità max ${rainProbDisplay}`;
    return isCasole
      ? `Possibili precipitazioni (${rainDetail}) con nuvolosità compatta. Raffiche massime fino a ${maxGustKmh} km/h.`
      : `Precipitazioni orografiche (${rainDetail}) e addensamenti da stau lungo il Cannavino. Raffiche ${placeLabel} fino a ${maxGustKmh} km/h.`;
  }
  if (maxGustKmh >= 35) {
    return `Ventilazione sostenuta ${placeLabel} con raffiche massime fino a ${maxGustKmh} km/h (estremi oggi: ${minTemp.toFixed(1)}°C / ${maxTemp.toFixed(1)}°C).`;
  }
  if (maxGustKmh >= 25) {
    return `Ventilazione moderata ${placeLabel} (raffiche fino a ${maxGustKmh} km/h), con estremi odierni tra ${minTemp.toFixed(1)}°C e ${maxTemp.toFixed(1)}°C.`;
  }
  if (isCasole && isCalmInversionObserved() && minTemp <= 7.0 && maxTemp >= 16.0) {
    const nightClause = hasDistinctNightMin
      ? `; minima prevista per la prossima notte: ${nextNightMin!.toFixed(1)}°C`
      : '';
    return `Inversione termica nel catino (oggi ${minTemp.toFixed(1)}°C / ${maxTemp.toFixed(1)}°C${nightClause}). Raffiche max ${maxGustKmh} km/h.`;
  }
  if (hasDistinctNightMin) {
    return `Brezza debole ${placeLabel} con raffiche contenute fino a ${maxGustKmh} km/h; oggi ${minTemp.toFixed(1)}°C / ${maxTemp.toFixed(1)}°C, minima prevista per la prossima notte: ${nextNightMin!.toFixed(1)}°C.`;
  }
  return `Brezza debole ${placeLabel} con raffiche contenute fino a ${maxGustKmh} km/h; estremi di oggi tra ${minTemp.toFixed(1)}°C e ${maxTemp.toFixed(1)}°C.`;
}

/**
 * Fallback sintetico in caso di disconnessione o errore API Open-Meteo
 */
function generateSyntheticHourlyFallback(location: 'CELICO' | 'CASOLE'): any {
  const times: string[] = [];
  const temps: number[] = [];
  const rainProbs: number[] = [];
  const rains: number[] = [];
  const weatherCodes: number[] = [];
  const windSpeeds: number[] = [];
  const windGusts: number[] = [];
  const cloudCovers: number[] = [];

  const now = new Date();
  const baseT = location === 'CELICO' ? 14.2 : 16.0;

  for (let i = 0; i < 48; i++) {
    const d = new Date(now.getTime() + i * 3600000);
    const h = d.getHours();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`;

    times.push(iso);
    // Ciclo diurno termico
    const tempHourCycle = Math.sin(((h - 8) / 24) * 2 * Math.PI) * 4.5;
    temps.push(Math.round((baseT + tempHourCycle) * 10) / 10);
    rainProbs.push(0);
    rains.push(0);
    weatherCodes.push(h >= 7 && h <= 18 ? 1 : 0);
    windSpeeds.push(12);
    windGusts.push(24);
    cloudCovers.push(15);
  }

  return {
    hourly: {
      time: times,
      temperature_2m: temps,
      precipitation_probability: rainProbs,
      precipitation: rains,
      weather_code: weatherCodes,
      wind_speed_10m: windSpeeds,
      wind_gusts_10m: windGusts,
      wind_direction_10m: Array(48).fill(location === 'CELICO' ? 270 : 260),
      cloud_cover: cloudCovers
    },
    daily: {
      wind_gusts_10m_max: [24, 24]
    }
  };
}

/**
 * Armonizzazione fisica comparata dei profili termici a 24h tra Celico (820m) e Casole Bruzio (671m):
 * - Rispetta il gradiente altitudinale fisico reale di base (150m di dislivello, ~0.8°C - 1.0°C).
 * - REGOLA DI INTEGRITÀ: Lo slot 0 "Adesso" non viene MAI toccato (sensori LineaMeteo puri).
 * - Nelle ore notturne (h < 7 o h >= 20) future:
 *   la minima di Casole NON scende sotto quella di Celico a meno che l'apprendimento reale
 *   delle centraline in condizioni di calma piatta non abbia verificato un'inversione locale effettiva.
 */
export function harmonizePresila24hThermalProfiles(
  celico: Station24hForecast,
  casole: Station24hForecast
): { celico: Station24hForecast; casole: Station24hForecast } {
  if (!celico?.slots || !casole?.slots) {
    return { celico, casole };
  }

  const calmInversionActive = isCalmInversionObserved();

  const harmonizedCasoleSlots = casole.slots.map((cSlot, idx) => {
    // REGOLA DI INTEGRITÀ ASSOLUTA: slot 0 "Adesso" ancorato al 100% al sensore fisico reale
    if (cSlot.isNow || idx === 0) return cSlot;

    const ceSlot = celico.slots[idx];
    if (!ceSlot) return cSlot;

    // Solo durante le ore notturne future
    if (cSlot.isNight) {
      const isSlotCalmAndClear = cSlot.windSpeed <= 8 && cSlot.cloudCover < 40;
      const allowLocalInversion = calmInversionActive && isSlotCalmAndClear;

      // Se non c'è inversione reale accertata in calma piatta, rispetta il gradiente altitudinale (820m vs 671m):
      // Celico (820m) è naturalmente più fredda di Casole Bruzio (671m) di ~0.8°C
      if (!allowLocalInversion && cSlot.temp < ceSlot.temp + 0.8) {
        return {
          ...cSlot,
          temp: Number((ceSlot.temp + 0.8).toFixed(1))
        };
      }
    }

    return cSlot;
  });

  // Ricalcola minTemp e maxTemp su Casole dopo l'armonizzazione fisica,
  // preservando sempre gli estremi reali già registrati oggi dalla stazione
  const { fullDateStr: todayRomeIso } = getRomeCurrentDateTime();
  const casoleRemainingToday = harmonizedCasoleSlots.filter(s => s.fullIsoTime?.startsWith(todayRomeIso));
  const casoleTodaySlots = casoleRemainingToday.length > 0 ? casoleRemainingToday : harmonizedCasoleSlots;
  const casoleRemMax = Math.max(...casoleTodaySlots.map(s => s.temp));
  const casoleRemMin = Math.min(...casoleTodaySlots.map(s => s.temp));

  const casoleMinTemp =
    typeof casole.observedMinToday === 'number' && !isNaN(casole.observedMinToday)
      ? Math.min(casole.observedMinToday, casoleRemMin)
      : Math.min(...harmonizedCasoleSlots.map(s => s.temp));
  const casoleMaxTemp =
    typeof casole.observedMaxToday === 'number' && !isNaN(casole.observedMaxToday)
      ? Math.max(casole.observedMaxToday, casoleRemMax)
      : Math.max(...harmonizedCasoleSlots.map(s => s.temp));

  const casoleFutureNightSlots = harmonizedCasoleSlots.filter(s => !s.isNow && s.isNight);
  const casoleNextNightMin =
    casoleFutureNightSlots.length > 0
      ? Math.round(Math.min(...casoleFutureNightSlots.map(s => s.temp)) * 10) / 10
      : undefined;

  let casoleSummary = casole.summaryText;
  const nightMinChanged = casoleNextNightMin !== casole.forecastNightMin;
  if ((!calmInversionActive && casoleSummary.includes('Inversione termica')) || nightMinChanged) {
    const casoleFutureSlots = harmonizedCasoleSlots.filter(s => !s.isNow);
    const casoleMaxRainProb = Math.max(...casoleFutureSlots.map(s => s.rainProb), 0);
    const casoleCoherent = enforceRainCoherence(casole.rainTotalMm, casoleMaxRainProb);
    casoleSummary = buildStation24hSummaryText({
      location: 'CASOLE',
      maxGustKmh: casole.maxGustKmh,
      minTemp: Math.round(casoleMinTemp * 10) / 10,
      maxTemp: Math.round(casoleMaxTemp * 10) / 10,
      nextNightMin: casoleNextNightMin,
      rainTotalMm: casoleCoherent.rainMm,
      maxRainProb: casoleCoherent.rainProb,
      rainProbDisplay: casoleCoherent.rainProbDisplay
    });
  }

  const updatedCasole: Station24hForecast = {
    ...casole,
    minTemp: Math.round(casoleMinTemp * 10) / 10,
    maxTemp: Math.round(casoleMaxTemp * 10) / 10,
    forecastNightMin: casoleNextNightMin,
    summaryText: casoleSummary,
    slots: harmonizedCasoleSlots
  };

  return {
    celico,
    casole: updatedCasole
  };
}

