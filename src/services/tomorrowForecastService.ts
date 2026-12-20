/**
 * Servizio Previsionale Specifico per la Giornata di Domani (Presila: Casole Bruzio & Celico)
 * Coordinate: Latitudine 39.30, Longitudine 16.35
 * Modello: Open-Meteo High-Resolution Numerical Model (ICON-D2 / AROME / Best Match con fallback ICON-EU / ECMWF IFS)
 * Gestione Cache: localStorage con TTL di 4-6 ore (~2-3 aggiornamenti al giorno o ad ogni apertura)
 */

import { fetchOpenMeteoHighRes } from './openMeteoHighResClient';
import { getRomeDateISO, getRomeTomorrowDateISO, isDevOrPreviewEnvironment } from './forecastCacheManager';
import { calibrateWind } from './windCalibrationEngine';
import {
  calibrateForecastTemperature,
  calibrateDailyForecastMinMax,
  isCalmInversionObserved
} from './thermalCalibrationEngine';
import { enforceRainCoherence } from '../utils/rainCoherence';

export interface TomorrowHourlyStep {
  timeStr: string; // "08:00"
  hour: number; // 8
  temp: number; // °C
  humidity: number; // %
  rainProb: number; // %
  rainMm: number; // mm
  cloudCover: number; // %
  windSpeed: number; // km/h
  windGust: number; // km/h (calibrato localmente)
  windDirDeg: number; // °
  windDirCompass: string; // "SW"
  weatherCode: number;
  conditionText: string;
}

export interface TomorrowForecastResult {
  targetDateIso: string; // es. "2026-10-10"
  targetDateFormatted: string; // es. "Sabato 10 Ottobre 2026"
  targetDayName: string; // es. "Sabato"
  coordinates: {
    lat: number;
    lon: number;
    name: string;
  };
  tempMin: number;
  tempMax: number;
  tempAvg: number;
  rainSumMm: number;
  rainProbMax: number;
  windSpeedMax: number;
  windGustMax: number;
  windDirDeg: number;
  windDirCompass: string;
  windDirName: string;
  avgCloudCover: number;
  weatherCode: number;
  conditionText: string;
  iconType: 'clear' | 'partlyCloudy' | 'cloudy' | 'rain' | 'drizzle' | 'thunderstorm' | 'snow' | 'fog';
  summarySentence: string;
  hourlyBreakdown: TomorrowHourlyStep[];
  celico: {
    name: string;
    altitude: number;
    tempMin: number;
    tempMax: number;
    windSpeed: number;
    windGust: number;
    windSummary: string;
    rainProb: number;
    rainMm: number;
    skyCondition: string;
    iconType: 'clear' | 'partlyCloudy' | 'cloudy' | 'rain' | 'drizzle' | 'thunderstorm' | 'snow' | 'fog';
    frostRisk: boolean;
    snowLineMeters: number | null;
    frostRiskText?: string;
    snowLineText?: string;
    microclimateNote?: string;
    stauActive?: boolean;
    morning?: {
      temperatureTarget: number;
      skyCondition: string;
      windSummary: string;
    };
    afternoon?: {
      temperatureTarget: number;
      skyCondition: string;
      rainProbabilityPercent: number;
      expectedPrecipMm: number;
      windSummary: string;
    };
    eveningNight?: {
      temperatureTarget: number;
      skyCondition: string;
      windSummary: string;
    };
  };
  casole: {
    name: string;
    altitude: number;
    tempMin: number;
    tempMax: number;
    windSpeed: number;
    windGust: number;
    windSummary: string;
    rainProb: number;
    rainMm: number;
    skyCondition: string;
    iconType: 'clear' | 'partlyCloudy' | 'cloudy' | 'rain' | 'drizzle' | 'thunderstorm' | 'snow' | 'fog';
    frostRisk: boolean;
    snowLineMeters: number | null;
    frostRiskText?: string;
    snowLineText?: string;
    microclimateNote?: string;
    inversionActive?: boolean;
    stauActive?: boolean;
    morning?: {
      temperatureTarget: number;
      skyCondition: string;
      windSummary: string;
    };
    afternoon?: {
      temperatureTarget: number;
      skyCondition: string;
      rainProbabilityPercent: number;
      expectedPrecipMm: number;
      windSummary: string;
    };
    eveningNight?: {
      temperatureTarget: number;
      skyCondition: string;
      windSummary: string;
    };
  };
  orographicComparison: string;
  lastUpdated: number;
  isFromCache: boolean;
  isUnavailable?: boolean;
  modelUsed?: string;
  modelLabel?: string;
  modelResolution?: string;
  modelSourceLabel?: string;
}

const STORAGE_KEY_TOMORROW_CACHE = 'meteo_presila_tomorrow_forecast_v3';
// 4 ore di validità cache: ~2-3 aggiornamenti al giorno senza chiamate superflue
const CACHE_TTL_MS = 4 * 60 * 60 * 1000;

export const TOMORROW_PREDICTION_COORDS = {
  lat: 39.30,
  lon: 16.35,
  name: 'Casole Bruzio / Celico (Presila Cosentina)'
};

/**
 * Converte i gradi del vento in sigla cardinale e denominazione tradizionale italiana
 */
