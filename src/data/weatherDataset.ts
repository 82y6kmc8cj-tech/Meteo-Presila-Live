import { WeatherRecord, MultiYearMonthlyComparison, YearlySummary, MonthlySummary } from '../types';
import { RAW_STATION_DAILY_RECORDS } from './rawStationMonths';
import { HISTORICAL_MONTHLY_SUMMARIES, HISTORICAL_YEARLY_SUMMARIES } from './stationYearsSummary';
import { getLineameteoDailyRecordsForMonth } from './lineameteoDailyRecords';

const MONTH_NAMES = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const MONTH_SHORT_NAMES = [
  'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
  'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'
];

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

let cachedRecords: WeatherRecord[] | null = null;

/**
 * Genera tutti i record giornalieri basandosi rigorosamente sulle sole 50 mensilità
 * effettivamente rilevate dalle stazioni nel periodo 2021-2026.
 * REGOLA RIGOROSA:
 * È vietato calcolare o imporre la formula Tmedia = (Tmax + Tmin) / 2.
 * Gerarchia Tmedia:
 * 1. Tmedia ufficiale fornita da LineaMeteo (#2610 o #3124);
 * 2. Media delle osservazioni intragiornaliere reali;
 * 3. In assenza di entrambi i dati, Tmedia è NON DISPONIBILE (null).
 */
export function getAllWeatherRecords(): WeatherRecord[] {
  if (cachedRecords) return cachedRecords;

  const rawMap = new Map<string, typeof RAW_STATION_DAILY_RECORDS[0]>();
  RAW_STATION_DAILY_RECORDS.forEach(r => {
    const key = `${r.y}-${String(r.m).padStart(2, '0')}-${String(r.d).padStart(2, '0')}`;
    rawMap.set(key, r);
  });

  const records: WeatherRecord[] = [];

  // Itera unicamente sui mesi per i quali esiste una rilevazione effettiva della stazione
  for (const mSummary of HISTORICAL_MONTHLY_SUMMARIES) {
    const { year, month } = mSummary;

    // Se per Settembre sono presenti i dati giornalieri ufficiali di LineaMeteo #2610
    const lineameteoDaily = getLineameteoDailyRecordsForMonth(year, month);
    if (lineameteoDaily && lineameteoDaily.length > 0) {
      for (const entry of lineameteoDaily) {
        records.push({
          date: entry.date,
          day: entry.day,
          month: entry.month,
          year: entry.year,
          monthName: MONTH_NAMES[month - 1],
          tMedia: entry.tempAvg,
          tMediaMethod: entry.tempAvgMethod === 'lineameteo_official' ? 'lineameteo_official' : entry.tempAvgMethod === 'intraday_hourly_mean' ? 'intraday_observations' : 'not_available',
          tMediaObservationsCount: entry.tempAvgSamples,
          tMediaMethodDescription: entry.tempAvgNote,
          tMin: entry.tempMin,
          tMax: entry.tempMax,
          thermalRange: Number((entry.tempMax - entry.tempMin).toFixed(1)),
          pressure: entry.pressureAvg,
          wind: entry.windSpeedAvg,
          windGust: entry.windGustMax,
          rain: entry.precipTotal,
          isCorrected: false,
          correctionNote: 'Rilevazione diretta Archivio Lineameteo #2610 (https://www.lineameteo.it/stazioni.php?id=2610)',
          source: 'Archivio Lineameteo #2610'
        });
      }
      continue;
    }

    const monthDays = getDaysInMonth(year, month);
    for (let day = 1; day <= monthDays; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (rawMap.has(dateStr)) {
        const raw = rawMap.get(dateStr)!;
        const tMin = Number(raw.tMin.toFixed(1));
        const tMax = Number(raw.tMax.toFixed(1));

        // Priorità per la Tmedia giornaliera:
        // 1. Tmedia ufficiale fornita dal datalogger della stazione LineaMeteo (raw.tMed)
        // 2. Media di osservazioni intragiornaliere reali
        // 3. In assenza, null (NON DISPONIBILE)
        // VIETATO categoricamente (tMin + tMax) / 2
        const hasValidTMed = typeof raw.tMed === 'number' && !isNaN(raw.tMed);
        const tMed: number | null = hasValidTMed ? Number(raw.tMed.toFixed(1)) : null;
        const tMediaMethod = hasValidTMed ? ('lineameteo_official' as const) : ('not_available' as const);
        const tMediaMethodDescription = hasValidTMed ? 'Datalogger stazione / Rete Linea Meteo (osservazione consolidata 24h)' : undefined;

        records.push({
          date: dateStr,
          day,
          month,
          year,
          monthName: MONTH_NAMES[month - 1],
          tMedia: tMed,
          tMediaMethod,
          tMediaObservationsCount: hasValidTMed ? 24 : undefined,
          tMediaMethodDescription,
          tMin,
          tMax,
          thermalRange: Number((tMax - tMin).toFixed(1)),
          pressure: raw.p,
          wind: raw.w,
          windGust: raw.wg,
          rain: raw.r,
          isCorrected: !!raw.corr,
          correctionNote: raw.note,
          rawRecord: raw.corr ? {
            tMedia: raw.rawTMed,
            tMin: raw.rawTMin
          } : undefined,
          source: 'Stazione Linea Meteo'
        });
      }
    }
  }

  cachedRecords = records;
  return records;
}

/**
 * Calcola i riassunti mensili dinamici con media aritmetica rigorosa
 * basata unicamente sui giorni con Tmedia valida osservata (esclude null/non disponibili)
 */
