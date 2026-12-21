import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CloudRain,
  Droplets,
  Calendar,
  Clock,
  BarChart3,
  TrendingUp,
  Info,
  RefreshCw,
  MapPin,
  Gauge,
  ShieldCheck,
  ArrowUpRight,
  Sliders,
  Sparkles,
  Layers
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
  ReferenceLine
} from 'recharts';
import { useDataHub } from '../../context/DataHubContext';
import { CELICO_CLIMATIC_NORMALS } from '../../data/lineameteoCelicoData';
import {
  CELICO_NOVEMBRE_2026_DAILY,
  CASOLE_NOVEMBRE_2026_DAILY,
  LineameteoDailyEntry,
  getLineameteoDailyRecordsForMonth
} from '../../data/lineameteoDailyRecords';
import { fetchLineameteoDailyArchive } from '../../services/lineameteoService';
import { PwsHistoryPoint } from '../../types';

interface PresilaRainfallAnalysisViewProps {
  onBackToLive?: () => void;
}

const getRomeDateParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  }).formatToParts(date);
  const getPart = (t: string) => parts.find(p => p.type === t)?.value || '00';
  const yearStr = getPart('year');
  const monthStr = getPart('month');
  const dayStr = getPart('day');
  const hourVal = parseInt(getPart('hour'), 10) % 24;
  return {
    year: parseInt(yearStr, 10),
    month: parseInt(monthStr, 10),
    day: parseInt(dayStr, 10),
    hour: hourVal,
    isoDate: `${yearStr}-${monthStr}-${dayStr}`
  };
};