export function degreesToCompassAndName(degrees: number): { compass: string; name: string } {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return { compass: 'N', name: 'Tramontana' };
  if (normalized >= 22.5 && normalized < 67.5) return { compass: 'NE', name: 'Grecale' };
  if (normalized >= 67.5 && normalized < 112.5) return { compass: 'E', name: 'Levante' };
  if (normalized >= 112.5 && normalized < 157.5) return { compass: 'SE', name: 'Scirocco' };
  if (normalized >= 157.5 && normalized < 202.5) return { compass: 'S', name: 'Ostro' };
  if (normalized >= 202.5 && normalized < 247.5) return { compass: 'SW', name: 'Libeccio' };
  if (normalized >= 247.5 && normalized < 292.5) return { compass: 'W', name: 'Ponente' };
  if (normalized >= 292.5 && normalized < 337.5) return { compass: 'NW', name: 'Maestrale' };
  return { compass: 'N', name: 'Tramontana' };
}

/**
 * Calcola l'icona sintetica e la condizione descrittiva in base a copertura nuvolosa e pioggia prevista
 */
export function computeSyntheticIconAndCondition(
  weatherCode: number,
  avgCloudCover: number,
  rainSumMm: number,
  rainProbMax: number,
  tempMin: number
): { iconType: TomorrowForecastResult['iconType']; conditionText: string } {
  // Temporali
  if ([95, 96, 99].includes(weatherCode)) {
    return { iconType: 'thunderstorm', conditionText: 'Temporali con rovesci e possibili grandinate' };
  }
  // Neve
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode) || (tempMin <= 1.0 && rainSumMm > 0.5)) {
    return { iconType: 'snow', conditionText: 'Nevicate con imbiancamento dei rilievi presilani' };
  }
  // Pioggia intensa
  if (rainSumMm >= 15.0 || weatherCode === 65) {
    return { iconType: 'rain', conditionText: 'Piogge battenti e continue' };
  }
  // Pioggia moderata / Rovesci
  if (rainSumMm >= 2.0 || [61, 63, 80, 81, 82].includes(weatherCode)) {
    return { iconType: 'rain', conditionText: 'Piogge intermittenti e rovesci sparsi' };
  }
  // Pioviggine o piovaschi deboli
  if (rainSumMm >= 0.2 || (rainProbMax >= 45 && avgCloudCover >= 60) || [51, 53, 55].includes(weatherCode)) {
    return { iconType: 'drizzle', conditionText: 'Cielo coperto con possibili piovaschi isolati' };
  }
  // Nebbia
  if ([45, 48].includes(weatherCode)) {
    return { iconType: 'fog', conditionText: 'Nebbia o dense foschie al primo mattino' };
  }
  // Molto nuvoloso
  if (avgCloudCover >= 70 || weatherCode === 3) {
    return { iconType: 'cloudy', conditionText: 'Cielo molto nuvoloso o coperto' };
  }
  // Parzialmente nuvoloso
  if (avgCloudCover >= 25 || weatherCode === 2) {
    return { iconType: 'partlyCloudy', conditionText: 'Cielo parzialmente nuvoloso con ampie schiarite' };
  }
  // Sereno
  if (weatherCode === 0 || weatherCode === 1) {
    return { iconType: 'clear', conditionText: weatherCode === 0 ? 'Cielo sereno' : 'Cielo prevalentemente sereno' };
  }
  return { iconType: 'partlyCloudy', conditionText: 'Variabile / In aggiornamento' };
}

/**
 * Genera la sintesi testuale automatica richiesta:
 * es. "Domani cielo molto nuvoloso con possibili piovaschi dal pomeriggio ed estensioni di vento da SW. Temperature comprese tra 8°C e 15°C"
 */
export function generateTomorrowTextualSynthesis(
  conditionText: string,
  tempMin: number,
  tempMax: number,
  rainSumMm: number,
  rainProbMax: number,
  windSpeedMax: number,
  windCompass: string,
  hourlySteps: TomorrowHourlyStep[]
): string {
  // Identifica finestra temporale di pioggia
  let rainPhrase = '';
  const morningRain = hourlySteps.filter(h => h.hour >= 6 && h.hour < 13).some(h => h.rainMm > 0.1 || h.rainProb >= 40);
  const afternoonRain = hourlySteps.filter(h => h.hour >= 13 && h.hour < 19).some(h => h.rainMm > 0.1 || h.rainProb >= 40);
  const eveningRain = hourlySteps.filter(h => h.hour >= 19 && h.hour < 24).some(h => h.rainMm > 0.1 || h.rainProb >= 40);

  const coherentSummary = enforceRainCoherence(rainSumMm, rainProbMax);
  const coherentMm = coherentSummary.rainMm;
  const coherentProb = coherentSummary.rainProb;
  const coherentProbDisplay = coherentSummary.rainProbDisplay;

  if (coherentMm >= 0.2 || coherentProb >= 35) {
    if (afternoonRain && !morningRain) {
      rainPhrase = `possibili piovaschi dal pomeriggio (${coherentProbDisplay} di probabilità, ~${coherentMm.toFixed(1)} mm)`;
    } else if (morningRain && afternoonRain) {
      rainPhrase = `precipitazioni a tratti tra tarda mattinata e pomeriggio (${coherentProbDisplay} di probabilità, ~${coherentMm.toFixed(1)} mm)`;
    } else if (eveningRain && !morningRain && !afternoonRain) {
      rainPhrase = `possibili piovaschi dalla serata (${coherentProbDisplay} di probabilità, ~${coherentMm.toFixed(1)} mm)`;
    } else {
      rainPhrase = `possibili precipitazioni (${coherentProbDisplay} di probabilità, ~${coherentMm.toFixed(1)} mm)`;
    }
  } else {
    rainPhrase = `basso rischio di precipitazioni (${coherentProbDisplay}) e tempo asciutto`;
  }

  // Descrizione del vento prevalente calibrata per la Presila
  let windPhrase = '';
  if (windSpeedMax >= 22) {
    windPhrase = `ventilazione vivace con raffiche tese da ${windCompass}`;
  } else if (windSpeedMax >= 12) {
    windPhrase = `estensioni di vento moderato da ${windCompass}`;
  } else {
    windPhrase = `regime di brezza debole da ${windCompass}`;
  }

  return `Domani ${conditionText.toLowerCase()} con ${rainPhrase} ed ${windPhrase}. Temperature comprese tra ${tempMin.toFixed(1)}°C e ${tempMax.toFixed(1)}°C.`;
}

