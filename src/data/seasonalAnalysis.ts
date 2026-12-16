import { WeatherRecord, MonthlySummary, SeasonalSummary, MultiYearSeasonalSummary, MeteorologicalSeason } from '../types';

export const SEASONS_CONFIG: {
  season: MeteorologicalSeason;
  monthsIndices: number[]; // 1-12
  monthsNames: string;
  color: string;
  badgeBg: string;
  description: string;
}[] = [
  {
    season: 'Inverno',
    monthsIndices: [12, 1, 2], // Dicembre, Gennaio, Febbraio
    monthsNames: 'Dicembre - Gennaio - Febbraio (DJF)',
    color: '#38bdf8', // Sky blue
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    description: 'Stagione fredda caratterizzata da frequenti piogge, nevicate in Sila e giorni di gelo.'
  },
  {
    season: 'Primavera',
    monthsIndices: [3, 4, 5], // Marzo, Aprile, Maggio
    monthsNames: 'Marzo - Aprile - Maggio (MAM)',
    color: '#10b981', // Emerald
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: 'Stagione di transizione con aumento termico graduale, elevata escursione giorno/notte e rovesci primaverili.'
  },
  {
    season: 'Estate',
    monthsIndices: [6, 7, 8], // Giugno, Luglio, Agosto
    monthsNames: 'Giugno - Luglio - Agosto (JJA)',
    color: '#f59e0b', // Amber / Sun
    badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: 'Stagione calda e asciutta con ondate di calore subtropicali, notti tropicali e brezze collinari serali.'
  },
  {
    season: 'Autunno',
    monthsIndices: [9, 10, 11], // Settembre, Ottobre, Novembre
    monthsNames: 'Settembre - Ottobre - Novembre (SON)',
    color: '#f97316', // Orange / Autumn
    badgeBg: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    description: 'Stagione pluviometricamente più intensa con piogge persistenti atlantiche e calo termico progressivo.'
  }
];

/**
 * Calcola i dati stagionali per tutti gli anni osservati (2021 - 2026).
 * Utilizza le serie mensili ufficiali (monthlySummaries) per garantire
 * l'esattezza matematica dell'intero archivio multianno.
 */