export function getCalculatedMonthlySummaries(records: WeatherRecord[]): MonthlySummary[] {
  const monthsMap = new Map<string, WeatherRecord[]>();
  records.forEach(r => {
    const key = `${r.year}-${String(r.month).padStart(2, '0')}`;
    if (!monthsMap.has(key)) monthsMap.set(key, []);
    monthsMap.get(key)!.push(r);
  });

  const summaries: MonthlySummary[] = [];
  monthsMap.forEach((mRecs, key) => {
    const [yStr, mStr] = key.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const count = mRecs.length;

    // Calcolo Tmedia solo sui giorni che hanno un valore valido disponibile
    const validTempRecs = mRecs.filter(r => r.tMedia !== null && r.tMedia !== undefined && !isNaN(r.tMedia));
    const sumTemp = validTempRecs.reduce((acc, r) => acc + r.tMedia!, 0);
    const avgTemp = validTempRecs.length > 0 ? Number((sumTemp / validTempRecs.length).toFixed(1)) : 0;

    const sumMin = mRecs.reduce((acc, r) => acc + r.tMin, 0);
    const sumMax = mRecs.reduce((acc, r) => acc + r.tMax, 0);
    const totalRain = mRecs.reduce((acc, r) => acc + r.rain, 0);

    const minTemp = Math.min(...mRecs.map(r => r.tMin));
    const maxTemp = Math.max(...mRecs.map(r => r.tMax));
    const maxDailyRain = Math.max(...mRecs.map(r => r.rain));
    const rainyDays = mRecs.filter(r => r.rain >= 1.0).length;

    summaries.push({
      year,
      month,
      monthKey: key,
      monthName: MONTH_NAMES[month - 1],
      shortMonthName: MONTH_SHORT_NAMES[month - 1],
      avgTemp,
      avgMinTemp: Number((sumMin / count).toFixed(1)),
      avgMaxTemp: Number((sumMax / count).toFixed(1)),
      absMinTemp: minTemp,
      absMaxTemp: maxTemp,
      totalRain: Number(totalRain.toFixed(1)),
      rainyDays,
      maxDailyRain: Number(maxDailyRain.toFixed(1)),
      daysRecorded: count
    });
  });

  return summaries.sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month);
}

/**
 * Calcola i riassunti annuali dinamici con media aritmetica rigorosa
 * basata unicamente sui giorni con Tmedia valida osservata
 */
export function getCalculatedYearlySummaries(records: WeatherRecord[]): YearlySummary[] {
  const years = [2021, 2022, 2023, 2024, 2025, 2026];

  return years.map(year => {
    const yrRecords = records.filter(r => r.year === year);
    const count = yrRecords.length;
    if (count === 0) {
      return HISTORICAL_YEARLY_SUMMARIES.find(y => y.year === year)!;
    }

    const validTempRecs = yrRecords.filter(r => r.tMedia !== null && r.tMedia !== undefined && !isNaN(r.tMedia));
    const sumTMed = validTempRecs.reduce((acc, r) => acc + r.tMedia!, 0);
    const avgTemp = validTempRecs.length > 0 ? Number((sumTMed / validTempRecs.length).toFixed(1)) : 0;

    let minRecord = yrRecords[0];
    let maxRecord = yrRecords[0];
    let totalRain = 0;
    let rainyDays = 0;
    let heavyRainDays = 0;
    let frostDays = 0;
    let tropicalNights = 0;
    let hotDays = 0;
    let veryHotDays = 0;
    let sumPressure = 0;
    let sumWind = 0;
    let maxWindGust = 0;

    yrRecords.forEach(r => {
      if (r.tMin < minRecord.tMin) minRecord = r;
      if (r.tMax > maxRecord.tMax) maxRecord = r;
      totalRain += r.rain;
      if (r.rain >= 1.0) rainyDays++;
      if (r.rain >= 20.0) heavyRainDays++;
      if (r.tMin < 0.0) frostDays++;
      if (r.tMin >= 20.0) tropicalNights++;
      if (r.tMax >= 30.0) hotDays++;
      if (r.tMax >= 35.0) veryHotDays++;
      sumPressure += r.pressure;
      sumWind += r.wind;
      if (r.windGust > maxWindGust) maxWindGust = r.windGust;
    });

    return {
      year,
      avgTemp,
      minTemp: minRecord.tMin,
      minTempDate: minRecord.date,
      maxTemp: maxRecord.tMax,
      maxTempDate: maxRecord.date,
      totalRain: Number(totalRain.toFixed(1)),
      rainyDays,
      heavyRainDays,
      frostDays,
      tropicalNights,
      hotDays,
      veryHotDays,
      avgPressure: Number((sumPressure / count).toFixed(1)),
      avgWind: Number((sumWind / count).toFixed(1)),
      maxWindGust: Number(maxWindGust.toFixed(1)),
      recordCount: count
    };
  });
}

export function getMultiYearMonthlyComparison(): MultiYearMonthlyComparison[] {
  const shortNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

  return shortNames.map((shortName, idx) => {
    const month = idx + 1;
    const item: MultiYearMonthlyComparison = {
      month,
      monthName: MONTH_NAMES[idx],
      shortName
    };

    [2021, 2022, 2023, 2024, 2025, 2026].forEach(y => {
      const summary = HISTORICAL_MONTHLY_SUMMARIES.find(s => s.year === y && s.month === month);
      if (summary) {
        item[String(y)] = summary.avgTemp;
        item[`${y}_Rain`] = summary.totalRain;
        item[`${y}_Max`] = summary.absMaxTemp;
        item[`${y}_Min`] = summary.absMinTemp;
      }
    });

    return item;
  });
}

export { HISTORICAL_MONTHLY_SUMMARIES, HISTORICAL_YEARLY_SUMMARIES };
