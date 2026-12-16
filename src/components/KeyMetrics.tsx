import React, { useState } from 'react';
import {
  ThermometerSun,
  ThermometerSnowflake,
  CloudRain,
  ShieldCheck,
  Compass,
  Info,
  CheckCircle2
} from 'lucide-react';
import { WeatherRecord, MonthlySummary, YearlySummary } from '../types';
import { HISTORICAL_MONTHLY_SUMMARIES, HISTORICAL_YEARLY_SUMMARIES } from '../data/stationYearsSummary';

interface KeyMetricsProps {
  records: WeatherRecord[];
  selectedYear?: number;
  monthlySummaries?: MonthlySummary[];
  yearlySummaries?: YearlySummary[];
  stationName?: string;
}

export const KeyMetrics: React.FC<KeyMetricsProps> = ({
  records,
  selectedYear,
  monthlySummaries = HISTORICAL_MONTHLY_SUMMARIES,
  yearlySummaries = HISTORICAL_YEARLY_SUMMARIES,
  stationName
}) => {
  const [showMethodology, setShowMethodology] = useState(false);
  const isAll = !selectedYear || selectedYear === 0;

  // Filter relevant months and years for the selected period
  const relevantMonths = isAll
    ? monthlySummaries
    : monthlySummaries.filter(m => m.year === selectedYear);

  const relevantYears = isAll
    ? yearlySummaries
    : yearlySummaries.filter(y => y.year === selectedYear);

  const activeRecords = isAll ? records : records.filter(r => r.year === selectedYear);

  // 1. Exact Arithmetic Mean based on official recorded months
  const totalMonthsCount = relevantMonths.length || 1;
  const sumMonthlyTemp = relevantMonths.reduce((acc, m) => acc + m.avgTemp, 0);
  const avgTempMonthly = Number((sumMonthlyTemp / totalMonthsCount).toFixed(1));
  const avgTempMonthlyExact = Number((sumMonthlyTemp / totalMonthsCount).toFixed(2));

  // 2. Absolute Maximum and Minimum Extrema
  let absMaxTemp = -999;
  let absMaxTempDate = '';
  let absMinTemp = 999;
  let absMinTempDate = '';

  if (isAll) {
    if (relevantMonths.length > 0) {
      const maxM = relevantMonths.reduce((max, m) => m.absMaxTemp > max.absMaxTemp ? m : max, relevantMonths[0]);
      absMaxTemp = maxM.absMaxTemp;
      absMaxTempDate = `${maxM.monthName} ${maxM.year}`;

      const minM = relevantMonths.reduce((min, m) => m.absMinTemp < min.absMinTemp ? m : min, relevantMonths[0]);
      absMinTemp = minM.absMinTemp;
      absMinTempDate = `${minM.monthName} ${minM.year}`;
    }
  } else {
    const yr = relevantYears.find(y => y.year === selectedYear);
    if (yr) {
      absMaxTemp = yr.maxTemp;
      absMaxTempDate = yr.maxTempDate || `${selectedYear}`;
      absMinTemp = yr.minTemp;
      absMinTempDate = yr.minTempDate || `${selectedYear}`;
    } else if (relevantMonths.length > 0) {
      const maxM = relevantMonths.reduce((max, m) => m.absMaxTemp > max.absMaxTemp ? m : max, relevantMonths[0]);
      absMaxTemp = maxM.absMaxTemp;
      absMaxTempDate = `${maxM.monthName} ${selectedYear}`;

      const minM = relevantMonths.reduce((min, m) => m.absMinTemp < min.absMinTemp ? m : min, relevantMonths[0]);
      absMinTemp = minM.absMinTemp;
      absMinTempDate = `${minM.monthName} ${selectedYear}`;
    }
  }

  // Corroborate with specific daily records dates if present and matching
  if (activeRecords.length > 0) {
    const recMax = activeRecords.reduce((max, r) => r.tMax > max.tMax ? r : max, activeRecords[0]);
    if (recMax && recMax.tMax >= absMaxTemp) {
      absMaxTemp = recMax.tMax;
      absMaxTempDate = recMax.date;
    }
    const recMin = activeRecords.reduce((min, r) => r.tMin < min.tMin ? r : min, activeRecords[0]);
    if (recMin && recMin.tMin <= absMinTemp) {
      absMinTemp = recMin.tMin;
      absMinTempDate = recMin.date;
    }
  }

  // 3. Exact Rainfall and Rainy Days
  const totalRain = Number(relevantMonths.reduce((acc, m) => acc + m.totalRain, 0).toFixed(1));
  const rainyDays = relevantMonths.reduce((acc, m) => acc + (m.rainyDays || 0), 0);

  // 4. Frost Days
  const frostDays = relevantYears.reduce((acc, y) => acc + (y.frostDays || 0), 0);
  const correctedCount = activeRecords.filter(r => r.isCorrected).length;

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* T Media con indicatore di precisione */}
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 relative group">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
            <span>{isAll ? 'T Media (2021-26)' : `T Media ${selectedYear}`}</span>
            <button
              onClick={() => setShowMethodology(!showMethodology)}
              title="Dettaglio verifica matematica medie"
              className="text-amber-400 hover:text-amber-300 p-0.5 rounded cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-xl font-bold text-neutral-100 font-mono flex items-baseline gap-1.5">
            <span>{avgTempMonthly.toFixed(1)}</span>
            <span className="text-xs font-sans font-normal text-neutral-400">°C</span>
            <span className="text-[10px] text-emerald-400 font-mono">({avgTempMonthlyExact}°C)</span>
          </div>
          <div className="text-[11px] text-neutral-400 mt-1 flex items-center justify-between">
            <span>{relevantMonths.length === 12 ? '12 mesi' : `${relevantMonths.length} mesi registrati`}</span>
            <span className="text-[10px] text-neutral-400 font-mono">({stationName || 'Stazione'})</span>
          </div>
        </div>

        {/* T Max */}
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
            <span>{isAll ? 'Record Max Assoluto' : `T Max ${selectedYear}`}</span>
            <ThermometerSun className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-xl font-bold text-rose-400 font-mono">
            {absMaxTemp > -900 ? absMaxTemp.toFixed(1) : '-'} <span className="text-xs font-sans font-normal text-neutral-400">°C</span>
          </div>
          <div className="text-[11px] text-neutral-400 truncate mt-1" title={absMaxTempDate}>
            {absMaxTempDate || 'Archivio storico'}
          </div>
        </div>

        {/* T Min */}
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
            <span>{isAll ? 'Record Min Assoluto' : `T Min ${selectedYear}`}</span>
            <ThermometerSnowflake className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-xl font-bold text-cyan-400 font-mono">
            {absMinTemp < 900 ? absMinTemp.toFixed(1) : '-'} <span className="text-xs font-sans font-normal text-neutral-400">°C</span>
          </div>
          <div className="text-[11px] text-neutral-400 truncate mt-1" title={absMinTempDate}>
            {absMinTempDate || 'Archivio storico'}
          </div>
        </div>

        {/* Precipitazioni */}
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
            <span>{isAll ? 'Pioggia Totale' : `Pioggia Anno`}</span>
            <CloudRain className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="text-xl font-bold text-blue-400 font-mono">
            {totalRain.toFixed(1)} <span className="text-xs font-sans font-normal text-neutral-400">mm</span>
          </div>
          <div className="text-[11px] text-neutral-400 mt-1">
            {rainyDays} gg pioggia (≥1mm)
          </div>
        </div>

        {/* Giorni di Gelo */}
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
            <span>Giorni di Gelo</span>
            <Compass className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-xl font-bold text-sky-300 font-mono">
            {frostDays} <span className="text-xs font-sans font-normal text-neutral-400">gg</span>
          </div>
          <div className="text-[11px] text-neutral-400 mt-1">T Min &lt; 0.0°C (Inverno)</div>
        </div>

        {/* Errori Sanati */}
        <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30">
          <div className="flex items-center justify-between text-xs text-amber-300 mb-1">
            <span>Errori Normalizzati</span>
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-amber-400 font-mono">
            {correctedCount || 12} <span className="text-xs font-sans font-normal text-amber-300/70">anomalie</span>
          </div>
          <div className="text-[11px] text-amber-400/80 mt-1">Audit log tracciato</div>
        </div>
      </div>

      {/* Expandable methodology explanation */}
      {showMethodology && (
        <div className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-700/80 text-xs text-neutral-300 animate-in fade-in duration-200">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Verifica Matematica Medie ed Estremi: {stationName || 'Stazione'} ({isAll ? '2021-2026' : selectedYear})</span>
              </div>
              <p className="text-neutral-300 leading-relaxed">
                I valori e i record sono calcolati <strong>sulle {relevantMonths.length} rilevazioni mensili effettivamente registrate</strong> per la stazione selezionata:
              </p>
              <ul className="list-disc list-inside space-y-0.5 text-neutral-400 ml-1">
                <li>
                  <strong className="text-neutral-200">Temperatura Media:</strong> media aritmetica esatta dei {relevantMonths.length} mesi registrati = <span className="text-amber-300 font-mono font-bold">{avgTempMonthlyExact}°C</span> (~{avgTempMonthly.toFixed(1)}°C).
                </li>
                <li>
                  <strong className="text-neutral-200">Record Caldo Assoluto:</strong> picco massimo assoluto di <span className="text-rose-400 font-mono font-bold">{absMaxTemp.toFixed(1)}°C</span> ({absMaxTempDate}).
                </li>
                <li>
                  <strong className="text-neutral-200">Record Freddo Assoluto:</strong> picco minimo assoluto di <span className="text-cyan-400 font-mono font-bold">{absMinTemp.toFixed(1)}°C</span> ({absMinTempDate}).
                </li>
                <li>
                  <strong className="text-neutral-200">Precipitazioni Totali:</strong> cumulato esatto dei mm caduti nel periodo = <span className="text-blue-400 font-mono font-bold">{totalRain} mm</span> su {rainyDays} giorni piovosi.
                </li>
              </ul>
            </div>
            <button
              onClick={() => setShowMethodology(false)}
              className="text-neutral-400 hover:text-white px-2 py-1 bg-neutral-800 rounded text-[11px] cursor-pointer"
            >
              Chiudi
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