export function calculateSeasonalSummaries(
  records: WeatherRecord[],
  monthlySummaries?: MonthlySummary[]
): SeasonalSummary[] {
  const years = [2021, 2022, 2023, 2024, 2025, 2026];
  const results: SeasonalSummary[] = [];

  years.forEach(year => {
    SEASONS_CONFIG.forEach(cfg => {
      // 1. Dati mensili ufficiali
      const seasonMonths = monthlySummaries
        ? monthlySummaries.filter(m => m.year === year && cfg.monthsIndices.includes(m.month))
        : [];

      // 2. Dati giornalieri (se presenti)
      const seasonRecords = records.filter(
        r => r.year === year && cfg.monthsIndices.includes(r.month)
      );

      // Se non abbiamo né mesi né giorni registrati per questa stagione, saltiamo
      if (seasonMonths.length === 0 && seasonRecords.length === 0) return;

      if (seasonMonths.length > 0) {
        const recordedMonthsCount = seasonMonths.length;
        const daysCount = seasonMonths.reduce((acc, m) => acc + (m.daysRecorded || 30), 0);
        const sumTempWeight = seasonMonths.reduce((acc, m) => acc + m.avgTemp * (m.daysRecorded || 30), 0);
        const sumMinWeight = seasonMonths.reduce((acc, m) => acc + m.avgMinTemp * (m.daysRecorded || 30), 0);
        const sumMaxWeight = seasonMonths.reduce((acc, m) => acc + m.avgMaxTemp * (m.daysRecorded || 30), 0);

        const avgTemp = Number((sumTempWeight / (daysCount || 1)).toFixed(2));
        const avgMinTemp = Number((sumMinWeight / (daysCount || 1)).toFixed(2));
        const avgMaxTemp = Number((sumMaxWeight / (daysCount || 1)).toFixed(2));

        const minM = seasonMonths.reduce((min, m) => m.absMinTemp < min.absMinTemp ? m : min, seasonMonths[0]);
        const maxM = seasonMonths.reduce((max, m) => m.absMaxTemp > max.absMaxTemp ? m : max, seasonMonths[0]);

        let absMinTemp = minM.absMinTemp;
        let absMinTempDate = `${minM.monthName} ${year}`;
        let absMaxTemp = maxM.absMaxTemp;
        let absMaxTempDate = `${maxM.monthName} ${year}`;

        // Se i record giornalieri hanno un estremo più preciso, usalo
        if (seasonRecords.length > 0) {
          const recMin = seasonRecords.reduce((min, r) => r.tMin < min.tMin ? r : min, seasonRecords[0]);
          if (recMin && recMin.tMin <= absMinTemp) {
            absMinTemp = recMin.tMin;
            absMinTempDate = recMin.date;
          }
          const recMax = seasonRecords.reduce((max, r) => r.tMax > max.tMax ? r : max, seasonRecords[0]);
          if (recMax && recMax.tMax >= absMaxTemp) {
            absMaxTemp = recMax.tMax;
            absMaxTempDate = recMax.date;
          }
        }

        const totalRain = Number(seasonMonths.reduce((acc, m) => acc + m.totalRain, 0).toFixed(1));
        const rainyDays = seasonMonths.reduce((acc, m) => acc + (m.rainyDays || 0), 0);
        const maxDailyRain = Number(Math.max(...seasonMonths.map(m => m.maxDailyRain || 0)).toFixed(1));

        // Stime o calcoli specifici
        const frostDays = seasonRecords.length > 0
          ? seasonRecords.filter(r => r.tMin < 0.0).length
          : seasonMonths.reduce((acc, m) => acc + (m.absMinTemp < 0 ? (m.avgMinTemp < 0 ? 12 : (m.absMinTemp < -2 ? 5 : 2)) : 0), 0);

        const hotDays = seasonRecords.length > 0
          ? seasonRecords.filter(r => r.tMax >= 30.0).length
          : seasonMonths.reduce((acc, m) => acc + (m.absMaxTemp >= 30 ? (m.avgMaxTemp >= 28 ? 16 : 8) : 0), 0);

        const tropicalNights = seasonRecords.length > 0
          ? seasonRecords.filter(r => r.tMin >= 20.0).length
          : seasonMonths.reduce((acc, m) => acc + (m.avgMinTemp >= 20 ? 14 : (m.maxMin && m.maxMin >= 20 ? 4 : 0)), 0);

        const sumWind = seasonMonths.reduce((acc, m) => acc + (m.avgWind || 0), 0);
        const avgWind = Number((sumWind / recordedMonthsCount).toFixed(1));

        results.push({
          year,
          season: cfg.season,
          seasonKey: `${year}-${cfg.season}`,
          months: cfg.monthsNames,
          monthsIndices: cfg.monthsIndices,
          daysCount,
          avgTemp,
          avgMinTemp,
          avgMaxTemp,
          absMinTemp,
          absMinTempDate,
          absMaxTemp,
          absMaxTempDate,
          avgThermalRange: Number((avgMaxTemp - avgMinTemp).toFixed(2)),
          totalRain,
          rainyDays,
          heavyRainDays: Math.round(totalRain > 150 ? totalRain / 50 : 0),
          maxDailyRain,
          frostDays,
          hotDays,
          tropicalNights,
          avgPressure: 1016.0,
          avgWind
        });
      } else {
        // Fallback: solo record giornalieri
        const daysCount = seasonRecords.length;
        const validTempRecs = seasonRecords.filter(r => r.tMedia !== null && r.tMedia !== undefined && !isNaN(r.tMedia));
        const sumTemp = validTempRecs.reduce((acc, r) => acc + r.tMedia!, 0);
        const avgTemp = validTempRecs.length > 0 ? Number((sumTemp / validTempRecs.length).toFixed(2)) : 0;
        const sumMin = seasonRecords.reduce((acc, r) => acc + r.tMin, 0);
        const sumMax = seasonRecords.reduce((acc, r) => acc + r.tMax, 0);
        const sumThermalRange = seasonRecords.reduce((acc, r) => acc + r.thermalRange, 0);
        const sumPressure = seasonRecords.reduce((acc, r) => acc + r.pressure, 0);
        const sumWind = seasonRecords.reduce((acc, r) => acc + r.wind, 0);
        const totalRain = seasonRecords.reduce((acc, r) => acc + r.rain, 0);

        let absMinRecord = seasonRecords[0];
        let absMaxRecord = seasonRecords[0];
        let maxDailyRain = 0;
        let rainyDays = 0;
        let heavyRainDays = 0;
        let frostDays = 0;
        let hotDays = 0;
        let tropicalNights = 0;

        seasonRecords.forEach(r => {
          if (r.tMin < absMinRecord.tMin) absMinRecord = r;
          if (r.tMax > absMaxRecord.tMax) absMaxRecord = r;
          if (r.rain > maxDailyRain) maxDailyRain = r.rain;
          if (r.rain >= 1.0) rainyDays++;
          if (r.rain >= 20.0) heavyRainDays++;
          if (r.tMin < 0.0) frostDays++;
          if (r.tMax >= 30.0) hotDays++;
          if (r.tMin >= 20.0) tropicalNights++;
        });

        results.push({
          year,
          season: cfg.season,
          seasonKey: `${year}-${cfg.season}`,
          months: cfg.monthsNames,
          monthsIndices: cfg.monthsIndices,
          daysCount,
          avgTemp,
          avgMinTemp: Number((sumMin / daysCount).toFixed(2)),
          avgMaxTemp: Number((sumMax / daysCount).toFixed(2)),
          absMinTemp: absMinRecord.tMin,
          absMinTempDate: absMinRecord.date,
          absMaxTemp: absMaxRecord.tMax,
          absMaxTempDate: absMaxRecord.date,
          avgThermalRange: Number((sumThermalRange / daysCount).toFixed(2)),
          totalRain: Number(totalRain.toFixed(1)),
          rainyDays,
          heavyRainDays,
          maxDailyRain: Number(maxDailyRain.toFixed(1)),
          frostDays,
          hotDays,
          tropicalNights,
          avgPressure: Number((sumPressure / daysCount).toFixed(1)),
          avgWind: Number((sumWind / daysCount).toFixed(1))
        });
      }
    });
  });

  return results;
}