/**
 * Recupera la previsione reale di domani con caching intelligente su localStorage
 */
export async function fetchTomorrowForecast(force = false): Promise<TomorrowForecastResult> {
  const isDev = isDevOrPreviewEnvironment();
  // 1. FORZATURA ORARIO E DATA LOCALE ITALIANA (Europe/Rome)
  const todayIso = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const expectedTomorrowIso = getRomeTomorrowDateISO();

  // 2. DISABILITAZIONE CACHE IN AMBIENTE DI SVILUPPO E CONTROLLO VALIDITÀ IN PRODUZIONE
  if (!isDev && !force) {
    try {
      const cachedRaw = localStorage.getItem(STORAGE_KEY_TOMORROW_CACHE);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        const isStale =
          !cached.todayDateIso ||
          cached.todayDateIso < todayIso ||
          (cached.data?.targetDateIso && cached.data.targetDateIso < expectedTomorrowIso);

        if (isStale) {
          console.warn(`[TomorrowForecast] Cache previsione obsoleta (${cached.todayDateIso || 'senza data'} / target: ${cached.data?.targetDateIso} vs oggi: ${todayIso}). Rimozione immediata da localStorage.`);
          localStorage.removeItem(STORAGE_KEY_TOMORROW_CACHE);
        } else {
          const ageMs = Date.now() - (cached.timestamp || 0);
          if (cached.todayDateIso === todayIso && cached.data?.targetDateIso === expectedTomorrowIso && ageMs < CACHE_TTL_MS && cached.data) {
            return {
              ...cached.data,
              isFromCache: true
            };
          }
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY_TOMORROW_CACHE);
    }
  } else {
    // In ambiente dev o preview, azzera sempre per garantire l'allineamento con i dati realtime del codice
    try {
      localStorage.removeItem(STORAGE_KEY_TOMORROW_CACHE);
    } catch {}
  }

  // 2. Chiamata di rete Open-Meteo API ad alta risoluzione:
  // Prioritizzazione per modello ad alta risoluzione orografica (ICON-D2 a 2.2 km / Best Match)
  // con fallback trasparente automatico su ICON-EU (7 km) ed ECMWF IFS (9 km)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    const highResResult = await fetchOpenMeteoHighRes({
      latitude: TOMORROW_PREDICTION_COORDS.lat,
      longitude: TOMORROW_PREDICTION_COORDS.lon,
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant',
      hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m',
      forecast_days: 3,
      timezone: 'Europe/Rome',
      signal: controller.signal,
      extraParams: { _t: Date.now(), nocache: '1' }
    });
    clearTimeout(timeoutId);

    const json = highResResult.data;
    const modelUsed = highResResult.modelUsed;
    const modelLabel = highResResult.modelLabel;
    const modelResolution = highResResult.modelResolution;
    const modelSourceLabel = `Open-Meteo High-Res (${modelLabel}) · Casole/Celico`;

    const daily = json.daily;
    const hourly = json.hourly;

    if (!daily?.time || daily.time.length < 2) {
      throw new Error('Dati giornalieri Open-Meteo insufficienti');
    }

    // Ricerca indice corrispondente a DOMANI (expectedTomorrowIso)
    let tomorrowIndex = daily.time.findIndex((t: string) => t === expectedTomorrowIso);
    if (tomorrowIndex === -1) {
      tomorrowIndex = Math.min(1, daily.time.length - 1);
    }
    const targetDateIso = daily.time[tomorrowIndex] || expectedTomorrowIso;
    const targetDateObj = new Date(targetDateIso + 'T12:00:00');

    const targetDayName = targetDateObj.toLocaleDateString('it-IT', { weekday: 'long' });
    const targetDayNameCap = targetDayName.charAt(0).toUpperCase() + targetDayName.slice(1);
    const targetDateFormatted = targetDateObj.toLocaleDateString('it-IT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const targetDateFormattedCap = targetDateFormatted.charAt(0).toUpperCase() + targetDateFormatted.slice(1);

    // Supporta sia chiavi standard che eventuali suffissi di modello se restituiti
    const rawTMin = daily.temperature_2m_min ?? daily.temperature_2m_min_icon_seamless ?? daily.temperature_2m_min_icon_eu;
    const rawTMax = daily.temperature_2m_max ?? daily.temperature_2m_max_icon_seamless ?? daily.temperature_2m_max_icon_eu;
    const rawPrecip = daily.precipitation_sum ?? daily.precipitation_sum_icon_seamless ?? daily.precipitation_sum_icon_eu;
    const rawPrecipProb = daily.precipitation_probability_max ?? daily.precipitation_probability_max_icon_seamless ?? daily.precipitation_probability_max_icon_eu;
    const rawWindSpeed = daily.wind_speed_10m_max ?? daily.wind_speed_10m_max_icon_seamless ?? daily.wind_speed_10m_max_icon_eu;
    const rawWindGust = daily.wind_gusts_10m_max ?? daily.wind_gusts_10m_max_icon_seamless ?? daily.wind_gusts_10m_max_icon_eu;
    const rawWindDir = daily.wind_direction_10m_dominant ?? daily.wind_direction_10m_dominant_icon_seamless ?? daily.wind_direction_10m_dominant_icon_eu;
    const rawWmo = daily.weather_code ?? daily.weather_code_icon_seamless ?? daily.weather_code_icon_eu;

    const tempMin = Number(rawTMin?.[tomorrowIndex] ?? 8.0);
    const tempMax = Number(rawTMax?.[tomorrowIndex] ?? 17.0);
    const tempAvg = Number(((tempMin + tempMax) / 2).toFixed(1));
    const rawDailyRainSum = Number(rawPrecip?.[tomorrowIndex] ?? 0);
    const rawDailyRainProbMax = Number(rawPrecipProb?.[tomorrowIndex] ?? 0);
    const windSpeedMax = Number(rawWindSpeed?.[tomorrowIndex] ?? 12);
    const windGustMax = Number(rawWindGust?.[tomorrowIndex] ?? 20);
    const windDirDeg = Number(rawWindDir?.[tomorrowIndex] ?? 260);
    const weatherCode = Number(rawWmo?.[tomorrowIndex] ?? 1);

    const { compass: windDirCompass, name: windDirName } = degreesToCompassAndName(windDirDeg);

    // Estrai i passi orari di domani (ore 00..23 corrispondenti al giorno di domani)
    const hourlyBreakdown: TomorrowHourlyStep[] = [];
    let cloudCoverSum = 0;
    let cloudCoverCount = 0;
    let hourlyRainSum = 0;
    let hourlyRainProbMax = 0;

    const hourlyTime = hourly?.time ?? [];
    const hourlyT = hourly?.temperature_2m ?? hourly?.temperature_2m_icon_seamless ?? hourly?.temperature_2m_icon_eu ?? [];
    const hourlyHum = hourly?.relative_humidity_2m ?? hourly?.relative_humidity_2m_icon_seamless ?? [];
    const hourlyProb = hourly?.precipitation_probability ?? hourly?.precipitation_probability_icon_seamless ?? [];
    const hourlyPrecip = hourly?.precipitation ?? hourly?.precipitation_icon_seamless ?? [];
    const hourlyCc = hourly?.cloud_cover ?? hourly?.cloud_cover_icon_seamless ?? [];
    const hourlyWs = hourly?.wind_speed_10m ?? hourly?.wind_speed_10m_icon_seamless ?? [];
    const hourlyWd = hourly?.wind_direction_10m ?? hourly?.wind_direction_10m_icon_seamless ?? [];
    const hourlyWc = hourly?.weather_code ?? hourly?.weather_code_icon_seamless ?? [];

    for (let i = 0; i < hourlyTime.length; i++) {
      const timeStr = hourlyTime[i]; // "2026-10-10T08:00"
      if (timeStr.startsWith(targetDateIso)) {
        const hourPart = parseInt(timeStr.split('T')[1].split(':')[0], 10);
        const t = Number(hourlyT[i] ?? 14);
        const hum = Number(hourlyHum[i] ?? 60);
        const rawProb = Number(hourlyProb[i] ?? 10);
        const rawMm = Number(hourlyPrecip[i] ?? 0);
        const coherentStep = enforceRainCoherence(rawMm, rawProb);
        const prob = coherentStep.rainProb;
        const mm = coherentStep.rainMm;
        hourlyRainSum += mm;
        if (prob > hourlyRainProbMax) hourlyRainProbMax = prob;

        const cc = Number(hourlyCc[i] ?? 30);
        const ws = Number(hourlyWs[i] ?? 8);
        const wd = Number(hourlyWd[i] ?? 270);
        const wc = Number(hourlyWc[i] ?? 1);

        cloudCoverSum += cc;
        cloudCoverCount++;

        const stepCompass = degreesToCompassAndName(wd).compass;
        const { conditionText: stepCond } = computeSyntheticIconAndCondition(wc, cc, mm, prob, t);
        // Calibrazione orografica MOS per direzione e quota (vento + termica)
        const stepCalib = calibrateWind('CELICO', wd, ws * 1.55, ws);
        const calibratedHourTemp = calibrateForecastTemperature(
          'CELICO',
          {
            hour: hourPart,
            cloudCover: cc,
            windSpeed: stepCalib.calibratedSpeed,
            rainMm: mm,
            weatherCode: wc
          },
          t
        );

        hourlyBreakdown.push({
          timeStr: `${String(hourPart).padStart(2, '0')}:00`,
          hour: hourPart,
          temp: calibratedHourTemp,
          humidity: hum,
          rainProb: prob,
          rainMm: mm,
          cloudCover: cc,
          windSpeed: stepCalib.calibratedSpeed,
          windGust: stepCalib.calibratedGust,
          windDirDeg: wd,
          windDirCompass: stepCompass,
          weatherCode: wc,
          conditionText: stepCond
        });
      }
    }

    const coherentTomorrow = enforceRainCoherence(
      Math.max(rawDailyRainSum, Number(hourlyRainSum.toFixed(1))),
      Math.max(rawDailyRainProbMax, hourlyRainProbMax)
    );
    const rainSumMm = coherentTomorrow.rainMm;
    const rainProbMax = coherentTomorrow.rainProb;

    const avgCloudCover = cloudCoverCount > 0 ? Math.round(cloudCoverSum / cloudCoverCount) : 40;

    // Analisi orografica per Stau: flussi da Est/Nord-Est (E/NE) o da Sud-Ovest (SW)
    const isENEFlow = (windDirDeg >= 345 || windDirDeg <= 115); // Grecale, Levante, Tramontana (Balcani/Ionio)
    const isSWFlow = (windDirDeg >= 185 && windDirDeg <= 250);  // Libeccio tirrenico umido

    // Analisi della notte (ore 00:00 - 06:00 e 21:00 - 23:00) per inversione termica e ventilazione
    const nightSteps = hourlyBreakdown.filter(s => s.hour <= 6 || s.hour >= 21);
    const nightWindSpeedAvg = nightSteps.length > 0
      ? (nightSteps.reduce((acc, s) => acc + s.windSpeed, 0) / nightSteps.length)
      : (windSpeedMax * 0.4);
    const nightCloudCoverAvg = nightSteps.length > 0
      ? (nightSteps.reduce((acc, s) => acc + s.cloudCover, 0) / nightSteps.length)
      : avgCloudCover;

    // Regime di stabilità notturna: ventilazione al suolo debole e assenza di copertura nuvolosa compatta/precipitazioni
    const isNightCalm = nightWindSpeedAvg < 5.0 && nightCloudCoverAvg < 70 && rainSumMm < 0.5;
    const isStabilityRegime = windSpeedMax <= 22 && (tempMax - tempMin >= 6.0 || isNightCalm);

    // 1. CALIBRAZIONE MOS TERMICA SILENZIOSA: CELICO (820m) vs CASOLE BRUZIO (671m)
    const celicoThermalDaily = calibrateDailyForecastMinMax('CELICO', {
      rawMin: tempMin,
      rawMax: tempMax,
      avgCloudCover,
      maxWindSpeed: windSpeedMax,
      rainMm: rainSumMm,
      weatherCode
    });
    const celicoTempMin = celicoThermalDaily.minTemp;
    const celicoTempMax = celicoThermalDaily.maxTemp;

    const casoleThermalDaily = calibrateDailyForecastMinMax('CASOLE', {
      rawMin: tempMin,
      rawMax: tempMax,
      avgCloudCover,
      maxWindSpeed: windSpeedMax,
      rainMm: rainSumMm,
      weatherCode
    });

    const isSerenoPocoNuvoloso = (nightCloudCoverAvg < 30 || avgCloudCover < 30 || weatherCode <= 2) && rainSumMm < 0.5;
    const isVentoDeboleCasole = nightWindSpeedAvg < 8.0;
    const isCalmInversionValid = isCalmInversionObserved();

    let casoleTempMin = casoleThermalDaily.minTemp;
    const casoleTempMax = casoleThermalDaily.maxTemp;

    // Vincolo di realismo: nelle notti standard (senza calma piatta e senza un'inversione reale misurata dai sensori),
    // la minima prevista per Casole Bruzio (671m) NON deve scendere sotto quella di Celico (820m)
    // per il gradiente altitudinale fisico reale (differenza di 150m di quota, ~0.8°C).
    const allowInversion = isSerenoPocoNuvoloso && isVentoDeboleCasole && isCalmInversionValid;
    if (!allowInversion && casoleTempMin < celicoTempMin + 0.8) {
      casoleTempMin = Number((celicoTempMin + 0.8).toFixed(1));
    }
    const isCasoleInversionActive = allowInversion && casoleTempMin < celicoTempMin;

    // 2. CORREZIONE MICROCLIMATICA E CALIBRAZIONE VENTO CELICO (820m s.l.m.):
    // Calibrazione orografica direzionale MOS con auto-apprendimento:
    const celicoCalib = calibrateWind('CELICO', windDirDeg, windGustMax, windSpeedMax);
    const celicoWindGust = Math.max(10, celicoCalib.calibratedGust);
    const celicoWindSpeed = Math.max(3, Math.min(celicoWindGust - 2, celicoCalib.calibratedSpeed));

    let celicoWindSummary = '';
    let celicoMicroclimateNote = '';

    if (isStabilityRegime) {
      // Modifica i passi orari notturni di Celico mantenendo la componente da Est (Levante/drenaggio Sila)
      hourlyBreakdown.forEach(step => {
        if (step.hour <= 6 || step.hour >= 21) {
          step.windDirCompass = 'E';
          step.windDirDeg = 90;
          step.windSpeed = Math.max(step.windSpeed, 6); // Drenaggio catabatico attivo (6-9 km/h)
        }
      });
      celicoWindSummary = `Brezza notturna da Est mantenuta (drenaggio catabatico silano 6-9 km/h), rotazione diurna a ${windDirName} (${celicoWindSpeed} km/h, raffiche a ${celicoWindGust} km/h)`;
      celicoMicroclimateNote = 'Altitudine 820m s.l.m.: componente notturna da Est (brezza catabatica di drenaggio dalla Sila) costantemente mantenuta nei regimi di stabilità; ostacola il ristagno termico freddo tipico del fondovalle e mantiene aria tersa.';
    } else {
      celicoWindSummary = `Brezza da ${windDirName} (${celicoWindSpeed} km/h, raffiche fino a ${celicoWindGust} km/h)`;
      celicoMicroclimateNote = 'Altitudine 820m s.l.m.: ventilazione canalizzata lungo la gola del Cannavino con rapida circolazione orografica.';
    }

    // 3. ADATTAMENTO PREVISIONI STAU PER LA PRESILA COSENTINA (E/NE e SW)
    let celicoRainProb = Math.min(100, Math.round(rainProbMax * 1.1));
    let celicoRainMm = Number((rainSumMm * 1.15).toFixed(1));
    let celicoSkyCondition = '';

    let casoleRainProb = rainProbMax;
    let casoleRainMm = rainSumMm;
    let casoleSkyCondition = '';

    let stauNote = '';

    if (isENEFlow) {
      // Flusso da E/NE (Grecale/Levante): Stau forzato sui versanti orientali della Sila e trabocco di cresta sul Cannavino/Celico
      celicoRainProb = Math.min(100, Math.round(rainProbMax * 1.35 + 15));
      celicoRainMm = Number((rainSumMm * 1.45 + (rainSumMm > 0 ? 0.4 : 0.0)).toFixed(1));
      celicoSkyCondition = (avgCloudCover >= 50 || rainSumMm > 0.1)
        ? 'Molto nuvoloso con nubi basse orografiche da Stau di cresta silano'
        : 'Nuvolosità orografica a ridosso del valico del Cannavino';

      casoleRainProb = Math.min(100, Math.round(rainProbMax * 1.05));
      casoleRainMm = rainSumMm;
      casoleSkyCondition = 'Parzialmente nuvoloso con addensamenti verso la Sila';

      stauNote = 'Effetto Stau di cresta silano da E/NE attivo: nubi orografiche addensate tra Celico e i passi montani con precipitazioni localmente esaltate rispetto a valle.';
    } else if (isSWFlow) {
      // Flusso da SW (Libeccio umido tirrenico): impatto orografico diretto sul versante occidentale presilano
      celicoRainProb = Math.min(100, Math.round(rainProbMax * 1.50 + 20));
      celicoRainMm = Number((rainSumMm * 1.60 + (rainSumMm > 0 ? 0.8 : 0.0)).toFixed(1));
      celicoSkyCondition = 'Coperto con precipitazioni orografiche esaltate da Stau tirrenico';

      casoleRainProb = Math.min(100, Math.round(rainProbMax * 1.30 + 15));
      casoleRainMm = Number((rainSumMm * 1.35 + (rainSumMm > 0 ? 0.5 : 0.0)).toFixed(1));
      casoleSkyCondition = 'Coperto con piogge da sbarramento orografico presilano';

      stauNote = 'Forte effetto Stau tirrenico da Libeccio (SW): il sollevamento forzato dell\'aria umida contro il bastione presilano esalta gli accumuli di pioggia e la copertura nuvolosa su Celico e Casole.';
    } else {
      // Condizioni standard
      celicoSkyCondition = 'Variabile con locali addensamenti orografici';
      casoleSkyCondition = 'Parzialmente nuvoloso con ampie schiarite';
    }

    const coherentCelicoTomorrow = enforceRainCoherence(celicoRainMm, celicoRainProb);
    celicoRainMm = coherentCelicoTomorrow.rainMm;
    celicoRainProb = coherentCelicoTomorrow.rainProb;

    const coherentCasoleTomorrow = enforceRainCoherence(casoleRainMm, casoleRainProb);
    casoleRainMm = coherentCasoleTomorrow.rainMm;
    casoleRainProb = coherentCasoleTomorrow.rainProb;

    const { iconType, conditionText } = computeSyntheticIconAndCondition(
      weatherCode,
      avgCloudCover,
      Math.max(celicoRainMm, casoleRainMm),
      Math.max(celicoRainProb, casoleRainProb),
      Math.min(celicoTempMin, casoleTempMin)
    );

    // Calibrazione orografica direzionale MOS Casole Bruzio (conca pedemontana):
    const casoleCalib = calibrateWind('CASOLE', windDirDeg, windGustMax, windSpeedMax);
    const casoleWindGust = Math.max(8, casoleCalib.calibratedGust);
    const casoleWindSpeed = Math.max(2, Math.min(casoleWindGust - 2, casoleCalib.calibratedSpeed));

    const casoleWindSummary = isNightCalm
      ? `Calma notturna (< 3 km/h, inversione attiva), poi debole brezza pomeridiana da ${windDirCompass} (${casoleWindSpeed} km/h, raffiche a ${casoleWindGust} km/h)`
      : `Debole brezza da ${windDirCompass} (${casoleWindSpeed} km/h, raffiche a ${casoleWindGust} km/h)`;

    const calibratedPresilaWind = Math.max(celicoWindSpeed, casoleWindSpeed);

    const summarySentence = generateTomorrowTextualSynthesis(
      conditionText,
      Math.min(celicoTempMin, casoleTempMin),
      Math.max(celicoTempMax, casoleTempMax),
      rainSumMm,
      rainProbMax,
      calibratedPresilaWind,
      windDirCompass,
      hourlyBreakdown
    );

    const casoleMicroclimateNote = isCasoleInversionActive
      ? `Inversione termica notturna attiva: con calma di vento (< 5 km/h) e cielo sereno nella conca di Casole Bruzio (671m), l'aria fredda si deposita al suolo determinando una minima di ${casoleTempMin}°C (inferiore a monte).`
      : 'Altitudine 671m s.l.m.: posizione pedemontana con gradiente termico standard (150m di dislivello rispetto a Celico 820m) e ventilazione notturna che inibisce inversioni anomale.';

    const celicoFrostRisk = celicoTempMin <= 2.0;
    const casoleFrostRisk = casoleTempMin <= 2.0;
    const celicoFrostRiskText = celicoFrostRisk ? 'Rischio brinate/gelate presente all\'alba sui pianori' : 'Assente (minime sopra zero)';
    const casoleFrostRiskText = casoleFrostRisk ? 'Rischio brinate/gelate all\'alba da inversione termica' : 'Assente (minime sopra 2°C)';
    const celicoSnowLineText = celicoTempMin < 1.0 ? 'Quota neve a 850m' : (celicoTempMin < 3.0 ? 'Quota neve a 1250m' : 'Assente (oltre 2000m)');
    const casoleSnowLineText = casoleTempMin < 1.0 ? 'Quota neve a 950m' : (casoleTempMin < 3.0 ? 'Quota neve a 1350m' : 'Assente (oltre 2000m)');

    // Scomposizione per fasce orarie di domani (Mattina, Pomeriggio, Sera & Notte)
    const celicoMorning = {
      temperatureTarget: Number((celicoTempMin + (celicoTempMax - celicoTempMin) * 0.45).toFixed(1)),
      skyCondition: isENEFlow ? 'Addensamenti orografici da Stau' : (avgCloudCover >= 60 ? 'Nuvoloso' : 'Poco nuvoloso con schiarite'),
      windSummary: `Brezza debole da ${hourlyBreakdown[9]?.windDirCompass || 'E'} (~${Math.max(2, Math.round(celicoWindSpeed * 0.7))} km/h)`
    };
    const celicoAfternoon = {
      temperatureTarget: celicoTempMax,
      skyCondition: celicoSkyCondition,
      rainProbabilityPercent: celicoRainProb,
      expectedPrecipMm: celicoRainMm,
      windSummary: `Brezza pomeridiana da ${windDirCompass} (~${celicoWindSpeed} km/h, raffiche a ${celicoWindGust} km/h)`
    };
    const celicoEveningNight = {
      temperatureTarget: celicoTempMin,
      skyCondition: isNightCalm ? 'Cielo sereno o stellato' : 'Poco nuvoloso',
      windSummary: isStabilityRegime ? 'Brezza catabatica costante da Est (6-9 km/h)' : `Debole ventilazione (~${Math.max(3, Math.round(celicoWindSpeed * 0.6))} km/h)`
    };

    const casoleMorning = {
      temperatureTarget: Number((casoleTempMin + (casoleTempMax - casoleTempMin) * 0.5).toFixed(1)),
      skyCondition: isSWFlow ? 'Nuvoloso con locali foschie' : (avgCloudCover >= 60 ? 'Nuvoloso' : 'Soleggiato o velato'),
      windSummary: `Calma di vento o bava (~${Math.max(1, Math.round(casoleWindSpeed * 0.6))} km/h)`
    };
    const casoleAfternoon = {
      temperatureTarget: casoleTempMax,
      skyCondition: casoleSkyCondition,
      rainProbabilityPercent: casoleRainProb,
      expectedPrecipMm: casoleRainMm,
      windSummary: `Debole brezza di valle da ${windDirCompass} (~${casoleWindSpeed} km/h)`
    };
    const casoleEveningNight = {
      temperatureTarget: casoleTempMin,
      skyCondition: isCasoleInversionActive ? 'Sereno con inversione termica notturna' : 'Cielo sereno o poco nuvoloso',
      windSummary: 'Calma notturna (< 3 km/h)'
    };

    // Confronto orografico calibrato
    const deltaTMinDesc = (celicoTempMin >= casoleTempMin)
      ? `inversione termica attiva a valle (Casole a ${casoleTempMin}°C contro ${celicoTempMin}°C a monte)`
      : `Celico più fredda di ${(casoleTempMin - celicoTempMin).toFixed(1)}°C di minima`;

    const orographicComparison =
      `Differenziale microclimatico Celico-Casole per domani: ${deltaTMinDesc} e di ${(casoleTempMax - celicoTempMax).toFixed(1)}°C di massima per il gradiente altimetrico (150m di dislivello). ${isStabilityRegime ? 'A Celico (820m) ventilazione notturna da Est (brezza catabatica silana) sempre attiva, a Casole calma notturna con accumulo radiativo. ' : ''}${stauNote}`;

    const result: TomorrowForecastResult = {
      targetDateIso,
      targetDateFormatted: targetDateFormattedCap,
      targetDayName: targetDayNameCap,
      coordinates: TOMORROW_PREDICTION_COORDS,
      tempMin: Math.min(celicoTempMin, casoleTempMin),
      tempMax: Math.max(celicoTempMax, casoleTempMax),
      tempAvg,
      rainSumMm,
      rainProbMax,
      windSpeedMax: calibratedPresilaWind,
      windGustMax: Math.max(celicoWindGust, casoleWindGust),
      windDirDeg,
      windDirCompass,
      windDirName,
      avgCloudCover,
      weatherCode,
      conditionText,
      iconType,
      summarySentence,
      hourlyBreakdown,
      celico: {
        name: 'Celico',
        altitude: 820,
        tempMin: celicoTempMin,
        tempMax: celicoTempMax,
        windSpeed: celicoWindSpeed,
        windGust: celicoWindGust,
        windSummary: celicoWindSummary,
        rainProb: celicoRainProb,
        rainMm: celicoRainMm,
        skyCondition: celicoSkyCondition || conditionText,
        iconType,
        frostRisk: celicoFrostRisk,
        snowLineMeters: celicoTempMin < 1.0 ? 850 : (celicoTempMin < 3.0 ? 1250 : null),
        frostRiskText: celicoFrostRiskText,
        snowLineText: celicoSnowLineText,
        microclimateNote: celicoMicroclimateNote,
        stauActive: isENEFlow || isSWFlow,
        morning: celicoMorning,
        afternoon: celicoAfternoon,
        eveningNight: celicoEveningNight
      },
      casole: {
        name: 'Casole Bruzio',
        altitude: 671,
        tempMin: casoleTempMin,
        tempMax: casoleTempMax,
        windSpeed: casoleWindSpeed,
        windGust: casoleWindGust,
        windSummary: casoleWindSummary,
        rainProb: casoleRainProb,
        rainMm: casoleRainMm,
        skyCondition: casoleSkyCondition || conditionText,
        iconType,
        frostRisk: casoleFrostRisk,
        snowLineMeters: casoleTempMin < 1.0 ? 950 : (casoleTempMin < 3.0 ? 1350 : null),
        frostRiskText: casoleFrostRiskText,
        snowLineText: casoleSnowLineText,
        microclimateNote: casoleMicroclimateNote,
        inversionActive: isCasoleInversionActive,
        stauActive: isSWFlow,
        morning: casoleMorning,
        afternoon: casoleAfternoon,
        eveningNight: casoleEveningNight
      },
      orographicComparison,
      lastUpdated: Date.now(),
      isFromCache: false,
      modelUsed,
      modelLabel,
      modelResolution,
      modelSourceLabel
    };

    // Salva in localStorage per la gestione cache
    try {
      localStorage.setItem(
        STORAGE_KEY_TOMORROW_CACHE,
        JSON.stringify({
          todayDateIso: todayIso,
          timestamp: Date.now(),
          data: result
        })
      );
    } catch {
      // ignore
    }

    // 3. LOG DI LOGGING PER DIAGNOSTICA IN CONSOLE
    console.log(
      `%c[Previsioni Domani Diagnostica] %cTarget Domani: ${targetDateIso} (${targetDateFormattedCap}) | Modello: ${modelLabel} (${modelUsed}) | Risoluzione: ${modelResolution} | T.Min Casole: ${casoleTempMin}°C | T.Min Celico: ${celicoTempMin}°C | Pioggia: ${rainSumMm} mm (${rainProbMax}%) | Vento Max: ${windSpeedMax} km/h (${windDirCompass}) | Env: ${isDev ? 'DEV/PREVIEW (cache bypassata)' : 'PROD'}`,
      'color: #a855f7; font-weight: bold;',
      'color: #f1f5f9;'
    );

    return result;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Errore fetch previsione domani da Open-Meteo, utilizzo cache o fallback locale:', err);

    // Se la chiamata fallisce, controlla se in cache esiste un dato strettamente valido per oggi/domani
    try {
      const cachedRaw = localStorage.getItem(STORAGE_KEY_TOMORROW_CACHE);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        const isStale =
          !cached.todayDateIso ||
          cached.todayDateIso < todayIso ||
          (cached.data?.targetDateIso && cached.data.targetDateIso < expectedTomorrowIso);

        if (isStale) {
          console.warn(`[TomorrowForecast] Cache obsoleta scartata (${cached.todayDateIso} < ${todayIso}).`);
          localStorage.removeItem(STORAGE_KEY_TOMORROW_CACHE);
        } else if (cached.data && cached.todayDateIso === todayIso && cached.data.targetDateIso === expectedTomorrowIso) {
          return {
            ...cached.data,
            isFromCache: true
          };
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY_TOMORROW_CACHE);
    }

    // Fallback sintetico calibrato sulla climatologia della Presila con data esatta di DOMANI
    const targetDateIso = expectedTomorrowIso;
    const tomorrowDate = new Date(targetDateIso + 'T12:00:00');
    const targetDayName = tomorrowDate.toLocaleDateString('it-IT', { weekday: 'long' });
    const targetDateFormatted = tomorrowDate.toLocaleDateString('it-IT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    console.log(
      `%c[Previsioni Domani Fallback Locale] %cTarget Domani: ${targetDateIso} (${targetDayName}) | Modello Climatologico Presila | Env: ${isDev ? 'DEV/PREVIEW' : 'PROD'}`,
      'color: #f59e0b; font-weight: bold;',
      'color: #f1f5f9;'
    );

    return {
      targetDateIso,
      targetDateFormatted: targetDateFormatted.charAt(0).toUpperCase() + targetDateFormatted.slice(1),
      targetDayName: targetDayName.charAt(0).toUpperCase() + targetDayName.slice(1),
      coordinates: TOMORROW_PREDICTION_COORDS,
      isUnavailable: true,
      tempMin: 0,
      tempMax: 0,
      tempAvg: 0,
      rainSumMm: 0,
      rainProbMax: 0,
      windSpeedMax: 0,
      windGustMax: 0,
      windDirDeg: 0,
      windDirCompass: '—',
      windDirName: '—',
      avgCloudCover: 0,
      weatherCode: -1,
      conditionText: 'Previsioni in aggiornamento / non disponibili',
      iconType: 'cloudy',
      summarySentence:
        'Previsioni per domani in aggiornamento e sincronizzazione con i modelli numerici.',
      hourlyBreakdown: [],
      celico: {
        name: 'Celico',
        altitude: 820,
        tempMin: 0,
        tempMax: 0,
        windSpeed: 0,
        windGust: 0,
        windSummary: 'Previsioni in aggiornamento',
        rainProb: 0,
        rainMm: 0,
        skyCondition: 'Previsioni in aggiornamento / non disponibili',
        iconType: 'cloudy',
        frostRisk: false,
        snowLineMeters: null
      },
      casole: {
        name: 'Casole Bruzio',
        altitude: 671,
        tempMin: 0,
        tempMax: 0,
        windSpeed: 0,
        windGust: 0,
        windSummary: 'Previsioni in aggiornamento',
        rainProb: 0,
        rainMm: 0,
        skyCondition: 'Previsioni in aggiornamento / non disponibili',
        iconType: 'cloudy',
        frostRisk: false,
        snowLineMeters: null
      },
      orographicComparison: 'Previsioni orografiche in aggiornamento.',
      lastUpdated: Date.now(),
      isFromCache: false,
      modelSourceLabel: 'Open-Meteo High-Res · In aggiornamento'
    };
  }
}