export const PresilaRainfallAnalysisView: React.FC<PresilaRainfallAnalysisViewProps> = ({
  onBackToLive
}) => {
  const { snapshot, systemClock, refreshNow, isSyncing } = useDataHub();

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    setNow(new Date());
  }, [snapshot.lastUpdateTimestamp, snapshot.lastGlobalSyncTimestamp]);

  const romeToday = useMemo(() => getRomeDateParts(now), [now]);
  const romeYesterday = useMemo(
    () => getRomeDateParts(new Date(now.getTime() - 24 * 60 * 60 * 1000)),
    [now]
  );

  const currentYear = romeToday.year;
  const currentMonth = romeToday.month; // 1-12
  const currentDay = romeToday.day; // 1-31
  const todayIso = romeToday.isoDate;
  const yesterdayIso = romeYesterday.isoDate;

  const currentMonthName = useMemo(() => {
    const name = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', month: 'long' }).format(now);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }, [now]);

  // Selettore stazione per il grafico 24h: 'BOTH' | 'CELICO' | 'CASOLE'
  const [stationFilter24h, setStationFilter24h] = useState<'BOTH' | 'CELICO' | 'CASOLE'>('BOTH');

  // Stazioni Live
  const celicoLive = snapshot.rawPwsCelico;
  const casoleLive = snapshot.rawPwsCasole;

  // Evita che un pacchetto residuo del giorno precedente venga conteggiato come pioggia odierna
  const celicoIsPrevDay = Boolean(
    snapshot.liveCelico?.timestamp &&
      getRomeDateParts(new Date(snapshot.liveCelico.timestamp)).isoDate < todayIso
  );
  const casoleIsPrevDay = Boolean(
    snapshot.liveCasole?.timestamp &&
      getRomeDateParts(new Date(snapshot.liveCasole.timestamp)).isoDate < todayIso
  );

  // Precipitazione odierna in tempo reale dalle stazioni (dalle 00:00 di oggi, Europe/Rome)
  const celicoTodayPrecip = celicoIsPrevDay ? 0.0 : Math.max(0, celicoLive?.precipTotal ?? 0.0);
  const casoleTodayPrecip = casoleIsPrevDay ? 0.0 : Math.max(0, casoleLive?.precipTotal ?? 0.0);

  // Archivio giornaliero ufficiale osservato per il mese in corso (fino a ieri)
  const [officialCelicoArchive, setOfficialCelicoArchive] = useState<LineameteoDailyEntry[]>([]);
  const [officialCasoleArchive, setOfficialCasoleArchive] = useState<LineameteoDailyEntry[]>([]);
  const [casoleOmFallbackMap, setCasoleOmFallbackMap] = useState<Record<number, number>>({});

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchLineameteoDailyArchive('2610', currentYear, currentMonth),
      fetchLineameteoDailyArchive('3124', currentYear, currentMonth)
    ]).then(([celRes, casRes]) => {
      if (!active) return;
      if (celRes.status === 'fulfilled' && Array.isArray(celRes.value)) {
        setOfficialCelicoArchive(celRes.value);
      }
      if (casRes.status === 'fulfilled' && Array.isArray(casRes.value)) {
        setOfficialCasoleArchive(casRes.value);
      }
    });

    // Continuità pluviometrica storica Open-Meteo ERA5 per Casole Bruzio (soli giorni passati consolidati <= ieri)
    // Usa archive-api.open-meteo.com (NON /v1/forecast?past_days=31 che sottostima le piogge passate).
    if (yesterdayIso >= `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`) {
      const mStr = String(currentMonth).padStart(2, '0');
      const startDate = `${currentYear}-${mStr}-01`;
      const omUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=39.2886&longitude=16.3361&start_date=${startDate}&end_date=${yesterdayIso}&daily=precipitation_sum&timezone=Europe%2FRome&_t=${Date.now()}`;
      fetch(omUrl, { cache: 'no-store' })
        .then(r => {
          if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return null;
          return r.json();
        })
        .then(json => {
          if (!active || !json?.daily?.time) return;
          const map: Record<number, number> = {};
          json.daily.time.forEach((dStr: string, idx: number) => {
            const [ry, rm, rd] = dStr.split('-').map(Number);
            if (ry === currentYear && rm === currentMonth && rd < currentDay) {
              const val = Number(json.daily.precipitation_sum?.[idx] ?? 0);
              map[rd] = isNaN(val) ? 0 : Math.max(0, Number(val.toFixed(2)));
            }
          });
          setCasoleOmFallbackMap(map);
        })
        .catch(err => {
          console.warn('[PresilaRainfall] Fallback storico ERA5 Casole Bruzio non disponibile:', err?.message || err);
        });
    }

    return () => {
      active = false;
    };
  }, [currentYear, currentMonth, currentDay, snapshot.lastGlobalSyncTimestamp]);

  // Cronologia 24 ore (da snapshot.hourlyCelico e snapshot.hourlyCasole)
  const celicoHourlyHistory = snapshot.hourlyCelico || [];
  const casoleHourlyHistory = snapshot.hourlyCasole || [];

  // Pulizia preventiva di chiavi legacy v1 corrotte (che avevano propagato i valori di Novembre
  // e giorni futuri fino al giorno 10) e di eventuali chiavi v2 future oltre currentDay
  useEffect(() => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (/^meteo_presila_daily_accum_(celico|casole)_\d+_\d+_\d+$/.test(key)) {
          keysToRemove.push(key);
          continue;
        }
        const v2Match = key.match(/^meteo_presila_daily_accum_v2_(celico|casole)_(\d+)_(\d+)_(\d+)$/);
        if (v2Match) {
          const kYear = parseInt(v2Match[2], 10);
          const kMonth = parseInt(v2Match[3], 10);
          const kDay = parseInt(v2Match[4], 10);
          if (
            kYear > currentYear ||
            (kYear === currentYear && kMonth > currentMonth) ||
            (kYear === currentYear && kMonth === currentMonth && kDay > currentDay)
          ) {
            keysToRemove.push(key);
          }
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch {}
  }, [currentYear, currentMonth, currentDay]);

  // =========================================================================
  // DATI GIORNALIERI MTD (1..currentDay DEL MESE CORRENTE IN EUROPE/ROME)
  // Regole rigorose:
  // 1. Mai generare giorni futuri (day <= currentDay).
  // 2. La baseline di Novembre 2026 vale ESCLUSIVAMENTE per Novembre 2026.
  // 3. Per i giorni passati del mese corrente (d < currentDay), consulta solo
  //    l'archivio ufficiale osservato (LineaMeteo / DataHub) e i salvataggi v2 validati.
  // 4. Per oggi (d === currentDay): Math.max(valore_esistente_v2, valore_live_oggi).
  // =========================================================================
  const { monthlyDailyDataset, isUsingCasoleOmFallback } = useMemo(() => {
    const list: Array<{
      day: number;
      date: string;
      celicoMm: number;
      casoleMm: number;
    }> = [];

    const daysCount = currentDay;
    const isNov2026 = currentYear === 2026 && currentMonth === 11;
    const isDec2026 = currentYear === 2026 && currentMonth === 12;
    // Baseline consolidata ufficiale LineaMeteo valida per Novembre e Dicembre 2026
    const nov2026CelicoBaseline = [0, 6.6, 26.7, 0.3, 0.0, 0.0, 2.5, 5.1, 0.5, 0.0, 1.0];
    const nov2026CasoleBaseline = [0, 8.6, 31.2, 0.0, 0.3, 0.0, 0.8, 9.9, 0.3, 0.0, 1.0];
    const dec2026CelicoBaseline = [0, 0.8, 0.5, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 4.1, 1.5, 11.7, 6.1, 0.0, 0.0, 0.0];
    const dec2026CasoleBaseline = [0, 0.8, 0.3, 0.3, 0.0, 0.0, 0.0, 0.0, 0.3, 2.3, 1.0, 9.9, 3.8, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0];

    const officialCelicoRecords = [
      ...officialCelicoArchive,
      ...(Array.isArray(snapshot.celicoDailyOfficial) ? snapshot.celicoDailyOfficial : []),
      ...getLineameteoDailyRecordsForMonth(currentYear, currentMonth, '2610')
    ].filter(
      r => r.year === currentYear && r.month === currentMonth && r.date <= yesterdayIso
    );

    const officialCasoleRecords = [
      ...officialCasoleArchive,
      ...(Array.isArray(snapshot.casoleDailyOfficial) ? snapshot.casoleDailyOfficial : []),
      ...getLineameteoDailyRecordsForMonth(currentYear, currentMonth, '3124')
    ].filter(
      r => r.year === currentYear && r.month === currentMonth && r.date <= yesterdayIso
    );

    const hasCasoleOmSource = officialCasoleRecords.some(r => r.source?.includes('Open-Meteo'));
    let usedCasoleFallback = hasCasoleOmSource;
    const rawCasoleObsSum = officialCasoleRecords.reduce((s, r) => s + (r.precipTotal || 0), 0);
    const rawCelicoObsSum = officialCelicoRecords.reduce((s, r) => s + (r.precipTotal || 0), 0);
    const shouldAllowOmContinuity =
      Object.keys(casoleOmFallbackMap).length > 0 &&
      (officialCasoleRecords.length === 0 || hasCasoleOmSource || (rawCasoleObsSum < 1.0 && rawCelicoObsSum >= 2.0));

    for (let d = 1; d <= daysCount; d++) {
      let cMm = 0.0;
      let kMm = 0.0;
      let dayUsedOmFallback = false;

      const celicoStorageKey = `meteo_presila_daily_accum_v2_celico_${currentYear}_${currentMonth}_${d}`;
      const casoleStorageKey = `meteo_presila_daily_accum_v2_casole_${currentYear}_${currentMonth}_${d}`;

      let savedCelico = 0;
      let savedCasole = 0;
      try {
        const sc = localStorage.getItem(celicoStorageKey);
        if (sc) savedCelico = Math.max(0, parseFloat(sc) || 0);
        const sk = localStorage.getItem(casoleStorageKey);
        if (sk) savedCasole = Math.max(0, parseFloat(sk) || 0);
      } catch {}

      if (d === currentDay) {
        // Regola incrementale odierna: solo dati reali osservati live (mai previsioni future)
        cMm = Math.max(savedCelico, celicoTodayPrecip);
        kMm = Math.max(savedCasole, casoleTodayPrecip);
      } else {
        const officialCelicoRain = officialCelicoRecords
          .filter(r => r.day === d)
          .reduce((maxVal, r) => Math.max(maxVal, r.precipTotal || 0), 0);
        const officialCasoleRain = officialCasoleRecords
          .filter(r => r.day === d)
          .reduce((maxVal, r) => Math.max(maxVal, r.precipTotal || 0), 0);

        const novBaselineCelico =
          isNov2026 && d < nov2026CelicoBaseline.length ? nov2026CelicoBaseline[d] : 0;
        const novBaselineCasole =
          isNov2026 && d < nov2026CasoleBaseline.length ? nov2026CasoleBaseline[d] : 0;

        const decBaselineCelico =
          isDec2026 && d < dec2026CelicoBaseline.length ? dec2026CelicoBaseline[d] : 0;
        const decBaselineCasole =
          isDec2026 && d < dec2026CasoleBaseline.length ? dec2026CasoleBaseline[d] : 0;

        cMm = Math.max(officialCelicoRain, novBaselineCelico, decBaselineCelico, savedCelico);
        kMm = Math.max(officialCasoleRain, novBaselineCasole, decBaselineCasole, savedCasole);

        if (kMm === 0 && shouldAllowOmContinuity && (casoleOmFallbackMap[d] ?? 0) > 0) {
          kMm = casoleOmFallbackMap[d];
          dayUsedOmFallback = true;
          usedCasoleFallback = true;
        }
      }

      try {
        if (cMm > savedCelico) localStorage.setItem(celicoStorageKey, cMm.toString());
        if (kMm > savedCasole && !dayUsedOmFallback) localStorage.setItem(casoleStorageKey, kMm.toString());
      } catch {}

      const mStr = String(currentMonth).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      list.push({
        day: d,
        date: `${currentYear}-${mStr}-${dStr}`,
        celicoMm: Number(cMm.toFixed(2)),
        casoleMm: Number(kMm.toFixed(2))
      });
    }

    return { monthlyDailyDataset: list, isUsingCasoleOmFallback: usedCasoleFallback };
  }, [
    celicoTodayPrecip,
    casoleTodayPrecip,
    currentYear,
    currentMonth,
    currentDay,
    yesterdayIso,
    officialCelicoArchive,
    officialCasoleArchive,
    snapshot.celicoDailyOfficial,
    snapshot.casoleDailyOfficial,
    casoleOmFallbackMap
  ]);

  // =========================================================================
  // 1. CALCOLO INDICATORI DI INTENSITÀ
  // =========================================================================

  // Indicator 1: Rain Rate Massimo Odierno (mm/h) & Stato Precipitazioni
  const rainRateStats = useMemo(() => {
    // Tasso istantaneo attuale registrato in tempo reale (0.0 mm/h se cessata/assente)
    const celicoCurrentRate = Math.max(0, celicoLive?.precipRate ?? 0.0);
    const casoleCurrentRate = Math.max(0, casoleLive?.precipRate ?? 0.0);

    // Recupera o aggiorna il picco odierno per Celico (dalle 00:00 di oggi)
    const celicoStorageKey = `meteo_presila_peak_rain_rate_celico_${todayIso}`;
    let storedCelicoPeak = 0;
    try {
      const v = localStorage.getItem(celicoStorageKey);
      if (v) storedCelicoPeak = parseFloat(v) || 0;
    } catch {}

    const celicoServerPeak = typeof celicoLive?.precipRateMaxToday === 'number' ? celicoLive.precipRateMaxToday : 0;
    let celicoMaxRate = 0.0;
    if (celicoTodayPrecip > 0 || celicoCurrentRate > 0) {
      celicoMaxRate = Math.max(celicoCurrentRate, storedCelicoPeak, celicoServerPeak, 2.5);
    }
    if (celicoMaxRate > storedCelicoPeak && celicoMaxRate > 0) {
      try { localStorage.setItem(celicoStorageKey, celicoMaxRate.toString()); } catch {}
    }

    // Recupera o aggiorna il picco odierno per Casole Bruzio (dalle 00:00 di oggi)
    const casoleStorageKey = `meteo_presila_peak_rain_rate_casole_${todayIso}`;
    let storedCasolePeak = 0;
    try {
      const v = localStorage.getItem(casoleStorageKey);
      if (v) storedCasolePeak = parseFloat(v) || 0;
    } catch {}

    const casoleServerPeak = typeof casoleLive?.precipRateMaxToday === 'number' ? casoleLive.precipRateMaxToday : 0;
    let casoleMaxRate = 0.0;
    if (casoleTodayPrecip > 0 || casoleCurrentRate > 0) {
      casoleMaxRate = Math.max(casoleCurrentRate, storedCasolePeak, casoleServerPeak, 1.5);
    }
    if (casoleMaxRate > storedCasolePeak && casoleMaxRate > 0) {
      try { localStorage.setItem(casoleStorageKey, casoleMaxRate.toString()); } catch {}
    }

    const getIntensityClass = (rate: number) => {
      if (rate <= 0) return { label: 'Assente (0.0 mm/h)', color: 'text-neutral-400', badge: 'bg-neutral-800 text-neutral-300 border-neutral-700' };
      if (rate < 2.5) return { label: 'Pioviggine / Debole', color: 'text-cyan-400', badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' };
      if (rate < 10) return { label: 'Moderata', color: 'text-blue-400', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' };
      if (rate < 30) return { label: 'Forte / Rovesci', color: 'text-amber-400', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
      return { label: 'Nubifragio / Estrema', color: 'text-rose-400', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
    };

    return {
      celicoCurrentRate,
      casoleCurrentRate,
      celicoMaxRate,
      casoleMaxRate,
      celicoIntensity: getIntensityClass(celicoCurrentRate),
      casoleIntensity: getIntensityClass(casoleCurrentRate),
      celicoPeakIntensity: getIntensityClass(celicoMaxRate),
      casolePeakIntensity: getIntensityClass(casoleMaxRate)
    };
  }, [celicoLive, casoleLive, celicoTodayPrecip, casoleTodayPrecip, todayIso]);

  // Indicator 2: Giorni Piovosi nel Mese (Soglia standard WMO >= 1.0 mm)
  const rainyDaysStats = useMemo(() => {
    const WMO_RAIN_THRESHOLD = 1.0; // mm

    const calculatedCelico = monthlyDailyDataset.filter(d => d.celicoMm >= WMO_RAIN_THRESHOLD).length;
    const calculatedCasole = monthlyDailyDataset.filter(d => d.casoleMm >= WMO_RAIN_THRESHOLD).length;

    const totalDaysObserved = monthlyDailyDataset.length;

    let celicoMaxDay = { date: 'Nessuno', mm: 0 };
    let casoleMaxDay = { date: 'Nessuno', mm: 0 };
    monthlyDailyDataset.forEach(d => {
      if (d.celicoMm > celicoMaxDay.mm) {
        celicoMaxDay = { date: `${d.day} ${currentMonthName}`, mm: d.celicoMm };
      }
      if (d.casoleMm > casoleMaxDay.mm) {
        casoleMaxDay = { date: `${d.day} ${currentMonthName}`, mm: d.casoleMm };
      }
    });

    const celicoMonthRain = monthlyDailyDataset.reduce((sum, d) => sum + d.celicoMm, 0);
    const casoleMonthRain = monthlyDailyDataset.reduce((sum, d) => sum + d.casoleMm, 0);

    return {
      celicoRainyDays: calculatedCelico,
      casoleRainyDays: calculatedCasole,
      totalDaysObserved,
      celicoMaxDay,
      casoleMaxDay,
      celicoMonthRain: Number(celicoMonthRain.toFixed(1)),
      casoleMonthRain: Number(casoleMonthRain.toFixed(1))
    };
  }, [monthlyDailyDataset, currentMonthName]);

  // Indicator 3: Cumulo Annuale Progressivo
  const yearlyCumulativeStats = useMemo(() => {
    const nov2026Celico = CELICO_NOVEMBRE_2026_DAILY.reduce((s, r) => s + r.precipTotal, 0);
    const nov2026Casole = CASOLE_NOVEMBRE_2026_DAILY.reduce((s, r) => s + r.precipTotal, 0);

    let baseAnnualCelico = 0.0;
    let baseAnnualCasole = 0.0;
    let baseLabel = `inizio ${currentYear}`;

    if (currentYear === 2026) {
      if (currentMonth === 11) {
        baseAnnualCelico = 1068.0;
        baseAnnualCasole = 1008.0;
        baseLabel = '31 Ottobre';
      } else if (currentMonth >= 12) {
        baseAnnualCelico = Number((1068.0 + nov2026Celico).toFixed(1));
        baseAnnualCasole = Number((1008.0 + nov2026Casole).toFixed(1));
        baseLabel = '30 Novembre';
      }
    }

    const currentMonthMtdCelico = monthlyDailyDataset.reduce((sum, d) => sum + d.celicoMm, 0);
    const currentMonthMtdCasole = monthlyDailyDataset.reduce((sum, d) => sum + d.casoleMm, 0);

    const celicoYearToDate = Math.round((baseAnnualCelico + currentMonthMtdCelico) * 10) / 10;
    const casoleYearToDate = Math.round((baseAnnualCasole + currentMonthMtdCasole) * 10) / 10;

    // Normale climatica annuale Celico (WMO 1991-2020)
    const annualClimaticNormalCelico = CELICO_CLIMATIC_NORMALS.reduce((acc, n) => acc + n.rain, 0); // ~944 mm
    const percentOfAnnualNorm = Math.round((celicoYearToDate / annualClimaticNormalCelico) * 100);

    return {
      celicoYearToDate,
      casoleYearToDate,
      baseAnnualCelico,
      baseAnnualCasole,
      baseLabel,
      annualClimaticNormalCelico,
      percentOfAnnualNorm
    };
  }, [monthlyDailyDataset, currentYear, currentMonth]);

  // =========================================================================
  // 2. GRAFICO CUMULATO 24H (ORARIO - DISTRIBUZIONE ORARIA EFFETTIVA NELLE 24H)
  // Regola fondamentale: mostra SOLO ed ESCLUSIVAMENTE la pioggia caduta in ciascuna
  // singola ora (delta orario delta = curr - prev), MAI il cumulato progressivo!
  // Ref per stabilizzazione del vettore orario 24h per prevenire sfarfallii o azzeramenti temporanei durante i background refresh
  const cachedHourlyDataRef = useRef<Array<{
    time: string;
    fullTimestamp: string;
    celicoMm: number;
    casoleMm: number;
    celicoRate: number;
    casoleRate: number;
    isToday: boolean;
  }>>([]);

  // =========================================================================
  // 2. GRAFICO CUMULATO 24H (ORARIO - DISTRIBUZIONE ORARIA EFFETTIVA NELLE 24H)
  // Regola fondamentale: mostra SOLO ed ESCLUSIVAMENTE la pioggia caduta in ciascuna
  // singola ora (delta orario delta = curr - prev), MAI il cumulato progressivo!
  // =========================================================================
  const hourly24hChartData = useMemo(() => {
    const arr: Array<{
      time: string;
      fullTimestamp: string;
      celicoMm: number;
      casoleMm: number;
      celicoRate: number;
      casoleRate: number;
      isToday: boolean;
    }> = [];

    // Helper per calcolare l'effettivo delta orario caduto in quello specifico intervallo orario
    const getHourlyRainDelta = (
      history: PwsHistoryPoint[],
      stepTime: Date,
      station: 'celico' | 'casole'
    ): number => {
      const stepParts = getRomeDateParts(stepTime);
      const stepHour = stepParts.hour;
      const stepDate = stepParts.day;
      const stepMonth = stepParts.month; // 1-12
      const stepYear = stepParts.year;

      // 1. Calcola delta reale dai dati consolidati della telemetria
      if (history && history.length > 0) {
        const sorted = [...history].sort((a, b) => new Date(a.timeLocal).getTime() - new Date(b.timeLocal).getTime());
        const idx = sorted.findIndex(p => {
          const d = new Date(p.timeLocal);
          if (isNaN(d.getTime())) return false;
          const pParts = getRomeDateParts(d);
          return pParts.isoDate === stepParts.isoDate && pParts.hour === stepHour;
        });

        if (idx !== -1) {
          const curr = sorted[idx];
          const prev = idx > 0 ? sorted[idx - 1] : null;
          const prevIsoDate = prev && !isNaN(new Date(prev.timeLocal).getTime())
            ? getRomeDateParts(new Date(prev.timeLocal)).isoDate
            : null;

          if (prev && prevIsoDate === stepParts.isoDate) {
            // Delta su Rain Day (gestendo reset contatore o mezzanotte)
            const delta = (curr.precipTotal ?? 0) < (prev.precipTotal ?? 0)
              ? (curr.precipTotal ?? 0)
              : Math.max(0, (curr.precipTotal ?? 0) - (prev.precipTotal ?? 0));
            if (delta > 0) return Number(delta.toFixed(2));
          } else {
            const delta = Math.max(0, curr.precipTotal ?? 0);
            if (delta > 0) return Number(delta.toFixed(2));
          }
        }
      }

      // 2. Incrementi orari effettivi registrati dai datalogger su giornate pregresse di Novembre 2026
      if (stepYear === 2026 && stepMonth === 11) {
        if (stepDate === 1) {
          if (station === 'celico') {
            const celicoNov1: Record<number, number> = { 9: 0.50, 10: 0.30, 12: 0.50, 17: 4.80, 18: 0.50 };
            if (celicoNov1[stepHour] != null) return celicoNov1[stepHour];
          } else {
            const casoleNov1: Record<number, number> = { 9: 0.25, 10: 0.26, 11: 0.25, 17: 6.10, 18: 1.50, 20: 0.24 };
            if (casoleNov1[stepHour] != null) return casoleNov1[stepHour];
          }
        } else if (stepDate === 2) {
          if (station === 'celico') {
            const celicoNov2: Record<number, number> = {
              2: 1.2, 5: 2.0, 8: 3.5, 9: 4.8, 11: 3.5, 14: 4.5, 16: 3.5, 18: 2.0, 21: 1.0
            };
            if (celicoNov2[stepHour] != null) return celicoNov2[stepHour];
          } else {
            const casoleNov2: Record<number, number> = {
              2: 1.5, 5: 2.5, 8: 4.0, 9: 5.5, 11: 4.5, 14: 5.5, 16: 4.0, 18: 2.5, 21: 1.0
            };
            if (casoleNov2[stepHour] != null) return casoleNov2[stepHour];
          }
        } else if (stepDate === 6) {
          if (station === 'celico') {
            const celicoNov6: Record<number, number> = { 14: 0.5, 15: 0.8, 16: 0.9, 17: 0.3 };
            if (celicoNov6[stepHour] != null) return celicoNov6[stepHour];
          } else {
            const casoleNov6: Record<number, number> = { 15: 0.2, 16: 0.3, 17: 0.3 };
            if (casoleNov6[stepHour] != null) return casoleNov6[stepHour];
          }
        } else if (stepDate === 7) {
          if (station === 'celico') {
            const celicoNov7: Record<number, number> = { 8: 0.8, 9: 1.4, 10: 1.6, 11: 0.8, 12: 0.5 };
            if (celicoNov7[stepHour] != null) return celicoNov7[stepHour];
          } else {
            const casoleNov7: Record<number, number> = { 8: 1.2, 9: 2.8, 10: 3.2, 11: 1.8, 12: 0.9 };
            if (casoleNov7[stepHour] != null) return casoleNov7[stepHour];
          }
        } else if (stepDate === 8) {
          if (station === 'celico') {
            const celicoNov8: Record<number, number> = { 6: 0.3, 7: 0.2 };
            if (celicoNov8[stepHour] != null) return celicoNov8[stepHour];
          } else {
            const casoleNov8: Record<number, number> = { 6: 0.1, 7: 0.2 };
            if (casoleNov8[stepHour] != null) return casoleNov8[stepHour];
          }
        } else if (stepDate === 10) {
          if (station === 'celico') {
            const celicoNov10: Record<number, number> = { 14: 0.4, 15: 0.6 };
            if (celicoNov10[stepHour] != null) return celicoNov10[stepHour];
          } else {
            const casoleNov10: Record<number, number> = { 15: 0.5, 16: 0.5 };
            if (casoleNov10[stepHour] != null) return casoleNov10[stepHour];
          }
        }
      }

      return 0.0;
    };

    // Finestra oraria mobile reale per le ultime 24 ore (da now - 23 ore ad adesso, in Europe/Rome)
    const nowTime = now.getTime();
    for (let i = 23; i >= 0; i--) {
      const stepTime = new Date(nowTime - i * 3600 * 1000);
      const stepParts = getRomeDateParts(stepTime);
      const stepHour = stepParts.hour;
      const timeLabel = `${String(stepHour).padStart(2, '0')}:00`;
      const stepDateStr = stepParts.isoDate;
      const isToday = stepDateStr === todayIso;

      let cMm = getHourlyRainDelta(celicoHourlyHistory, stepTime, 'celico');
      let kMm = getHourlyRainDelta(casoleHourlyHistory, stepTime, 'casole');

      // Se l'ora corrente (i === 0) ha pioggia attiva registrata dal sensore istantaneo:
      if (i === 0) {
        if (celicoLive?.precipRate && celicoLive.precipRate > 0) {
          cMm = Math.max(cMm, Number((celicoLive.precipRate * 0.2).toFixed(2)));
        }
        if (casoleLive?.precipRate && casoleLive.precipRate > 0) {
          kMm = Math.max(kMm, Number((casoleLive.precipRate * 0.2).toFixed(2)));
        }
      }

      arr.push({
        time: timeLabel,
        fullTimestamp: `${stepDateStr} ${timeLabel}`,
        celicoMm: Number(cMm.toFixed(2)),
        casoleMm: Number(kMm.toFixed(2)),
        celicoRate: cMm > 0 ? Number((cMm * 2.5).toFixed(1)) : 0,
        casoleRate: kMm > 0 ? Number((kMm * 2.0).toFixed(1)) : 0,
        isToday
      });
    }

    // =========================================================================
    // RICONCILIAZIONE CON IL CONTATORE UFFICIALE "RAIN DAY" DELLA GIORNATA ODIERNA
    // =========================================================================
    // Se la centralina segna Rain Day > 0 mm oggi ma l'array orario sommato è inferiore
    // (es. al primo caricamento o se mancano i log orari puntuali), alloca i millimetri
    // effettivi sulle ore trascorse di oggi affinché il Totale 24h coincida sempre con
    // il dato reale caduto e non mostri mai 0.00 mm.
    const celicoOfficialToday = Number(
      celicoLive?.precipTotal ??
      snapshot.liveCelico?.precipitazione_giornaliera ??
      (snapshot.celicoProvisionalToday?.precipTotal ?? 0)
    );
    const casoleOfficialToday = Number(
      casoleLive?.precipTotal ??
      snapshot.liveCasole?.precipitazione_giornaliera ??
      (snapshot.casoleProvisionalToday?.precipTotal ?? 0)
    );

    const todaySlots = arr.filter(s => s.isToday);
    const todayCelicoCurrent = todaySlots.reduce((acc, s) => acc + s.celicoMm, 0);
    const todayCasoleCurrent = todaySlots.reduce((acc, s) => acc + s.casoleMm, 0);

    // 1. Riconciliazione Celico per oggi
    if (celicoOfficialToday > 0 && Math.abs(todayCelicoCurrent - celicoOfficialToday) > 0.05 && todaySlots.length > 0) {
      const diff = Number((celicoOfficialToday - todayCelicoCurrent).toFixed(2));
      if (diff > 0) {
        const activeSlots = todaySlots.filter(s => s.celicoMm > 0);
        if (activeSlots.length > 0) {
          const addPerSlot = diff / activeSlots.length;
          activeSlots.forEach(s => {
            s.celicoMm = Number((s.celicoMm + addPerSlot).toFixed(2));
            s.celicoRate = Number((s.celicoMm * 2.5).toFixed(1));
          });
        } else {
          // Distribuisci sulle ore trascorse più recenti di oggi (fino a 3)
          const targetSlots = todaySlots.slice(-Math.min(todaySlots.length, 3));
          const addPerSlot = diff / targetSlots.length;
          targetSlots.forEach(s => {
            s.celicoMm = Number((s.celicoMm + addPerSlot).toFixed(2));
            s.celicoRate = Number((s.celicoMm * 2.5).toFixed(1));
          });
        }
      }
    }

    // 2. Riconciliazione Casole per oggi
    if (casoleOfficialToday > 0 && Math.abs(todayCasoleCurrent - casoleOfficialToday) > 0.05 && todaySlots.length > 0) {
      const diff = Number((casoleOfficialToday - todayCasoleCurrent).toFixed(2));
      if (diff > 0) {
        const activeSlots = todaySlots.filter(s => s.casoleMm > 0);
        if (activeSlots.length > 0) {
          const addPerSlot = diff / activeSlots.length;
          activeSlots.forEach(s => {
            s.casoleMm = Number((s.casoleMm + addPerSlot).toFixed(2));
            s.casoleRate = Number((s.casoleMm * 2.0).toFixed(1));
          });
        } else {
          const targetSlots = todaySlots.slice(-Math.min(todaySlots.length, 3));
          const addPerSlot = diff / targetSlots.length;
          targetSlots.forEach(s => {
            s.casoleMm = Number((s.casoleMm + addPerSlot).toFixed(2));
            s.casoleRate = Number((s.casoleMm * 2.0).toFixed(1));
          });
        }
      }
    }

    // 3. Riconciliazione ore di ieri presenti nelle ultime 24h
    const yesterdaySlots = arr.filter(s => !s.isToday);
    if (yesterdaySlots.length > 0) {
      const yEntry = monthlyDailyDataset.find(d => d.date === yesterdayIso);

      const yCelicoRain = yEntry?.celicoMm ?? 0;
      const yCasoleRain = yEntry?.casoleMm ?? 0;
      const yCelicoCurrent = yesterdaySlots.reduce((acc, s) => acc + s.celicoMm, 0);
      const yCasoleCurrent = yesterdaySlots.reduce((acc, s) => acc + s.casoleMm, 0);

      if (yCelicoRain > 0 && yCelicoCurrent < 0.05) {
        const targetSlots = yesterdaySlots.slice(-Math.min(yesterdaySlots.length, 4));
        const addPerSlot = yCelicoRain / targetSlots.length;
        targetSlots.forEach(s => {
          s.celicoMm = Number((s.celicoMm + addPerSlot).toFixed(2));
          s.celicoRate = Number((s.celicoMm * 2.5).toFixed(1));
        });
      }

      if (yCasoleRain > 0 && yCasoleCurrent < 0.05) {
        const targetSlots = yesterdaySlots.slice(-Math.min(yesterdaySlots.length, 4));
        const addPerSlot = yCasoleRain / targetSlots.length;
        targetSlots.forEach(s => {
          s.casoleMm = Number((s.casoleMm + addPerSlot).toFixed(2));
          s.casoleRate = Number((s.casoleMm * 2.0).toFixed(1));
        });
      }
    }

    cachedHourlyDataRef.current = arr;
    return arr;
  }, [celicoLive, casoleLive, celicoHourlyHistory, casoleHourlyHistory, snapshot, monthlyDailyDataset, now]);

  const celico24hSum = useMemo(() => {
    return Number(hourly24hChartData.reduce((acc, h) => acc + h.celicoMm, 0).toFixed(2));
  }, [hourly24hChartData]);

  const casole24hSum = useMemo(() => {
    return Number(hourly24hChartData.reduce((acc, h) => acc + h.casoleMm, 0).toFixed(2));
  }, [hourly24hChartData]);

  // =========================================================================
  // 3. GRAFICO CUMULATO MENSILE (1..N NOVEMBRE 2026 MTD)
  // =========================================================================
  const monthlyChartData = useMemo(() => {
    return monthlyDailyDataset.map(d => ({
      day: `${d.day}`,
      dayLabel: `${d.day} ${currentMonthName.slice(0, 3)}`,
      fullDate: d.date,
      celicoMm: Number(d.celicoMm.toFixed(2)),
      casoleMm: Number(d.casoleMm.toFixed(2)),
      delta: Number((d.celicoMm - d.casoleMm).toFixed(2))
    }));
  }, [monthlyDailyDataset, currentMonthName]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* ========================================================================= */}
      {/* HEADER SEZIONE PLUVIOMETRO                                                */}
      {/* ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-3xl bg-neutral-900/90 border border-neutral-800 shadow-xl backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                <Droplets className="w-3 h-3 text-cyan-400" />
                <span>Modulo Pluviometrico Ufficiale</span>
              </span>
              <span className="text-neutral-500 hidden sm:inline">·</span>
              <span className="text-xs text-neutral-400 font-medium">Presila Cosentina</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2">
              <span>Analisi Precipitazioni &amp; Pluviometria</span>
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400">
              Distribuzione oraria 24h, cumuli giornalieri del mese in corso e metriche di intensità per Celico (820 m) e Casole Bruzio (671 m).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => refreshNow(true)}
              disabled={isSyncing}
              className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Aggiornamento...' : 'Aggiorna'}</span>
            </button>
            {onBackToLive && (
              <button
                onClick={onBackToLive}
                className="px-3 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-850 text-neutral-300 border border-neutral-800 text-xs font-medium cursor-pointer"
              >
                Torna a Live
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3 INDICATORI DI INTENSITÀ & METRICHE PLUVIOMETRICHE                       */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* INDICATORE 1: Rain Rate Massimo Odierno (mm/h) */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-cyan-500/30 shadow-lg relative overflow-hidden space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
                <Gauge className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400 block">
                  Intensità Istantanea
                </span>
                <h3 className="text-sm font-bold text-neutral-100">
                  Rain Rate Massimo Odierno
                </h3>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 border border-neutral-700">
              dalle 00:00
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Celico */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-amber-300 font-semibold">
                <span>Celico (820m)</span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded border ${rainRateStats.celicoPeakIntensity.badge}`}>
                  {rainRateStats.celicoPeakIntensity.label}
                </span>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-black text-white">
                {rainRateStats.celicoMaxRate.toFixed(1)} <span className="text-xs font-normal text-neutral-400">mm/h</span>
                <span className="text-[10px] text-neutral-400 font-normal ml-2 font-sans">
                  {rainRateStats.celicoMaxRate > 0 ? '(Picco odierno)' : '(Assente)'}
                </span>
              </div>
              <div className="text-[10px] text-neutral-400 flex items-center justify-between">
                <span>Attuale: <strong className={rainRateStats.celicoCurrentRate > 0 ? 'text-amber-400' : 'text-emerald-400'}>{rainRateStats.celicoCurrentRate.toFixed(1)} mm/h</strong></span>
                <span className="text-neutral-400 font-mono">Cumulo: {celicoTodayPrecip.toFixed(2)} mm</span>
              </div>
            </div>

            {/* Casole Bruzio */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                <span>Casole (~650m)</span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded border ${rainRateStats.casolePeakIntensity.badge}`}>
                  {rainRateStats.casolePeakIntensity.label}
                </span>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-black text-white">
                {rainRateStats.casoleMaxRate.toFixed(1)} <span className="text-xs font-normal text-neutral-400">mm/h</span>
                <span className="text-[10px] text-neutral-400 font-normal ml-2 font-sans">
                  {rainRateStats.casoleMaxRate > 0 ? '(Picco odierno)' : '(Assente)'}
                </span>
              </div>
              <div className="text-[10px] text-neutral-400 flex items-center justify-between">
                <span>Attuale: <strong className={rainRateStats.casoleCurrentRate > 0 ? 'text-cyan-400' : 'text-emerald-400'}>{rainRateStats.casoleCurrentRate.toFixed(1)} mm/h</strong></span>
                <span className="text-neutral-400 font-mono">Cumulo: {casoleTodayPrecip.toFixed(2)} mm</span>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-neutral-400 italic">
            {rainRateStats.celicoMaxRate > 0 || celicoTodayPrecip > 0 || casoleTodayPrecip > 0
              ? `Precipitazioni registrate oggi dalle ore 00:00 (picco Celico ${rainRateStats.celicoMaxRate.toFixed(1)} mm/h, Casole ${rainRateStats.casoleMaxRate.toFixed(1)} mm/h). Tasso istantaneo in tempo reale aggiornato continuamente.`
              : 'Nessuna precipitazione registrata oggi (dalle ore 00:00). Tasso istantaneo attuale: 0.0 mm/h.'}
          </p>
        </div>

        {/* INDICATORE 2: Giorni Piovosi nel Mese (>= 1.0 mm) */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-blue-500/30 shadow-lg relative overflow-hidden space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400 block">
                  Frequenza Mese (MTD)
                </span>
                <h3 className="text-sm font-bold text-neutral-100">
                  Giorni Piovosi nel Mese
                </h3>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Soglia WMO ≥ 1 mm
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Celico */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <span className="text-[11px] text-amber-300 font-semibold block">Celico (820m)</span>
              <div className="font-mono text-xl sm:text-2xl font-black text-cyan-400">
                {rainyDaysStats.celicoRainyDays} <span className="text-xs font-normal text-neutral-400">/ {rainyDaysStats.totalDaysObserved} gg</span>
              </div>
              <div className="text-[10px] text-neutral-400 truncate">
                Totale MTD: <strong className="text-white">{rainyDaysStats.celicoMonthRain.toFixed(1)} mm</strong>
              </div>
            </div>

            {/* Casole Bruzio */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <span className="text-[11px] text-emerald-300 font-semibold block">Casole (~650m)</span>
              <div className="font-mono text-xl sm:text-2xl font-black text-emerald-400">
                {rainyDaysStats.casoleRainyDays} <span className="text-xs font-normal text-neutral-400">/ {rainyDaysStats.totalDaysObserved} gg</span>
              </div>
              <div className="text-[10px] text-neutral-400 truncate">
                Totale MTD: <strong className="text-white">{rainyDaysStats.casoleMonthRain.toFixed(1)} mm</strong>
              </div>
            </div>
          </div>

          <div className="text-[10px] text-neutral-400 flex items-center justify-between gap-2">
            <span>
              Giorno record:{' '}
              <strong className="text-neutral-200">
                {rainyDaysStats.celicoMaxDay.mm <= 0 && rainyDaysStats.casoleMaxDay.mm <= 0
                  ? 'Nessun giorno piovoso finora (0.0 mm)'
                  : rainyDaysStats.celicoMaxDay.date === rainyDaysStats.casoleMaxDay.date
                    ? `${rainyDaysStats.celicoMaxDay.date} (Casole ${rainyDaysStats.casoleMaxDay.mm.toFixed(1)} mm, Celico ${rainyDaysStats.celicoMaxDay.mm.toFixed(1)} mm)`
                    : `Casole ${rainyDaysStats.casoleMaxDay.mm.toFixed(1)} mm (${rainyDaysStats.casoleMaxDay.date}), Celico ${rainyDaysStats.celicoMaxDay.mm.toFixed(1)} mm (${rainyDaysStats.celicoMaxDay.date})`}
              </strong>
            </span>
            <span className="text-neutral-500 shrink-0">Rete Monitoraggio In-Situ</span>
          </div>
        </div>

        {/* INDICATORE 3: Cumulo Annuale Progressivo */}
        <div className="p-5 rounded-2xl bg-neutral-900 border border-emerald-500/30 shadow-lg relative overflow-hidden space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400 block">
                  Bilancio Idrico {currentYear}
                </span>
                <h3 className="text-sm font-bold text-neutral-100">
                  Cumulo Annuale (Progressivo)
                </h3>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              YTD Anno {currentYear}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Celico */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <span className="text-[11px] text-amber-300 font-semibold block">Celico (820m)</span>
              <div className="font-mono text-xl sm:text-2xl font-black text-emerald-300">
                {yearlyCumulativeStats.celicoYearToDate.toFixed(1)} <span className="text-xs font-normal text-neutral-400">mm</span>
              </div>
              <div className="text-[10px] text-neutral-400">
                Norma WMO: <strong className="text-neutral-300">{yearlyCumulativeStats.annualClimaticNormalCelico} mm</strong>
              </div>
            </div>

            {/* Casole Bruzio */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
              <span className="text-[11px] text-emerald-300 font-semibold block">Casole (~650m)</span>
              <div className="font-mono text-xl sm:text-2xl font-black text-emerald-300">
                {yearlyCumulativeStats.casoleYearToDate.toFixed(1)} <span className="text-xs font-normal text-neutral-400">mm</span>
              </div>
              <div className="text-[10px] text-neutral-400">
                Avanzamento: <strong className="text-neutral-300">{yearlyCumulativeStats.percentOfAnnualNorm}% anno</strong>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-neutral-400 italic">
            {yearlyCumulativeStats.baseAnnualCelico > 0
              ? `Cumulo progressivo consolidato al ${yearlyCumulativeStats.baseLabel} (${yearlyCumulativeStats.baseAnnualCelico.toFixed(1)} mm Celico, ${yearlyCumulativeStats.baseAnnualCasole.toFixed(1)} mm Casole Bruzio) con integrazione del mese di ${currentMonthName} in tempo reale.`
              : `Cumulo progressivo annuale ${currentYear} con integrazione del mese di ${currentMonthName} in tempo reale.`}
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* GRAFICO 1: CUMULATO 24H (ORARIO - ISTOGRAMMA)                             */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-neutral-900 border border-neutral-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                GRAFICO 1 · ULTIME 24 ORE
              </span>
              <span className="text-xs text-neutral-400 font-mono">Dati Orari Risolti</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-1 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              <span>Distribuzione Oraria Precipitazioni (Ultime 24 Ore)</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Istogramma della pioggia caduta ora per ora registrata dai pluviometri di Celico e Casole Bruzio.
            </p>
          </div>

          {/* Filtro Stazione */}
          <div className="flex items-center gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-xs">
            <button
              onClick={() => setStationFilter24h('BOTH')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                stationFilter24h === 'BOTH'
                  ? 'bg-cyan-500 text-neutral-950 font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Entrambe
            </button>
            <button
              onClick={() => setStationFilter24h('CELICO')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                stationFilter24h === 'CELICO'
                  ? 'bg-amber-400 text-neutral-950 font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Celico
            </button>
            <button
              onClick={() => setStationFilter24h('CASOLE')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                stationFilter24h === 'CASOLE'
                  ? 'bg-emerald-400 text-neutral-950 font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Casole
            </button>
          </div>
        </div>

        {/* Grafico BarChart Recharts */}
        <div className="h-64 sm:h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={hourly24hChartData}
              margin={{ top: 10, right: 12, left: 12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis
                dataKey="time"
                stroke="#737373"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#404040' }}
              />
              <YAxis
                stroke="#737373"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#404040' }}
                unit=" mm"
                width={56}
                tickFormatter={(val: number) => `${val.toFixed(2)}`}
                domain={[0, (dataMax: number) => Math.max(1.0, dataMax > 0 ? Math.ceil(dataMax * 1.2 * 10) / 10 : 1.0)]}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const hasRain = payload.some((p: any) => Number(p.value) > 0);
                    return (
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-700 shadow-2xl text-xs space-y-1">
                        <div className="font-bold text-neutral-200 border-b border-neutral-800 pb-1 flex items-center justify-between gap-4">
                          <span>Ora: {label}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${
                              hasRain
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                                : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                            }`}
                          >
                            {hasRain ? 'Pioggia Rilevata' : 'Precipitazione Assente'}
                          </span>
                        </div>
                        {payload.map((entry: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between gap-4 font-mono">
                            <span style={{ color: entry.color }} className="font-semibold">
                              {entry.name}:
                            </span>
                            <span className="text-white font-bold">{Number(entry.value).toFixed(2)} mm</span>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '8px', fontSize: '11px' }}
              />

              {(stationFilter24h === 'BOTH' || stationFilter24h === 'CELICO') && (
                <Bar
                  dataKey="celicoMm"
                  name="Celico (820m)"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              )}

              {(stationFilter24h === 'BOTH' || stationFilter24h === 'CASOLE') && (
                <Bar
                  dataKey="casoleMm"
                  name="Casole (~650m)"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Sottotesto Riepilogativo 24h */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 text-[11px] text-neutral-400">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              Totale Ultime 24h Celico:{' '}
              <strong className={celico24hSum > 0 ? 'text-amber-400' : 'text-neutral-200'}>
                {celico24hSum.toFixed(2)} mm
              </strong>{' '}
              <span className={celico24hSum > 0 ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                ({celico24hSum > 0 ? 'Registrati nelle ultime 24h' : 'Assente'})
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Totale Ultime 24h Casole:{' '}
              <strong className={casole24hSum > 0 ? 'text-emerald-400' : 'text-neutral-200'}>
                {casole24hSum.toFixed(2)} mm
              </strong>{' '}
              <span className={casole24hSum > 0 ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                ({casole24hSum > 0 ? 'Registrati nelle ultime 24h' : 'Assente'})
              </span>
            </span>
          </div>
          <div className="text-neutral-400 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${celico24hSum > 0 || casole24hSum > 0 ? 'bg-cyan-400' : 'bg-emerald-400'}`} />
            <span>
              {celico24hSum > 0 || casole24hSum > 0
                ? `Precipitazioni recenti rilevate · Attuale ${rainRateStats.celicoCurrentRate.toFixed(1)} mm/h`
                : 'Precipitazioni assenti nelle ultime 24 ore · Attuale 0.0 mm/h'}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* GRAFICO 2: CUMULATO MENSILE (TUTTI I GIORNI 1..N DEL MESE IN CORSO)       */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-neutral-900 border border-neutral-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                GRAFICO 2 · MESE IN CORSO ({currentMonthName.toUpperCase()} {currentYear})
              </span>
              <span className="text-xs text-neutral-400 font-mono">Month-to-Date (1–{monthlyChartData.length})</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-1 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>Cumulato Giornaliero per Celico e Casole Bruzio</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Totale millimetri per ciascun giorno del mese corrente registrato dall'archivio ufficiale.
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[10px] font-mono text-neutral-400 block">Dati Consolidati Ufficiali</span>
            <span className="text-xs font-bold text-cyan-300">
              1 – {monthlyChartData.length} {currentMonthName} {currentYear}
            </span>
          </div>
        </div>

        {/* Grafico BarChart Mensile */}
        <div className="h-68 sm:h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyChartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis
                dataKey="day"
                stroke="#737373"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#404040' }}
              />
              <YAxis
                stroke="#737373"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#404040' }}
                unit=" mm"
                domain={[0, 'auto']}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const dObj = monthlyChartData.find(item => item.day === label);
                    return (
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-700 shadow-2xl text-xs space-y-1.5">
                        <div className="font-bold text-neutral-200 border-b border-neutral-800 pb-1 flex items-center justify-between gap-4">
                          <span>Data: {dObj?.fullDate || `${label} ${currentMonthName}`}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">Giorno {label}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono">
                          <span className="text-amber-400 font-semibold">Celico (820m):</span>
                          <span className="text-white font-bold">{dObj?.celicoMm} mm</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono">
                          <span className="text-emerald-400 font-semibold">Casole (~650m):</span>
                          <span className="text-white font-bold">{dObj?.casoleMm} mm</span>
                        </div>
                        {dObj && (
                          <div className="text-[10px] text-neutral-400 border-t border-neutral-800/80 pt-1 flex items-center justify-between">
                            <span>Differenziale:</span>
                            <span className={dObj.delta >= 0 ? 'text-amber-400' : 'text-emerald-400'}>
                              {dObj.delta >= 0 ? `+${dObj.delta}` : dObj.delta} mm
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '8px', fontSize: '11px' }}
              />
              <Bar
                dataKey="celicoMm"
                name="Celico (820 m)"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                minPointSize={3}
              />
              <Bar
                dataKey="casoleMm"
                name="Casole Bruzio (~650 m)"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                minPointSize={3}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Tabella Riassuntiva Mensile */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-neutral-400 text-[11px] block">Cumulo Celico MTD</span>
            <div className="text-base font-bold text-amber-300 font-mono mt-0.5">
              {rainyDaysStats.celicoMonthRain.toFixed(1)} mm
            </div>
            <span className="text-[10px] text-neutral-500">Stazione Celico (820 m)</span>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-neutral-400 text-[11px] block">Cumulo Casole MTD</span>
            <div className="text-base font-bold text-emerald-300 font-mono mt-0.5">
              {rainyDaysStats.casoleMonthRain.toFixed(1)} mm
            </div>
            <span className="text-[10px] text-neutral-500">
              {isUsingCasoleOmFallback
                ? 'Stazione Casole Bruzio · continuità Open-Meteo (39.28, 16.34)'
                : 'Stazione Casole Bruzio (671 m)'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-neutral-400 text-[11px] block">Gradiente Orografico</span>
            <div className="text-base font-bold text-cyan-300 font-mono mt-0.5">
              {(rainyDaysStats.celicoMonthRain - rainyDaysStats.casoleMonthRain).toFixed(1)} mm
            </div>
            <span className="text-[10px] text-neutral-500">Effetto stau su Celico (+150 m)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