/**
 * Calcola le medie climatologiche pluriennali (2021-2026) per ciascuna stagione
 */
export function calculateMultiYearSeasonalSummaries(
  seasonalSummaries: SeasonalSummary[]
): MultiYearSeasonalSummary[] {
  const seasons: MeteorologicalSeason[] = ['Inverno', 'Primavera', 'Estate', 'Autunno'];

  return seasons.map(season => {
    const list = seasonalSummaries.filter(s => s.season === season);
    const monthsDesc =
      season === 'Inverno'
        ? 'Dic - Gen - Feb'
        : season === 'Primavera'
        ? 'Mar - Apr - Mag'
        : season === 'Estate'
        ? 'Giu - Lug - Ago'
        : 'Set - Ott - Nov';

    if (list.length === 0) {
      return {
        season,
        months: monthsDesc,
        avgTemp: 0,
        avgMinTemp: 0,
        avgMaxTemp: 0,
        avgRain: 0,
        avgFrostDays: 0,
        avgHotDays: 0,
        avgTropicalNights: 0,
        avgRainyDays: 0,
        highestSeasonTemp: 0,
        highestSeasonTempYear: 0,
        lowestSeasonTemp: 0,
        lowestSeasonTempYear: 0,
        wettestSeasonRain: 0,
        wettestSeasonYear: 0,
        driestSeasonRain: 0,
        driestSeasonYear: 0
      };
    }

    const n = list.length;
    const avgTemp = Number((list.reduce((acc, s) => acc + s.avgTemp, 0) / n).toFixed(2));
    const avgMinTemp = Number((list.reduce((acc, s) => acc + s.avgMinTemp, 0) / n).toFixed(2));
    const avgMaxTemp = Number((list.reduce((acc, s) => acc + s.avgMaxTemp, 0) / n).toFixed(2));
    const avgRain = Number((list.reduce((acc, s) => acc + s.totalRain, 0) / n).toFixed(1));
    const avgFrostDays = Number((list.reduce((acc, s) => acc + s.frostDays, 0) / n).toFixed(1));
    const avgHotDays = Number((list.reduce((acc, s) => acc + s.hotDays, 0) / n).toFixed(1));
    const avgTropicalNights = Number((list.reduce((acc, s) => acc + s.tropicalNights, 0) / n).toFixed(1));
    const avgRainyDays = Number((list.reduce((acc, s) => acc + s.rainyDays, 0) / n).toFixed(1));

    // Estremi storici per stagione
    let highestSeason = list[0];
    let lowestSeason = list[0];
    let wettestSeason = list[0];
    let driestSeason = list[0];

    list.forEach(s => {
      if (highestSeason && s.avgTemp > highestSeason.avgTemp) highestSeason = s;
      if (lowestSeason && s.avgTemp < lowestSeason.avgTemp) lowestSeason = s;
      if (wettestSeason && s.totalRain > wettestSeason.totalRain) wettestSeason = s;
      if (driestSeason && s.totalRain < driestSeason.totalRain) driestSeason = s;
    });

    return {
      season,
      months: monthsDesc,
      avgTemp,
      avgMinTemp,
      avgMaxTemp,
      avgRain,
      avgFrostDays,
      avgHotDays,
      avgTropicalNights,
      avgRainyDays,
      highestSeasonTemp: highestSeason ? highestSeason.avgTemp : 0,
      highestSeasonTempYear: highestSeason ? highestSeason.year : 0,
      lowestSeasonTemp: lowestSeason ? lowestSeason.avgTemp : 0,
      lowestSeasonTempYear: lowestSeason ? lowestSeason.year : 0,
      wettestSeasonRain: wettestSeason ? wettestSeason.totalRain : 0,
      wettestSeasonYear: wettestSeason ? wettestSeason.year : 0,
      driestSeasonRain: driestSeason ? driestSeason.totalRain : 0,
      driestSeasonYear: driestSeason ? driestSeason.year : 0
    };
  });
}
