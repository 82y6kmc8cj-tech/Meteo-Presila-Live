import {
  WeatherBulletinData,
  DailyBulletinLocation,
  WeeklyPhenomenonDay,
  PwsObservationData,
  ThreeDayForecastDay,
  TomorrowBulletinDetails
} from '../types';
import { getWmoCondition } from './weatherForecastService';
import { getStationDailyLogs, lineameteoEntryToDailyLog, StationDailyLog } from './storageService';
import {
  CELICO_DICEMBRE_2026_DAILY,
  CASOLE_DICEMBRE_2026_DAILY,
  CELICO_NOVEMBRE_2026_DAILY,
  CASOLE_NOVEMBRE_2026_DAILY,
  CELICO_OTTOBRE_2026_DAILY,
  CASOLE_OTTOBRE_2026_DAILY,
  CELICO_SETTEMBRE_2026_DAILY,
  CELICO_SETTEMBRE_2025_DAILY,
  CASOLE_SETTEMBRE_2026_DAILY
} from '../data/lineameteoDailyRecords';
import { fetchTomorrowForecast } from './tomorrowForecastService';
import { fetchOpenMeteoHighRes } from './openMeteoHighResClient';
import { getRomeDateISO, getRomeTomorrowDateISO, isDevOrPreviewEnvironment } from './forecastCacheManager';
import { calibrateWind } from './windCalibrationEngine';
import { calibrateDailyForecastMinMax, isCalmInversionObserved } from './thermalCalibrationEngine';
import { enforceRainCoherence } from '../utils/rainCoherence';

export const ALL_CONSOLIDATED_CELICO_RECORDS = [
  ...CELICO_DICEMBRE_2026_DAILY,
  ...CELICO_NOVEMBRE_2026_DAILY,
  ...CELICO_OTTOBRE_2026_DAILY,
  ...CELICO_SETTEMBRE_2026_DAILY,
  ...CELICO_SETTEMBRE_2025_DAILY
];

export const ALL_CONSOLIDATED_CASOLE_RECORDS = [
  ...CASOLE_DICEMBRE_2026_DAILY,
  ...CASOLE_NOVEMBRE_2026_DAILY,
  ...CASOLE_OTTOBRE_2026_DAILY,
  ...CASOLE_SETTEMBRE_2026_DAILY
];

const CASOLE_COORDS = { lat: 39.2908, lon: 16.3378, elevation: 671, name: 'Casole Bruzio' };
const CELICO_COORDS = { lat: 39.3178, lon: 16.3340, elevation: 820, name: 'Celico' };

const STORAGE_KEY_BULLETIN = 'meteo_casole_celico_morning_bulletin_v2';

/**
 * Generate a descriptive phenomenon string based on conditions
 */
function describePhenomenon(wmoCode: number, rainMm: number, tMin: number, tMax: number, gust: number): string {
  if (wmoCode >= 95) return 'Temporali con rovesci di forte intensità e scariche elettriche';
  if (wmoCode >= 71 && wmoCode <= 77) return 'Nevicata con imbiancamento dei rilievi oltre i 700-800m';
  if (wmoCode >= 80 && wmoCode <= 82) return `Rovesci intermittenti (${rainMm.toFixed(1)} mm totali)`;
  if (rainMm > 15) return `Pioggia battente e persistente (${rainMm.toFixed(1)} mm)`;
  if (rainMm > 2) return `Pioggia moderata con asfalto bagnato (${rainMm.toFixed(1)} mm)`;
  if (rainMm > 0.2 || (wmoCode >= 51 && wmoCode <= 55)) return `Pioviggine o pioggia debole isolata (${rainMm.toFixed(1)} mm)`;
  if (gust > 45) return `Vento forte a raffiche fino a ${gust.toFixed(0)} km/h con cielo variabile`;
  if (wmoCode === 45 || wmoCode === 48) return 'Foschia densa o nebbia al primo mattino, poi schiarite';
  if (tMax > 30) return `Caldo afoso estivo con punte di ${tMax.toFixed(1)}°C`;
  if (tMin < 2) return `Mattinata gelida con brina a valle (${tMin.toFixed(1)}°C)`;
  if (wmoCode <= 1) return 'Cielo terso e sereno con ottima visibilità';
  return 'Cielo parzialmente nuvoloso, tempo asciutto e ventilazione moderata';
}

/**
 * Recupera i dati effettivamente registrati dalla stazione per la giornata precedente.
 * Rispetta il vincolo rigoroso: "usa i dati effettivamente registrati dalla stazione.
 * Non aggiungere altri dati inesistenti."
 */
export function getActualStationYesterday(
  station: 'casole' | 'celico',
  pws?: PwsObservationData | null
): DailyBulletinLocation['yesterday'] {
  const now = new Date();
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const yYear = y.getFullYear();
  const yMonth = y.getMonth() + 1;
  const yDay = y.getDate();
  const yDateStr = `${yYear}-${String(yMonth).padStart(2, '0')}-${String(yDay).padStart(2, '0')}`;
  const yDateFormatted = y.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  if (station === 'celico') {
    // 1. Cerca nei log della stazione Celico #2610
    const celicoLogs = getStationDailyLogs('CELICO_2610');
    let log: StationDailyLog | null = celicoLogs[yDateStr] || null;

    if (!log) {
      const lineameteoEntry = ALL_CONSOLIDATED_CELICO_RECORDS.find(e => e.date === yDateStr);
      if (lineameteoEntry) {
        log = lineameteoEntryToDailyLog(lineameteoEntry);
      }
    }

    if (log) {
      const rain = Number(log.precipTotal.toFixed(1));
      const tMin = Number(log.tempMin.toFixed(1));
      const tMax = Number(log.tempMax.toFixed(1));
      const tAvg = Number(log.tempAvg.toFixed(1));
      const gust = Number(log.windGustMax.toFixed(1));

      return {
        tempMin: tMin,
        tempMax: tMax,
        tempAvg: tAvg,
        rainTotal: rain,
        maxWindGust: gust,
        recordDate: yDateStr,
        source: 'Stazione LineaMeteo #2610 (Archivio Ufficiale)',
        isActualRecorded: true,
        isMissing: false,
        summary: `Dati ufficiali registrati dalla stazione LineaMeteo #2610 (Celico 820m) il ${yDateFormatted}: T.Min ${tMin}°C, T.Max ${tMax}°C, Media ${tAvg}°C, Pioggia ${rain} mm, Raffica max ${gust} km/h.`
      };
    }

    // Se la giornata esatta di ieri non è archiviata, cerca l'ultima rilevazione effettiva registrata dalla stazione
    const allCelico = [...ALL_CONSOLIDATED_CELICO_RECORDS].sort((a, b) => b.date.localeCompare(a.date));
    const latest = allCelico[0];
    if (latest) {
      return {
        tempMin: latest.tempMin,
        tempMax: latest.tempMax,
        tempAvg: latest.tempAvg,
        rainTotal: latest.precipTotal,
        maxWindGust: latest.windGustMax,
        recordDate: latest.date,
        source: 'Stazione LineaMeteo #2610',
        isActualRecorded: true,
        isMissing: false,
        summary: `Ultima rilevazione registrata dalla stazione LineaMeteo #2610 il ${latest.date}: Min ${latest.tempMin}°C, Max ${latest.tempMax}°C, Media ${latest.tempAvg}°C, Pioggia ${latest.precipTotal} mm.`
      };
    }

    return {
      tempMin: 0,
      tempMax: 0,
      tempAvg: 0,
      rainTotal: 0,
      maxWindGust: 0,
      recordDate: yDateStr,
      source: 'Stazione LineaMeteo #2610',
      isActualRecorded: false,
      isMissing: true,
      summary: 'Dati della giornata precedente non registrati dalla stazione di Celico.'
    };
  } else {
    // Casole Bruzio (ICASAL84)
    const casoleLogs = getStationDailyLogs('ICASAL84');
    let log: StationDailyLog | null = casoleLogs[yDateStr] || null;

    if (!log) {
      const lineameteoCasole = ALL_CONSOLIDATED_CASOLE_RECORDS.find(e => e.date === yDateStr);
      if (lineameteoCasole) {
        log = lineameteoEntryToDailyLog(lineameteoCasole);
      }
    }

    if (log) {
      const rain = Number(log.precipTotal.toFixed(1));
      const tMin = Number(log.tempMin.toFixed(1));
      const tMax = Number(log.tempMax.toFixed(1));
      const tAvg = Number(log.tempAvg.toFixed(1));
      const gust = Number(log.windGustMax.toFixed(1));

      return {
        tempMin: tMin,
        tempMax: tMax,
        tempAvg: tAvg,
        rainTotal: rain,
        maxWindGust: gust,
        recordDate: yDateStr,
        source: 'Stazione ICASAL84 (Telemetria Diretta)',
        isActualRecorded: true,
        isMissing: false,
        summary: `Dati effettivi registrati dalla centralina ICASAL84 (Casole Bruzio 671m) il ${yDateFormatted}: T.Min ${tMin}°C, T.Max ${tMax}°C, Media ${tAvg}°C, Pioggia ${rain} mm, Raffica max ${gust} km/h.`
      };
    }

    // Se ieri non c'è, cerca l'ultimo giorno effettivo registrato in casoleLogs
    const logDates = Object.keys(casoleLogs).sort().reverse();
    if (logDates.length > 0) {
      const latestLog = casoleLogs[logDates[0]];
      return {
        tempMin: latestLog.tempMin,
        tempMax: latestLog.tempMax,
        tempAvg: latestLog.tempAvg,
        rainTotal: latestLog.precipTotal,
        maxWindGust: latestLog.windGustMax,
        recordDate: latestLog.date,
        source: 'Stazione ICASAL84',
        isActualRecorded: true,
        isMissing: false,
        summary: `Ultima rilevazione registrata dalla centralina ICASAL84 il ${latestLog.date}: Min ${latestLog.tempMin}°C, Max ${latestLog.tempMax}°C, Media ${latestLog.tempAvg}°C, Pioggia ${latestLog.precipTotal} mm.`
      };
    }

    // Se non ci sono record nei log di Casole, non aggiungiamo dati inesistenti
    return {
      tempMin: 0,
      tempMax: 0,
      tempAvg: 0,
      rainTotal: 0,
      maxWindGust: 0,
      recordDate: yDateStr,
      source: 'Stazione ICASAL84',
      isActualRecorded: false,
      isMissing: true,
      summary: 'Dati della giornata precedente non registrati dalla stazione ICASAL84 (nessuna registrazione pervenuta).'
    };
  }
}

function generateForecastDaysAndTomorrow(
  dCasole: any,
  dCelico: any,
  todayIndex: number,
  now: Date
): { threeDayForecast: ThreeDayForecastDay[]; tomorrowBulletin: TomorrowBulletinDetails } {
  const dayNames = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  const monthsShort = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  const keys: ('today' | 'tomorrow' | 'after_tomorrow')[] = ['today', 'tomorrow', 'after_tomorrow'];
  const labels = ['Oggi', 'Domani', 'Dopodomani'];

  const hasLiveData = Boolean(
    dCasole?.time &&
    dCelico?.time &&
    todayIndex >= 0 &&
    dCasole.temperature_2m_max?.[todayIndex] != null &&
    dCelico.temperature_2m_max?.[todayIndex] != null
  );

  if (!hasLiveData) {
    const unavailableForecast: ThreeDayForecastDay[] = [];
    for (let fIdx = 0; fIdx < 3; fIdx++) {
      const fDateObj = new Date(now.getTime() + fIdx * 86400000);
      const fDayOfWeek = dayNames[fDateObj.getDay()];
      const fDateFormatted = `${String(fDateObj.getDate()).padStart(2, '0')} ${monthsShort[fDateObj.getMonth()]}`;
      const fDateRaw = fDateObj.toISOString().split('T')[0];

      unavailableForecast.push({
        key: keys[fIdx],
        label: labels[fIdx],
        dayName: fDayOfWeek,
        dateFormatted: fDateFormatted,
        fullDateStr: fDateRaw,
        isTomorrow: fIdx === 1,
        isUnavailable: true,
        conditionText: 'Previsioni in aggiornamento / non disponibili',
        iconType: 'cloudy',
        tMin: null,
        tMax: null,
        synopticTrend: 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.'
      });
    }

    const tomorrowDateObj = new Date(now.getTime() + 86400000);
    const targetDateFormatted = tomorrowDateObj.toLocaleDateString('it-IT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const unavailableTomorrow: TomorrowBulletinDetails = {
      targetDateFormatted: targetDateFormatted.charAt(0).toUpperCase() + targetDateFormatted.slice(1),
      targetDayName: dayNames[tomorrowDateObj.getDay()],
      synopticNarrative: 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.',
      summarySentence: 'Previsioni in aggiornamento / non disponibili.',
      conditionText: 'In aggiornamento',
      iconType: 'cloudy',
      isUnavailable: true,
      celico: {
        name: 'Celico',
        altitude: 820,
        skyCondition: 'In aggiornamento',
        tempMin: null,
        tempMax: null,
        windSummary: 'Previsioni in aggiornamento',
        rainProb: 0,
        expectedRainMm: 0,
        frostRiskText: 'Dati in aggiornamento',
        snowLineText: 'Dati in aggiornamento',
        microclimateNote: 'Dati in aggiornamento.'
      },
      casole: {
        name: 'Casole Bruzio',
        altitude: 671,
        skyCondition: 'In aggiornamento',
        tempMin: null,
        tempMax: null,
        windSummary: 'Previsioni in aggiornamento',
        rainProb: 0,
        expectedRainMm: 0,
        frostRiskText: 'Dati in aggiornamento',
        snowLineText: 'Dati in aggiornamento',
        microclimateNote: 'Dati in aggiornamento.'
      },
      orographicComparison: 'Previsioni microclimatiche in aggiornamento.'
    };

    return { threeDayForecast: unavailableForecast, tomorrowBulletin: unavailableTomorrow };
  }

  const threeDayForecast: ThreeDayForecastDay[] = [];

  for (let fIdx = 0; fIdx < 3; fIdx++) {
    const dayIdx = todayIndex + fIdx;
    const fDateRaw = dCasole.time[dayIdx] || dCelico.time[dayIdx];
    if (!fDateRaw) continue;

    const fDateObj = new Date(fDateRaw + 'T12:00:00');
    const fDayOfWeek = dayNames[fDateObj.getDay()];
    const fDateFormatted = `${String(fDateObj.getDate()).padStart(2, '0')} ${monthsShort[fDateObj.getMonth()]}`;

    const rawCeTMin = Number(dCelico.temperature_2m_min[dayIdx]);
    const rawCeTMax = Number(dCelico.temperature_2m_max[dayIdx]);
    const ceWmo = Number(dCelico.weather_code[dayIdx]);
    const rawCeRainProb = Number(dCelico.precipitation_probability_max?.[dayIdx] ?? 0);
    const rawCeRainMm = Number(dCelico.precipitation_sum?.[dayIdx] ?? 0);
    const rawCeWind = Number(dCelico.wind_speed_10m_max?.[dayIdx] ?? 10);
    const rawCeGust = Number(dCelico.wind_gusts_10m_max?.[dayIdx] ?? Math.round(rawCeWind * 1.55));
    const ceDirDeg = Number(dCelico.wind_direction_10m_dominant?.[dayIdx] ?? 270);

    const rawCTMin = Number(dCasole.temperature_2m_min[dayIdx]);
    const rawCTMax = Number(dCasole.temperature_2m_max[dayIdx]);
    const cWmo = Number(dCasole.weather_code[dayIdx]);
    const rawCRainProb = Number(dCasole.precipitation_probability_max?.[dayIdx] ?? 0);
    const rawCRainMm = Number(dCasole.precipitation_sum?.[dayIdx] ?? 0);
    const rawCWind = Number(dCasole.wind_speed_10m_max?.[dayIdx] ?? 8);
    const rawCGust = Number(dCasole.wind_gusts_10m_max?.[dayIdx] ?? Math.round(rawCWind * 1.5));
    const cDirDeg = Number(dCasole.wind_direction_10m_dominant?.[dayIdx] ?? 260);

    const ceWindCalib = calibrateWind('CELICO', ceDirDeg, rawCeGust, rawCeWind);
    const ceWind = ceWindCalib.calibratedSpeed;
    const ceGust = ceWindCalib.calibratedGust;

    const cWindCalib = calibrateWind('CASOLE', cDirDeg, rawCGust, rawCWind);
    const cWind = cWindCalib.calibratedSpeed;
    const cGust = cWindCalib.calibratedGust;

    const estCeCloud = ceWmo <= 1 ? 15 : ceWmo === 2 ? 38 : ceWmo === 3 ? 85 : 90;
    const estCCloud = cWmo <= 1 ? 15 : cWmo === 2 ? 38 : cWmo === 3 ? 85 : 90;

    const ceThermal = calibrateDailyForecastMinMax('CELICO', {
      rawMin: rawCeTMin,
      rawMax: rawCeTMax,
      avgCloudCover: estCeCloud,
      maxWindSpeed: ceWind,
      rainMm: rawCeRainMm,
      weatherCode: ceWmo
    });
    const ceTMin = ceThermal.minTemp;
    const ceTMax = ceThermal.maxTemp;

    const cThermal = calibrateDailyForecastMinMax('CASOLE', {
      rawMin: rawCTMin,
      rawMax: rawCTMax,
      avgCloudCover: estCCloud,
      maxWindSpeed: cWind,
      rainMm: rawCRainMm,
      weatherCode: cWmo
    });
    let cTMin = cThermal.minTemp;
    const cTMax = cThermal.maxTemp;

    const isCalmClearNight = (cWmo <= 2 && ceWmo <= 2 && cWind <= 10 && rawCRainMm < 0.5);
    const allowInversion = isCalmClearNight && isCalmInversionObserved();
    if (!allowInversion && cTMin < ceTMin + 0.8) {
      cTMin = Number((ceTMin + 0.8).toFixed(1));
    }
    const casoleInversionActive = allowInversion && cTMin < ceTMin;

    const isStabilityRegime = ceWind <= 22 && (ceTMax - ceTMin >= 6.0 || isCalmClearNight);
    const celicoWindCompass = isStabilityRegime ? 'E (notte) / W (giorno)' : ceWindCalib.quadrant;

    let ceRainMm = rawCeRainMm;
    let ceRainProb = rawCeRainProb;
    if (ceRainMm > 1.0 || ceRainProb > 30) {
      ceRainMm = Number((ceRainMm * 1.35).toFixed(1));
      ceRainProb = Math.min(100, Math.round(ceRainProb * 1.25));
    }

    const ceRainCoherent = enforceRainCoherence(ceRainMm, ceRainProb);
    const cRainCoherent = enforceRainCoherence(rawCRainMm, rawCRainProb);
    ceRainMm = ceRainCoherent.rainMm;
    ceRainProb = ceRainCoherent.rainProb;
    const finalCRainMm = cRainCoherent.rainMm;
    const finalCRainProb = cRainCoherent.rainProb;

    const ceCond = getWmoCondition(ceWmo);
    const cCond = getWmoCondition(cWmo);

    let dominantWmo = cWmo;
    if (ceWmo >= 80 || cWmo >= 80) {
      dominantWmo = Math.max(ceWmo, cWmo);
    } else if (ceWmo >= 50 || cWmo >= 50) {
      dominantWmo = Math.max(ceWmo, cWmo);
    } else if (ceWmo === 3 || cWmo === 3) {
      dominantWmo = 3;
    } else if (ceWmo === 2 || cWmo === 2) {
      dominantWmo = 2;
    } else {
      dominantWmo = Math.max(ceWmo, cWmo);
    }
    const dominantCond = getWmoCondition(dominantWmo);

    const dayMin = parseFloat(cTMin.toFixed(1));
    const dayMax = parseFloat(cTMax.toFixed(1));

    const maxDayRain = Math.max(ceRainMm, finalCRainMm);
    const maxDayProb = Math.max(ceRainProb, finalCRainProb);
    const maxGust = Math.max(ceGust, cGust);
    const rainSnippet = (maxDayRain >= 0.5 || maxDayProb >= 35)
      ? `possibili precipitazioni (~${maxDayRain.toFixed(1)} mm, probabilità ${maxDayProb}%)`
      : `tempo asciutto (probabilità pioggia ${maxDayProb}%)`;

    let trendDescription = '';
    if (dominantWmo >= 95) {
      trendDescription = `Instabilità convettiva con temporali e locali grandinate (${maxDayRain.toFixed(1)} mm stimati, probabilità ${maxDayProb}%); raffiche fino a ${Math.round(maxGust)} km/h. Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (dominantWmo >= 71 && dominantWmo <= 77) {
      trendDescription = `Precipitazioni nevose sui rilievi montani oltre 800-1000m (${maxDayRain.toFixed(1)} mm eq., probabilità ${maxDayProb}%). Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (dominantWmo >= 80 && dominantWmo <= 82) {
      trendDescription = `Rovesci intermittenti previsti lungo la fascia presilana (${maxDayRain.toFixed(1)} mm, probabilità ${maxDayProb}%), con ventilazione a tratti vivace (${Math.round(maxGust)} km/h). Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (maxDayRain >= 0.5 || maxDayProb >= 40) {
      trendDescription = `Nuvolosità orografica da stau con piogge a tratti (${maxDayRain.toFixed(1)} mm, probabilità ${maxDayProb}%). Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (dominantWmo === 3) {
      trendDescription = `Cielo molto nuvoloso o coperto per nubi basse a ridosso della Sila, ${rainSnippet}. Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (dominantWmo === 45 || dominantWmo === 48) {
      trendDescription = `Foschie dense o banchi di nebbia nei fondovalle al primo mattino, poi schiarite; ${rainSnippet}. Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else if (dominantWmo === 2) {
      trendDescription = `Cielo parzialmente nuvoloso con nubi sparse e schiarite; ${rainSnippet}. Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    } else {
      trendDescription = `Cielo in prevalenza sereno con ottima visibilità; ${rainSnippet}. Temperature: minima ${dayMin.toFixed(1)}°C e massima ${dayMax.toFixed(1)}°C.`;
    }

    threeDayForecast.push({
      key: keys[fIdx],
      label: labels[fIdx],
      dayName: fDayOfWeek,
      dateFormatted: fDateFormatted,
      fullDateStr: fDateRaw,
      isTomorrow: fIdx === 1,
      isUnavailable: false,
      conditionText: dominantCond.text,
      iconType: dominantCond.iconType,
      weatherCode: dominantWmo,
      tMin: dayMin,
      tMax: dayMax,
      celico: {
        tempMin: parseFloat(ceTMin.toFixed(1)),
        tempMax: parseFloat(ceTMax.toFixed(1)),
        weatherCode: ceWmo,
        conditionText: ceCond.text,
        iconType: ceCond.iconType,
        rainProb: ceRainProb,
        rainMm: ceRainMm,
        windSpeed: Math.round(ceWind),
        windGust: Math.round(ceGust),
        windDirCompass: celicoWindCompass,
        snowLineMeters: ceTMin < 1 ? 850 : (ceTMin < 3 ? 1250 : null),
        frostRisk: ceTMin <= 2.5,
        phenomenon: describePhenomenon(ceWmo, ceRainMm, ceTMin, ceTMax, ceGust)
      },
      casole: {
        tempMin: parseFloat(cTMin.toFixed(1)),
        tempMax: parseFloat(cTMax.toFixed(1)),
        weatherCode: cWmo,
        conditionText: cCond.text,
        iconType: cCond.iconType,
        rainProb: finalCRainProb,
        rainMm: finalCRainMm,
        windSpeed: Math.round(cWind),
        windGust: Math.round(cGust),
        windDirCompass: casoleInversionActive ? 'Calma notturna / Brezza SW' : 'SW/W',
        snowLineMeters: cTMin < 1 ? 950 : (cTMin < 3 ? 1350 : null),
        frostRisk: cTMin <= 2.5,
        phenomenon: describePhenomenon(cWmo, finalCRainMm, cTMin, cTMax, cGust)
      },
      synopticTrend: trendDescription
    });
  }

  const tomorrow = threeDayForecast[1];
  const tomorrowDateObj = new Date(tomorrow.fullDateStr + 'T12:00:00');
  const targetDateFormatted = tomorrowDateObj.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const isTomorrowRainy = tomorrow.celico.rainMm >= 0.5 || tomorrow.casole.rainMm >= 0.5;
  const tomorrowRainSnippet = isTomorrowRainy
    ? `Precipitazioni previste nelle 24 ore: attesi circa ${Math.max(tomorrow.celico.rainMm, tomorrow.casole.rainMm).toFixed(1)} mm con probabilità massima al ${Math.max(tomorrow.celico.rainProb, tomorrow.casole.rainProb)}%.`
    : `Precipitazioni assenti o trascurabili (probabilità ${Math.max(tomorrow.celico.rainProb, tomorrow.casole.rainProb)}%), con tempo asciutto su tutta la fascia presilana.`;

  const dynamicSynopticNarrative = `Per la giornata di domani ${targetDateFormatted.toLowerCase()}, la fascia presilana vedrà condizioni di cielo ${(tomorrow.conditionText || tomorrow.casole.conditionText || 'variabile').toLowerCase()}. ${tomorrowRainSnippet} Ventilazione sui rilievi di Celico da ${tomorrow.celico.windDirCompass} (media ${tomorrow.celico.windSpeed} km/h, raffiche fino a ${tomorrow.celico.windGust} km/h), mentre a Casole Bruzio la ventilazione sarà più debole (${tomorrow.casole.windSpeed} km/h). Temperature stimate: minima di ${tomorrow.tMin}°C e massima di ${tomorrow.tMax}°C (Celico: ${tomorrow.celico.tempMin}°C / ${tomorrow.celico.tempMax}°C; Casole Bruzio: ${tomorrow.casole.tempMin}°C / ${tomorrow.casole.tempMax}°C).`;

  const tomorrowBulletin: TomorrowBulletinDetails = {
    targetDateFormatted: targetDateFormatted.charAt(0).toUpperCase() + targetDateFormatted.slice(1),
    targetDayName: tomorrow.dayName,
    synopticNarrative: dynamicSynopticNarrative,
    summarySentence: dynamicSynopticNarrative,
    tempMin: tomorrow.tMin,
    tempMax: tomorrow.tMax,
    conditionText: tomorrow.conditionText,
    iconType: tomorrow.iconType,
    isUnavailable: false,
    celico: {
      name: 'Celico',
      altitude: 820,
      skyCondition: tomorrow.celico.conditionText,
      tempMin: tomorrow.celico.tempMin,
      tempMax: tomorrow.celico.tempMax,
      windSummary: `Brezza notturna da Est mantenuta (catabatica silana 8-12 km/h), rotazione diurna a Ovest (${tomorrow.celico.windSpeed} km/h, raffiche a ${tomorrow.celico.windGust} km/h)`,
      rainProb: tomorrow.celico.rainProb,
      expectedRainMm: tomorrow.celico.rainMm,
      frostRiskText: tomorrow.celico.frostRisk ? 'Rischio gelate/brinate presente all\'alba' : 'Assente (minime sopra zero)',
      snowLineText: tomorrow.celico.snowLineMeters ? `Quota neve a ${tomorrow.celico.snowLineMeters}m` : 'Assente (oltre 2000m)',
      microclimateNote: 'Altitudine 820m s.l.m.: componente notturna da Est (brezza catabatica silana) mantenuta nei regimi di stabilità, impedendo il ristagno freddo e mantenendo l\'aria tersa.'
    },
    casole: {
      name: 'Casole Bruzio',
      altitude: 671,
      skyCondition: tomorrow.casole.conditionText,
      tempMin: tomorrow.casole.tempMin,
      tempMax: tomorrow.casole.tempMax,
      windSummary: `Calma notturna (< 5 km/h), poi brezza diurna Sud-Occidentale (${tomorrow.casole.windSpeed} km/h)`,
      rainProb: tomorrow.casole.rainProb,
      expectedRainMm: tomorrow.casole.rainMm,
      frostRiskText: tomorrow.casole.frostRisk ? 'Rischio gelate/brinate all\'alba' : 'Assente (minime sopra 2°C)',
      snowLineText: tomorrow.casole.snowLineMeters ? `Quota neve a ${tomorrow.casole.snowLineMeters}m` : 'Assente (oltre 2000m)',
      microclimateNote: 'Altitudine 671m s.l.m.: conca pedemontana con gradiente termico standard (150m di dislivello rispetto a Celico 820m). In condizioni di cielo sereno e calma notturna può attivarsi inversione radiativa.'
    },
    orographicComparison: tomorrow.casole.tempMin < tomorrow.celico.tempMin
      ? `Differenziale Celico-Casole per domani: l'inversione termica notturna nel fondovalle di Casole Bruzio determina una minima di ${tomorrow.casole.tempMin}°C a Casole e ${tomorrow.celico.tempMin}°C a Celico. Rischio pioggia al ${tomorrow.celico.rainProb}% a Celico e ${tomorrow.casole.rainProb}% a Casole.`
      : `Differenziale Celico-Casole per domani: il dislivello altimetrico di 150m determina una minima naturale più fredda a Celico (${tomorrow.celico.tempMin}°C) rispetto a Casole (${tomorrow.casole.tempMin}°C). Rischio pioggia al ${tomorrow.celico.rainProb}% a Celico e ${tomorrow.casole.rainProb}% a Casole.`
  };

  return { threeDayForecast, tomorrowBulletin };
}

/**
 * Builds fallback bulletin data based on actual station logs & Presila climatology
 */
function buildFallbackBulletin(pws?: PwsObservationData | null): WeatherBulletinData {
  const now = new Date();
  const dateStr = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = '07:30';

  const dayNames = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];

  const weeklyDays: WeeklyPhenomenonDay[] = [];
  let rainCasoleTot = 0;
  let rainCelicoTot = 0;
  let rainyCount = 0;

  const celicoEntries = ALL_CONSOLIDATED_CELICO_RECORDS;
  const casoleLogs = getStationDailyLogs('ICASAL84');

  for (let i = 7; i >= 1; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dayName = dayNames[d.getDay()];
    const dStr = d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
    const isoStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const celicoDay = celicoEntries.find(e => e.date === isoStr);
    const casoleDay = casoleLogs[isoStr];

    const casoleRain = casoleDay ? casoleDay.precipTotal : 0;
    const celicoRain = celicoDay ? celicoDay.precipTotal : (casoleDay ? casoleDay.precipTotal : 0);
    const casoleMin = casoleDay ? casoleDay.tempMin : (celicoDay ? celicoDay.tempMin + 1.0 : 15.0);
    const casoleMax = casoleDay ? casoleDay.tempMax : (celicoDay ? celicoDay.tempMax + 1.2 : 24.0);
    const celicoMin = celicoDay ? celicoDay.tempMin : (casoleDay ? casoleDay.tempMin - 1.0 : 14.0);
    const celicoMax = celicoDay ? celicoDay.tempMax : (casoleDay ? casoleDay.tempMax - 1.2 : 22.8);
    const celicoGust = celicoDay ? celicoDay.windGustMax : 18.0;
    const casoleGust = casoleDay ? casoleDay.windGustMax : 15.0;

    const isRainy = casoleRain > 0.2 || celicoRain > 0.2;
    if (isRainy) rainyCount++;
    rainCasoleTot += casoleRain;
    rainCelicoTot += celicoRain;

    const wmo = isRainy ? (Math.max(casoleRain, celicoRain) > 5 ? 80 : 61) : 1;

    weeklyDays.push({
      date: dStr,
      dayOfWeek: dayName,
      casole: {
        tempMin: parseFloat(casoleMin.toFixed(1)),
        tempMax: parseFloat(casoleMax.toFixed(1)),
        rain: parseFloat(casoleRain.toFixed(1)),
        phenomenon: describePhenomenon(wmo, casoleRain, casoleMin, casoleMax, casoleGust),
        conditionCode: isRainy ? 'rain' : 'partlyCloudy'
      },
      celico: {
        tempMin: parseFloat(celicoMin.toFixed(1)),
        tempMax: parseFloat(celicoMax.toFixed(1)),
        rain: parseFloat(celicoRain.toFixed(1)),
        phenomenon: describePhenomenon(wmo, celicoRain, celicoMin, celicoMax, celicoGust),
        conditionCode: isRainy ? 'rain' : 'partlyCloudy'
      }
    });
  }

  const casoleYesterday = getActualStationYesterday('casole', pws);
  const celicoYesterday = getActualStationYesterday('celico', pws);

  const { threeDayForecast, tomorrowBulletin } = generateForecastDaysAndTomorrow(null, null, -1, now);

  let wMax = -99;
  let wMaxLoc = 'Casole Bruzio';
  let wMaxDate = '';
  let wMin = 99;
  let wMinLoc = 'Celico';
  let wMinDate = '';
  weeklyDays.forEach(d => {
    if (d.casole.tempMax > wMax) { wMax = d.casole.tempMax; wMaxLoc = 'Casole Bruzio'; wMaxDate = d.date; }
    if (d.celico.tempMax > wMax) { wMax = d.celico.tempMax; wMaxLoc = 'Celico'; wMaxDate = d.date; }
    if (d.celico.tempMin < wMin) { wMin = d.celico.tempMin; wMinLoc = 'Celico'; wMinDate = d.date; }
    if (d.casole.tempMin < wMin) { wMin = d.casole.tempMin; wMinLoc = 'Casole Bruzio'; wMinDate = d.date; }
  });

  return {
    issueDate: dateStr,
    issueDateIso: getRomeDateISO(now),
    formattedTime: timeStr,
    edition: 'Edizione delle ' + timeStr,
    synopticSummary:
      'Previsioni in fase di aggiornamento e sincronizzazione con i modelli meteorologici ad alta risoluzione. Consulta le telemetrie in tempo reale per lo stato atmosferico attuale.',
    casole: {
      name: 'Casole Bruzio (Casali del Manco)',
      elevation: 671,
      today: {
        summary: pws?.temp != null
          ? `Telemetria stazione Casole: temperatura ${pws.temp.toFixed(1)}°C, umidità ${pws.humidity ?? 65}%. Previsioni dettagliate in aggiornamento.`
          : 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.',
        condition: 'In aggiornamento',
        tempMin: pws?.temp ? Number((pws.temp - 2).toFixed(1)) : 0,
        tempMax: pws?.temp ? Number((pws.temp + 2).toFixed(1)) : 0,
        humidityAvg: pws?.humidity ?? 65,
        windDescription: pws?.windSpeed ? `Vento live ${pws.windSpeed} km/h` : 'Previsioni in aggiornamento',
        rainProbability: 0,
        expectedRainMm: 0,
        snowLevelMeters: null,
        uvIndex: 1,
        bioclimaticComfort: 'Previsioni in aggiornamento'
      },
      yesterday: casoleYesterday
    },
    celico: {
      name: 'Celico Presila',
      elevation: 750,
      today: {
        summary: 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.',
        condition: 'In aggiornamento',
        tempMin: pws?.temp ? Number((pws.temp - 3).toFixed(1)) : 0,
        tempMax: pws?.temp ? Number((pws.temp + 1).toFixed(1)) : 0,
        humidityAvg: 70,
        windDescription: 'Previsioni in aggiornamento',
        rainProbability: 0,
        expectedRainMm: 0,
        snowLevelMeters: null,
        uvIndex: 1,
        bioclimaticComfort: 'Previsioni in aggiornamento'
      },
      yesterday: celicoYesterday
    },
    microclimaticComparison:
      'Confronto microclimatico in aggiornamento. Rilevamento telemetrico attivo.',
    tomorrowBulletin,
    threeDayForecast,
    weeklySummary: {
      startDate: weeklyDays[0]?.date ?? '7 giorni fa',
      endDate: weeklyDays[weeklyDays.length - 1]?.date ?? 'Ieri',
      totalRainCasole: parseFloat(rainCasoleTot.toFixed(1)),
      totalRainCelico: parseFloat(rainCelicoTot.toFixed(1)),
      rainyDaysCount: rainyCount,
      dryDaysCount: 7 - rainyCount,
      weeklyMaxTemp: { value: wMax !== -99 ? wMax : 15.0, location: wMaxLoc, date: wMaxDate || 'Ieri' },
      weeklyMinTemp: { value: wMin !== 99 ? wMin : 5.0, location: wMinLoc, date: wMinDate || 'Ieri' },
      highlightEvents: [
        `Consuntivo settimanale basato sulle rilevazioni registrate dalle stazioni meteo della Presila.`,
        `Accumulo settimanale totale: ${rainCasoleTot.toFixed(1)} mm a Casole Bruzio contro ${rainCelicoTot.toFixed(1)} mm a Celico.`,
        `Registrati ${rainyCount} giorni con precipitazioni misurabili e ${7 - rainyCount} giorni stabili e soleggiati.`
      ],
      days: weeklyDays,
      agroClimaticAssessment:
        'Stato agrometeorologico monitorato in tempo reale mediante le stazioni e i sensori al suolo della Presila Cosentina.'
    }
  };
}

/**
 * Fetch live data from Open-Meteo for Casole & Celico with past 7 days and forecast
 * Utilizza prioritariamente la catena ad alta risoluzione orografica (ICON-D2 / Best Match)
 * con fallback trasparente su ICON-EU (7 km) ed ECMWF IFS (9 km).
 */
export async function fetchWeatherBulletin(pws?: PwsObservationData | null, force: boolean = false): Promise<WeatherBulletinData> {
  const isDev = isDevOrPreviewEnvironment();
  // 1. FORZATURA ORARIO E DATA LOCALE ITALIANA (Europe/Rome)
  const currentRomeDate = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const tomorrowRomeDate = getRomeTomorrowDateISO();

  // 2. DISABILITAZIONE CACHE IN AMBIENTE DI SVILUPPO E INVALIDAZIONE IN PRODUZIONE
  if (!isDev && !force) {
    try {
      const cached = localStorage.getItem(STORAGE_KEY_BULLETIN);
      if (cached) {
        const parsed = JSON.parse(cached) as WeatherBulletinData;
        if (parsed.issueDateIso && parsed.issueDateIso < currentRomeDate) {
          console.warn(`[WeatherBulletin] Cache bollettino obsoleta (${parsed.issueDateIso} < ${currentRomeDate}). Rimozione immediata.`);
          localStorage.removeItem(STORAGE_KEY_BULLETIN);
        } else if (parsed.issueDateIso === currentRomeDate) {
          return {
            ...parsed,
            isFromCache: true
          };
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY_BULLETIN);
    }
  } else {
    try {
      localStorage.removeItem(STORAGE_KEY_BULLETIN);
    } catch {}
  }

  try {
    const [casoleRes, celicoRes, tomorrowResult] = await Promise.all([
      fetchOpenMeteoHighRes({
        latitude: CASOLE_COORDS.lat,
        longitude: CASOLE_COORDS.lon,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,uv_index_max',
        past_days: 7,
        forecast_days: 4,
        timezone: 'Europe/Rome',
        extraParams: { _t: Date.now(), nocache: '1' }
      }),
      fetchOpenMeteoHighRes({
        latitude: CELICO_COORDS.lat,
        longitude: CELICO_COORDS.lon,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,uv_index_max',
        past_days: 7,
        forecast_days: 4,
        timezone: 'Europe/Rome',
        extraParams: { _t: Date.now(), nocache: '1' }
      }),
      fetchTomorrowForecast(force || isDev).catch(err => {
        console.warn('Errore recupero forecast domani per coordinate 39.30, 16.35:', err);
        return null;
      })
    ]);

    // 3. LOG DI LOGGING PER DIAGNOSTICA IN CONSOLE
    console.log(
      `%c[Bollettino Presila Diagnostica] %cData Oggi: ${currentRomeDate} | Target Domani: ${tomorrowRomeDate} | Modello Casole: ${casoleRes.modelLabel} (${casoleRes.modelUsed}) | Modello Celico: ${celicoRes.modelLabel} (${celicoRes.modelUsed}) | Target Domani: ${tomorrowResult?.targetDateIso || 'N/D'} | Env: ${isDev ? 'DEV/PREVIEW (cache bypassata)' : 'PROD'}`,
      'color: #10b981; font-weight: bold;',
      'color: #f8fafc;'
    );

    const jsonCasole = casoleRes.data;
    const jsonCelico = celicoRes.data;

    const dCasole = jsonCasole.daily;
    const dCelico = jsonCelico.daily;

    if (!dCasole?.time || !dCelico?.time || dCasole.time.length < 8) {
      throw new Error('Dati giornalieri insufficienti da Open-Meteo');
    }

    const now = new Date();
    const dateStr = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const currentHour = now.getHours();
    const timeStr = `${String(currentHour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    let todayIndex = dCasole.time.findIndex((t: string) => t === currentRomeDate);
    if (todayIndex === -1) {
      todayIndex = dCelico.time.findIndex((t: string) => t === currentRomeDate);
    }
    if (todayIndex === -1) {
      todayIndex = Math.max(0, dCasole.time.length - 4);
    }
    const yesterdayIndex = Math.max(0, todayIndex - 1);

    // Past 7 days: indexes preceding today
    const dayNames = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
    const weeklyDays: WeeklyPhenomenonDay[] = [];
    let totRainCasole = 0;
    let totRainCelico = 0;
    let rainyDays = 0;
    let maxTemp = -99;
    let maxTempLoc = 'Casole Bruzio';
    let maxTempDate = '';
    let minTemp = 99;
    let minTempLoc = 'Celico';
    let minTempDate = '';

    const celicoEntries = ALL_CONSOLIDATED_CELICO_RECORDS;
    const celicoLogs = getStationDailyLogs('CELICO_2610');
    const casoleLogs = getStationDailyLogs('ICASAL84');

    const pastStart = Math.max(0, todayIndex - 7);
    for (let i = pastStart; i < todayIndex; i++) {
      const dateRaw = dCasole.time[i]; // "YYYY-MM-DD"
      const dateObj = new Date(dateRaw);
      const dayOfWeek = dayNames[dateObj.getDay()];
      const dateFmt = `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}`;

      // Se disponibile, diamo priorità assoluta ai dati effettivamente registrati dalle stazioni
      const celicoRec = celicoLogs[dateRaw] || celicoEntries.find(e => e.date === dateRaw);
      const casoleRec = casoleLogs[dateRaw];

      const cRain = casoleRec ? casoleRec.precipTotal : (dCasole.precipitation_sum[i] ?? 0);
      const ceRain = celicoRec ? celicoRec.precipTotal : (dCelico.precipitation_sum[i] ?? 0);
      const ceTMinRaw = celicoRec ? celicoRec.tempMin : (dCelico.temperature_2m_min[i] ?? 0);
      const ceTMin = Number(ceTMinRaw.toFixed(1));
      const ceTMax = celicoRec ? celicoRec.tempMax : (dCelico.temperature_2m_max[i] ?? 0);
      const cTMax = casoleRec ? casoleRec.tempMax : (dCasole.temperature_2m_max[i] ?? (ceTMax + 1.6));
      const cWmo = dCasole.weather_code[i] ?? 0;
      const ceWmo = dCelico.weather_code[i] ?? 0;

      // Rispetta il gradiente altitudinale naturale (150m di dislivello: Celico 820m più fredda di ~0.8°C rispetto a Casole 671m)
      const isClearNightW = cWmo <= 2 && ceWmo <= 2 && cRain < 0.5;
      const allowWeeklyInversion = isClearNightW && isCalmInversionObserved();
      const cTMinRaw = casoleRec
        ? casoleRec.tempMin
        : (allowWeeklyInversion ? (ceTMin - 0.4) : (ceTMin + 0.8));
      const cTMin = Number(cTMinRaw.toFixed(1));

      // Gust factor 1.4x - 1.8x
      const ceWindW = Math.max(3, Math.min(18, Math.round((dCelico.wind_speed_10m_max?.[i] ?? 10) * 0.7)));
      const ceGust = celicoRec ? celicoRec.windGustMax : Math.round(ceWindW * 1.55);
      const cWindW = Math.max(2, Math.min(12, Math.round((dCasole.wind_speed_10m_max?.[i] ?? 8) * 0.6)));
      const cGust = casoleRec ? casoleRec.windGustMax : Math.round(cWindW * 1.5);

      totRainCasole += cRain;
      totRainCelico += ceRain;
      if (cRain > 0.2 || ceRain > 0.2) rainyDays++;

      if (cTMax > maxTemp) { maxTemp = cTMax; maxTempLoc = 'Casole Bruzio'; maxTempDate = dateFmt; }
      if (ceTMax > maxTemp) { maxTemp = ceTMax; maxTempLoc = 'Celico'; maxTempDate = dateFmt; }
      if (ceTMin < minTemp) { minTemp = ceTMin; minTempLoc = 'Celico'; minTempDate = dateFmt; }
      if (cTMin < minTemp) { minTemp = cTMin; minTempLoc = 'Casole Bruzio'; minTempDate = dateFmt; }

      const condCasole = getWmoCondition(cWmo);
      const condCelico = getWmoCondition(ceWmo);

      weeklyDays.push({
        date: dateFmt,
        dayOfWeek,
        casole: {
          tempMin: parseFloat(cTMin.toFixed(1)),
          tempMax: parseFloat(cTMax.toFixed(1)),
          rain: parseFloat(cRain.toFixed(1)),
          phenomenon: describePhenomenon(cWmo, cRain, cTMin, cTMax, cGust),
          conditionCode: condCasole.iconType
        },
        celico: {
          tempMin: parseFloat(ceTMin.toFixed(1)),
          tempMax: parseFloat(ceTMax.toFixed(1)),
          rain: parseFloat(ceRain.toFixed(1)),
          phenomenon: describePhenomenon(ceWmo, ceRain, ceTMin, ceTMax, ceGust),
          conditionCode: condCelico.iconType
        }
      });
    }

    // Today Casole & Celico
    const celicoTodayWmo = dCelico.weather_code[todayIndex] ?? 2;
    const rawCelicoTodayRainProb = dCelico.precipitation_probability_max[todayIndex] ?? 20;
    const rawCelicoTodayRainSum = dCelico.precipitation_sum[todayIndex] ?? 0;
    const celicoTodayCoherent = enforceRainCoherence(rawCelicoTodayRainSum, rawCelicoTodayRainProb);
    const celicoTodayRainProb = celicoTodayCoherent.rainProb;
    const celicoTodayRainSum = celicoTodayCoherent.rainMm;
    const celicoTodayProbDisplay = celicoTodayCoherent.rainProbDisplay;
    const rawCelicoWind = dCelico.wind_speed_10m_max[todayIndex] ?? 12;
    const celicoTodayWind = Math.max(3, Math.min(18, Math.round(rawCelicoWind * 0.7)));
    const celicoTodayTMax = dCelico.temperature_2m_max[todayIndex] ?? 17;
    const celicoTodayTMin = dCelico.temperature_2m_min[todayIndex] ?? (pws?.temp ? pws.temp - 4 : 9.5);

    const casoleTodayWmo = dCasole.weather_code[todayIndex] ?? 1;
    const rawCasoleTodayRainProb = dCasole.precipitation_probability_max[todayIndex] ?? 15;
    const rawCasoleTodayRainSum = dCasole.precipitation_sum[todayIndex] ?? 0;
    const casoleTodayCoherent = enforceRainCoherence(rawCasoleTodayRainSum, rawCasoleTodayRainProb);
    const casoleTodayRainProb = casoleTodayCoherent.rainProb;
    const casoleTodayRainSum = casoleTodayCoherent.rainMm;
    const casoleTodayProbDisplay = casoleTodayCoherent.rainProbDisplay;
    const rawCasoleWind = dCasole.wind_speed_10m_max[todayIndex] ?? 9;
    const casoleTodayWind = Math.max(2, Math.min(12, Math.round(rawCasoleWind * 0.6)));
    const casoleTodayTMax = dCasole.temperature_2m_max[todayIndex] ?? (celicoTodayTMax + 1.6);

    const isTodayCalmClear = (casoleTodayWmo <= 2 && casoleTodayWind <= 8 && casoleTodayRainSum < 0.5);
    const isTodayCalmInversion = isTodayCalmClear && isCalmInversionObserved();
    const casoleTodayTMin = isTodayCalmInversion
      ? Number((celicoTodayTMin - 0.4).toFixed(1))
      : Number((celicoTodayTMin + 0.9).toFixed(1));

    // Consuntivo Giornata Precedente: dati effettivi registrati dalle stazioni
    const casoleYesterday = getActualStationYesterday('casole', pws);
    const celicoYesterday = getActualStationYesterday('celico', pws);

    const condCasoleToday = getWmoCondition(casoleTodayWmo);
    const condCelicoToday = getWmoCondition(celicoTodayWmo);

    const { threeDayForecast, tomorrowBulletin: generatedTomorrow } = generateForecastDaysAndTomorrow(
      dCasole,
      dCelico,
      todayIndex,
      now
    );

    // Se disponibile e valido, utilizziamo la previsione oraria ad alta risoluzione Open-Meteo per domani
    const tomorrowBulletin: TomorrowBulletinDetails = (tomorrowResult && !tomorrowResult.isUnavailable)
      ? {
          targetDateFormatted: tomorrowResult.targetDateFormatted,
          targetDayName: tomorrowResult.targetDayName,
          synopticNarrative: tomorrowResult.summarySentence,
          tempMin: tomorrowResult.tempMin,
          tempMax: tomorrowResult.tempMax,
          rainSumMm: tomorrowResult.rainSumMm,
          rainProbMax: tomorrowResult.rainProbMax,
          windSpeedMax: tomorrowResult.windSpeedMax,
          windGustMax: tomorrowResult.windGustMax,
          windDirCompass: tomorrowResult.windDirCompass,
          windDirName: tomorrowResult.windDirName,
          conditionText: tomorrowResult.conditionText,
          iconType: tomorrowResult.iconType,
          summarySentence: tomorrowResult.summarySentence,
          hourlyBreakdown: tomorrowResult.hourlyBreakdown,
          celico: {
            ...generatedTomorrow.celico,
            tempMin: tomorrowResult.celico.tempMin,
            tempMax: tomorrowResult.celico.tempMax,
            windSpeed: tomorrowResult.celico.windSpeed,
            windGust: tomorrowResult.celico.windGust,
            windSummary: tomorrowResult.celico.windSummary,
            rainProb: tomorrowResult.celico.rainProb,
            expectedRainMm: tomorrowResult.celico.rainMm,
            skyCondition: tomorrowResult.celico.skyCondition,
            frostRiskText: tomorrowResult.celico.frostRiskText || generatedTomorrow.celico.frostRiskText,
            snowLineText: tomorrowResult.celico.snowLineText || generatedTomorrow.celico.snowLineText,
            microclimateNote: tomorrowResult.celico.microclimateNote || generatedTomorrow.celico.microclimateNote,
            morning: tomorrowResult.celico.morning || (generatedTomorrow.celico as any)?.morning,
            afternoon: tomorrowResult.celico.afternoon || (generatedTomorrow.celico as any)?.afternoon,
            eveningNight: tomorrowResult.celico.eveningNight || (generatedTomorrow.celico as any)?.eveningNight
          },
          casole: {
            ...generatedTomorrow.casole,
            tempMin: tomorrowResult.casole.tempMin,
            tempMax: tomorrowResult.casole.tempMax,
            windSpeed: tomorrowResult.casole.windSpeed,
            windGust: tomorrowResult.casole.windGust,
            windSummary: tomorrowResult.casole.windSummary,
            rainProb: tomorrowResult.casole.rainProb,
            expectedRainMm: tomorrowResult.casole.rainMm,
            skyCondition: tomorrowResult.casole.skyCondition,
            frostRiskText: tomorrowResult.casole.frostRiskText || generatedTomorrow.casole.frostRiskText,
            snowLineText: tomorrowResult.casole.snowLineText || generatedTomorrow.casole.snowLineText,
            microclimateNote: tomorrowResult.casole.microclimateNote || generatedTomorrow.casole.microclimateNote,
            morning: tomorrowResult.casole.morning || (generatedTomorrow.casole as any)?.morning,
            afternoon: tomorrowResult.casole.afternoon || (generatedTomorrow.casole as any)?.afternoon,
            eveningNight: tomorrowResult.casole.eveningNight || (generatedTomorrow.casole as any)?.eveningNight
          },
          orographicComparison: tomorrowResult.orographicComparison,
          lastUpdated: tomorrowResult.lastUpdated,
          isFromCache: tomorrowResult.isFromCache,
          headline: tomorrowResult.summarySentence,
          modelUsed: tomorrowResult.modelUsed || celicoRes.modelUsed,
          modelLabel: tomorrowResult.modelLabel || celicoRes.modelLabel,
          modelResolution: tomorrowResult.modelResolution || celicoRes.modelResolution,
          modelSourceLabel: tomorrowResult.modelSourceLabel || `Open-Meteo High-Res (${celicoRes.modelLabel}) · Casole/Celico`
        }
      : {
          ...generatedTomorrow,
          modelUsed: celicoRes.modelUsed,
          modelLabel: celicoRes.modelLabel,
          modelResolution: celicoRes.modelResolution,
          modelSourceLabel: `Open-Meteo High-Res (${celicoRes.modelLabel}) · Casole/Celico`
        };

    // Sincronizzazione rigorosa: treDayForecast[1] e tomorrowBulletin condividono esattamente le stesse variabili min/max
    if (threeDayForecast.length > 1) {
      if (tomorrowResult && !tomorrowResult.isUnavailable) {
        threeDayForecast[1].tMin = tomorrowResult.tempMin;
        threeDayForecast[1].tMax = tomorrowResult.tempMax;
        threeDayForecast[1].conditionText = tomorrowResult.conditionText;
        threeDayForecast[1].iconType = tomorrowResult.iconType;
        threeDayForecast[1].synopticTrend = tomorrowResult.summarySentence;
        threeDayForecast[1].celico.tempMin = tomorrowResult.celico.tempMin;
        threeDayForecast[1].celico.tempMax = tomorrowResult.celico.tempMax;
        threeDayForecast[1].casole.tempMin = tomorrowResult.casole.tempMin;
        threeDayForecast[1].casole.tempMax = tomorrowResult.casole.tempMax;
      } else {
        tomorrowBulletin.tempMin = threeDayForecast[1].tMin;
        tomorrowBulletin.tempMax = threeDayForecast[1].tMax;
        tomorrowBulletin.conditionText = threeDayForecast[1].conditionText;
        tomorrowBulletin.iconType = threeDayForecast[1].iconType;
        tomorrowBulletin.summarySentence = threeDayForecast[1].synopticTrend;
        tomorrowBulletin.synopticNarrative = threeDayForecast[1].synopticTrend;
      }
    }

    const bulletin: WeatherBulletinData = {
      issueDate: dateStr,
      issueDateIso: dCasole.time[todayIndex] || currentRomeDate,
      formattedTime: timeStr,
      edition: currentHour < 12 ? 'Edizione Ufficiale del Mattino' : 'Edizione Aggiornata delle ' + timeStr,
      synopticSummary:
        `Configurazione barica sulla Calabria centro-settentrionale con flussi zonali e graduale interazione con l'orografia della Sila. Per oggi sono previste condizioni ${Math.max(celicoTodayRainSum, casoleTodayRainSum) >= 1.0 ? `con precipitazioni fino a ${Math.max(celicoTodayRainSum, casoleTodayRainSum).toFixed(1)} mm` : 'in prevalenza stabili con nubi sparse e ventilazione a regime di brezza'}. Probabilità massima di precipitazione stimata al ${casoleTodayProbDisplay} a Casole Bruzio (${casoleTodayRainSum.toFixed(1)} mm) e ${celicoTodayProbDisplay} a Celico (${celicoTodayRainSum.toFixed(1)} mm).`,
      casole: {
        name: 'Casole Bruzio (Casali del Manco)',
        elevation: 671,
        today: {
          summary: casoleTodayRainSum >= 0.5
            ? `Tempo ${condCasoleToday.text.toLowerCase()} con precipitazioni attese fino a ${casoleTodayRainSum.toFixed(1)} mm (probabilità massima ${casoleTodayProbDisplay}).`
            : `Tempo ${condCasoleToday.text.toLowerCase()} con possibili brevi addensamenti orografici nelle ore centrali. Probabilità di pioggia stimata al ${casoleTodayProbDisplay}.`,
          condition: condCasoleToday.text,
          tempMin: parseFloat(casoleTodayTMin.toFixed(1)),
          tempMax: parseFloat(casoleTodayTMax.toFixed(1)),
          humidityAvg: 65,
          windDescription: `Ventilazione da debole a moderata (${casoleTodayWind.toFixed(0)} km/h) dai quadranti occidentali/meridionali`,
          rainProbability: casoleTodayRainProb,
          expectedRainMm: parseFloat(casoleTodayRainSum.toFixed(1)),
          snowLevelMeters: null,
          uvIndex: dCasole.uv_index_max[todayIndex] ?? 4,
          bioclimaticComfort: casoleTodayTMax > 22 ? 'Clima mite e piacevole' : 'Fresco al mattino, gradevole nelle ore centrali'
        },
        yesterday: casoleYesterday
      },
      celico: {
        name: 'Celico Presila',
        elevation: 750,
        today: {
          summary: celicoTodayRainSum >= 0.5
            ? `Nuvolosità compatta a ridosso dei contrafforti montani con precipitazioni attese fino a ${celicoTodayRainSum.toFixed(1)} mm (probabilità massima ${celicoTodayProbDisplay}).`
            : `Nuvolosità variabile più marcata a ridosso dei contrafforti montani. Probabilità di pioggia stimata al ${celicoTodayProbDisplay}.`,
          condition: condCelicoToday.text,
          tempMin: parseFloat(celicoTodayTMin.toFixed(1)),
          tempMax: parseFloat(celicoTodayTMax.toFixed(1)),
          humidityAvg: 72,
          windDescription: `Vento moderato (${celicoTodayWind.toFixed(0)} km/h) con rinforzi pomeridiani per canalizzazione dal Cannavino`,
          rainProbability: celicoTodayRainProb,
          expectedRainMm: parseFloat(celicoTodayRainSum.toFixed(1)),
          snowLevelMeters: null,
          uvIndex: dCelico.uv_index_max[todayIndex] ?? 4,
          bioclimaticComfort: 'Fresco e umido, consigliato abbigliamento a strati'
        },
        yesterday: celicoYesterday
      },
      microclimaticComparison:
        `Differenziale altimetrico e barico: Celico si trova a 820m s.l.m. (~150m più elevata rispetto a Casole Bruzio a 671m). Questo determina per la giornata odierna una temperatura prevista naturalmente inferiore di circa ${(casoleTodayTMax - celicoTodayTMax).toFixed(1)}°C e una probabilità massima di pioggia pari a ${celicoTodayProbDisplay} (${celicoTodayRainSum.toFixed(1)} mm) a Celico vs ${casoleTodayProbDisplay} (${casoleTodayRainSum.toFixed(1)} mm) a Casole per effetto stau della dorsale silana.`,
      tomorrowBulletin,
      threeDayForecast,
      weeklySummary: {
        startDate: weeklyDays[0].date,
        endDate: weeklyDays[weeklyDays.length - 1].date,
        totalRainCasole: parseFloat(totRainCasole.toFixed(1)),
        totalRainCelico: parseFloat(totRainCelico.toFixed(1)),
        rainyDaysCount: rainyDays,
        dryDaysCount: 7 - rainyDays,
        weeklyMaxTemp: { value: parseFloat(maxTemp.toFixed(1)), location: maxTempLoc, date: maxTempDate },
        weeklyMinTemp: { value: parseFloat(minTemp.toFixed(1)), location: minTempLoc, date: minTempDate },
        highlightEvents: [
          `Accumulo settimanale totale: ${totRainCasole.toFixed(1)} mm a Casole Bruzio vs ${totRainCelico.toFixed(1)} mm a Celico (${(totRainCelico - totRainCasole).toFixed(1)} mm in più a Celico per orografia).`,
          `Rilevati ${rainyDays} giorni con precipitazioni e ${7 - rainyDays} giorni totalmente asciutti.`,
          `Punto termico più caldo della settimana: ${maxTemp.toFixed(1)}°C a ${maxTempLoc} (${maxTempDate}).`,
          `Punto termico più freddo della settimana: ${minTemp.toFixed(1)}°C a ${minTempLoc} (${minTempDate}).`
        ],
        days: weeklyDays,
        agroClimaticAssessment:
          'Stato agrometeorologico favorevole: le precipitazioni degli ultimi 7 giorni hanno mantenuto un bilancio idrico equilibrato per le colture tipiche (castagneti di Celico e uliveti di Casali del Manco) senza evidenziare stress idrico né saturazione estrema del terreno.'
      }
    };

    // Cache to localStorage
    try {
      localStorage.setItem(STORAGE_KEY_BULLETIN, JSON.stringify(bulletin));
    } catch {
      // ignore
    }

    return bulletin;
  } catch (err) {
    console.warn('Errore nel recupero dati live per il bollettino, utilizzo fallback locale calibrato:', err);

    // In caso di errore, controlla se il bollettino in cache è rigorosamente della data odierna
    try {
      const todayIso = getRomeDateISO();
      const cached = localStorage.getItem(STORAGE_KEY_BULLETIN);
      if (cached) {
        const parsed = JSON.parse(cached) as WeatherBulletinData;
        if (parsed.issueDateIso && parsed.issueDateIso === todayIso) {
          return parsed;
        } else {
          // Se la data salvata è precedente a oggi, cancella immediatamente dal client!
          console.warn(`[WeatherBulletin] Cache bollettino obsoleta (${parsed.issueDateIso || 'senza data'} < ${todayIso}). Rimozione immediata da localStorage.`);
          localStorage.removeItem(STORAGE_KEY_BULLETIN);
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY_BULLETIN);
    }

    return buildFallbackBulletin(pws);
  }
}

/**
 * Format bulletin text for copy to clipboard / sharing (e.g. WhatsApp, Telegram, Email)
 */
export function formatBulletinForSharing(b: WeatherBulletinData): string {
  return `📜 BOLLETTINO METEO DEL MATTINO
📍 Casole Bruzio (671m) & Celico (820m) • Presila Cosentina
📅 Data: ${b.issueDate} • Ore: ${b.formattedTime} (${b.edition})

━━━━━━━━━━━━━━━━━━━━━
🌦️ FENOMENI ATTESI OGGI:
• CASOLE BRUZIO: ${b.casole.today.condition}
  🌡️ T. Min: ${b.casole.today.tempMin}°C | T. Max: ${b.casole.today.tempMax}°C
  🌧️ Prob. Pioggia (anche minima): ${b.casole.today.rainProbability}% (${b.casole.today.expectedRainMm} mm stimati)
  💨 Vento: ${b.casole.today.windDescription}

• CELICO: ${b.celico.today.condition}
  🌡️ T. Min: ${b.celico.today.tempMin}°C | T. Max: ${b.celico.today.tempMax}°C
  🌧️ Prob. Pioggia (anche minima): ${b.celico.today.rainProbability}% (${b.celico.today.expectedRainMm} mm stimati)
  💨 Vento: ${b.celico.today.windDescription}

━━━━━━━━━━━━━━━━━━━━━
⏪ IERI - CONSUNTIVO DELLA GIORNATA PRECEDENTE:
• Casole Bruzio: ${b.casole.yesterday.isMissing ? 'Dato non registrato dalla stazione' : `Min ${b.casole.yesterday.tempMin}°C / Max ${b.casole.yesterday.tempMax}°C • Pioggia: ${b.casole.yesterday.rainTotal} mm • Raffica max: ${b.casole.yesterday.maxWindGust} km/h [${b.casole.yesterday.source || 'Stazione ICASAL84'}]`}
• Celico: ${b.celico.yesterday.isMissing ? 'Dato non registrato dalla stazione' : `Min ${b.celico.yesterday.tempMin}°C / Max ${b.celico.yesterday.tempMax}°C • Pioggia: ${b.celico.yesterday.rainTotal} mm • Raffica max: ${b.celico.yesterday.maxWindGust} km/h [${b.celico.yesterday.source || 'Stazione LineaMeteo #2610'}]`}

━━━━━━━━━━━━━━━━━━━━━
📊 BOLLETTINO FENOMENI ULTIMA SETTIMANA (${b.weeklySummary.startDate} - ${b.weeklySummary.endDate}):
• Pioggia totale Casole Bruzio: ${b.weeklySummary.totalRainCasole} mm
• Pioggia totale Celico: ${b.weeklySummary.totalRainCelico} mm
• Giorni con pioggia: ${b.weeklySummary.rainyDaysCount} su 7
• Estremi: Max ${b.weeklySummary.weeklyMaxTemp.value}°C (${b.weeklySummary.weeklyMaxTemp.location}) | Min ${b.weeklySummary.weeklyMinTemp.value}°C (${b.weeklySummary.weeklyMinTemp.location})

⛰️ Raffronto: ${b.microclimaticComparison}
🌱 Agroclima: ${b.weeklySummary.agroClimaticAssessment}
`;
}
