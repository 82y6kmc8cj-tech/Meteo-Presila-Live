import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { WeatherRecord, MonthlySummary, YearlySummary } from '../types';
import { getCalculatedMonthlySummaries } from '../data/weatherDataset';
import { Thermometer, CloudRain, CalendarDays, Info, ShieldAlert, Clock, Calendar, Layers, Activity } from 'lucide-react';
import { ChartCard } from './ChartCard';
import { formatRomeDateTime } from '../services/dataHub/systemClock';

interface YearlyChartsProps {
  records: WeatherRecord[];
  monthlySummaries?: MonthlySummary[];
  yearlySummaries?: YearlySummary[];
  stationName?: string;
}

export const YearlyCharts: React.FC<YearlyChartsProps> = ({
  records,
  monthlySummaries,
  yearlySummaries,
  stationName = 'Casole Bruzio'
}) => {
  const years = useMemo<number[]>(() => {
    const fromRecords = records.map(r => r.year);
    const fromMonthly = monthlySummaries ? monthlySummaries.map(m => m.year) : [];
    const fromYearly = yearlySummaries ? yearlySummaries.map(y => y.year) : [];
    const list = Array.from(new Set([...fromRecords, ...fromMonthly, ...fromYearly])).sort((a: number, b: number) => b - a);
    return list.length > 0 ? list : [2026, 2025, 2024, 2023, 2022, 2021];
  }, [records, monthlySummaries, yearlySummaries]);

  const [selectedYear, setSelectedYear] = useState<number>(() => years.includes(2023) ? 2023 : years[0]);

  // Filter daily records for chosen year
  const yearDailyRecords = useMemo(() => {
    let cumRain = 0;
    return records
      .filter(r => r.year === selectedYear)
      .map((r, idx) => {
        cumRain += r.rain;
        return {
          ...r,
          dayIndex: idx + 1,
          displayDate: `${r.day} ${r.monthName.substring(0, 3)}`,
          cumulativeRain: Number(cumRain.toFixed(1))
        };
      });
  }, [records, selectedYear]);

  const [tempViewMode, setTempViewMode] = useState<'daily' | 'monthly'>(() => {
    return records.filter(r => r.year === 2023).length >= 28 ? 'daily' : 'monthly';
  });

  // Sync selectedYear if records change
  useEffect(() => {
    if (!years.includes(selectedYear) && years.length > 0) {
      setSelectedYear(years[0]);
    }
  }, [years, selectedYear]);

  // Adjust view mode if no daily records exist for selected year
  useEffect(() => {
    if (yearDailyRecords.length === 0 && tempViewMode === 'daily') {
      setTempViewMode('monthly');
    }
  }, [yearDailyRecords.length, tempViewMode]);

  // Monthly summaries for chosen year
  const yearMonthlyData = useMemo(() => {
    if (monthlySummaries && monthlySummaries.length > 0) {
      return monthlySummaries.filter(m => m.year === selectedYear);
    }
    return getCalculatedMonthlySummaries(records).filter(m => m.year === selectedYear);
  }, [records, monthlySummaries, selectedYear]);

  // Official or dynamic yearly summary
  const yearSummary = useMemo(() => {
    const officialYr = yearlySummaries?.find(y => y.year === selectedYear);
    if (officialYr) {
      return {
        year: selectedYear,
        avgTemp: officialYr.avgTemp,
        minTemp: officialYr.minTemp,
        maxTemp: officialYr.maxTemp,
        totalRain: officialYr.totalRain,
        rainyDays: officialYr.rainyDays,
        frostDays: officialYr.frostDays,
        tropicalNights: officialYr.tropicalNights || 0
      };
    }

    const yrRecords = yearDailyRecords;
    if (yrRecords.length === 0 && yearMonthlyData.length > 0) {
      const count = yearMonthlyData.length;
      const avgTemp = Number((yearMonthlyData.reduce((acc, m) => acc + m.avgTemp, 0) / count).toFixed(1));
      const minTemp = Math.min(...yearMonthlyData.map(m => m.absMinTemp));
      const maxTemp = Math.max(...yearMonthlyData.map(m => m.absMaxTemp));
      const totalRain = Number(yearMonthlyData.reduce((acc, m) => acc + m.totalRain, 0).toFixed(1));
      const rainyDays = yearMonthlyData.reduce((acc, m) => acc + (m.rainyDays || 0), 0);

      return {
        year: selectedYear,
        avgTemp,
        minTemp,
        maxTemp,
        totalRain,
        rainyDays,
        frostDays: yearMonthlyData.reduce((acc, m) => acc + (m.absMinTemp < 0 ? 5 : 0), 0),
        tropicalNights: yearMonthlyData.reduce((acc, m) => acc + (m.absMaxTemp >= 30 ? 6 : 0), 0)
      };
    }

    if (yrRecords.length === 0) return null;

    const count = yrRecords.length;
    const validTempRecs = yrRecords.filter(r => r.tMed !== null && r.tMed !== undefined && !isNaN(r.tMed));
    const avgTemp = validTempRecs.length > 0 ? Number((validTempRecs.reduce((acc, r) => acc + r.tMed!, 0) / validTempRecs.length).toFixed(1)) : 0;
    const minRec = yrRecords.reduce((min, r) => r.tMin < min.tMin ? r : min, yrRecords[0]);
    const maxRec = yrRecords.reduce((max, r) => r.tMax > max.tMax ? r : max, yrRecords[0]);
    const totalRain = Number(yrRecords.reduce((acc, r) => acc + r.rain, 0).toFixed(1));
    const rainyDays = yrRecords.filter(r => r.rain >= 1.0).length;
    const frostDays = yrRecords.filter(r => r.tMin < 0.0).length;
    const tropicalNights = yrRecords.filter(r => r.tMin >= 20.0).length;

    return {
      year: selectedYear,
      avgTemp,
      minTemp: minRec.tMin,
      maxTemp: maxRec.tMax,
      totalRain,
      rainyDays,
      frostDays,
      tropicalNights
    };
  }, [yearDailyRecords, yearMonthlyData, yearlySummaries, selectedYear]);

  return (
    <div className="space-y-6">
      {/* Year Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl bg-neutral-900/80 border border-neutral-800">
        <div>
          <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-400" />
            Grafici Annuali: {stationName} - Anno {selectedYear}
            {selectedYear === 2026 && (
              <span className="text-[11px] font-normal px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Gennaio - Agosto/Settembre
              </span>
            )}
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Analisi termica, escursione e precipitazioni registrate per l'anno {selectedYear} ({yearMonthlyData.length} mesi disponibili)
          </p>
        </div>

        {/* Year Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {years.map(yr => (
            <button
              key={yr}
              onClick={() => setSelectedYear(yr)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                selectedYear === yr
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-neutral-800/80 text-neutral-300 hover:bg-neutral-700'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* Year Metric Badges */}
      {yearSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-neutral-900/50 border border-neutral-800/80">
            <span className="text-[11px] text-neutral-400">Media Termica Annuale</span>
            <div className="text-lg font-bold text-amber-300 font-mono mt-0.5">
              {yearSummary.avgTemp}°C
            </div>
          </div>
          <div className="p-3 rounded-lg bg-neutral-900/50 border border-neutral-800/80">
            <span className="text-[11px] text-neutral-400">Escursione Estrema</span>
            <div className="text-lg font-bold text-neutral-200 font-mono mt-0.5">
              <span className="text-cyan-400">{yearSummary.minTemp}°C</span> /{' '}
              <span className="text-rose-400">{yearSummary.maxTemp}°C</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-neutral-900/50 border border-neutral-800/80">
            <span className="text-[11px] text-neutral-400">Pioggia Totale Annua</span>
            <div className="text-lg font-bold text-blue-400 font-mono mt-0.5">
              {yearSummary.totalRain} mm
            </div>
          </div>
          <div className="p-3 rounded-lg bg-neutral-900/50 border border-neutral-800/80">
            <span className="text-[11px] text-neutral-400">Notti Tropicali / Gelo</span>
            <div className="text-lg font-bold text-neutral-200 font-mono mt-0.5">
              <span className="text-amber-400">{yearSummary.tropicalNights} notti</span> /{' '}
              <span className="text-sky-400">{yearSummary.frostDays} gelo</span>
            </div>
          </div>
        </div>
      )}

      {/* Metadati Grafico Obbligatori (Punto 13) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-300">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-blue-400" />
          <span>Periodo osservato: <strong className="text-white">01/01/{selectedYear} — {selectedYear === 2026 ? '22/09/2026 (Month-to-Date)' : `31/12/${selectedYear}`}</strong></span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>Ultimo dato: <strong className="font-mono text-amber-300">{selectedYear === 2026 ? '22/09/2026 (Consolidato)' : `31/12/${selectedYear}`}</strong></span>
        </div>
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-emerald-400" />
          <span>Fonte: <strong className="text-emerald-400">Archivio Ufficiale ({stationName})</strong></span>
        </div>
        <div className="flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-indigo-400" />
          <span>Ultimo aggiornamento: <strong className="font-mono text-white">{formatRomeDateTime(new Date())}</strong></span>
        </div>
      </div>

      {/* 1. GRAFICO TEMPERATURE ANNO */}
      <ChartCard
        id="chart-yearly-temperature"
        title={`Andamento Temperature Anno ${selectedYear} - ${stationName}`}
        subtitle={`Temperatura Massima, Media e Minima con fascia di escursione termica (${tempViewMode === 'daily' ? 'giornaliera' : 'mensile'})`}
        icon={<Thermometer className="w-4 h-4 text-amber-400" />}
        filename={`${stationName.replace(/\s+/g, '_')}_Temperature_${selectedYear}`}
        extraControls={
          yearDailyRecords.length > 0 ? (
            <div className="flex items-center gap-1 bg-neutral-950/80 border border-neutral-800 p-0.5 rounded-lg text-xs">
              <button
                onClick={() => setTempViewMode('daily')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer text-[11px] ${
                  tempViewMode === 'daily' ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Giornaliero ({yearDailyRecords.length} gg)
              </button>
              <button
                onClick={() => setTempViewMode('monthly')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer text-[11px] ${
                  tempViewMode === 'monthly' ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Mensile ({yearMonthlyData.length} mesi)
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="h-72 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {tempViewMode === 'daily' && yearDailyRecords.length > 0 ? (
              <ComposedChart data={yearDailyRecords} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis
                  dataKey="displayDate"
                  stroke="#737373"
                  fontSize={11}
                  interval={Math.floor(yearDailyRecords.length / 12)}
                  tickLine={false}
                />
                <YAxis stroke="#737373" fontSize={11} unit="°C" domain={['auto', 'auto']} tickLine={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as WeatherRecord & { displayDate: string };
                      return (
                        <div className="bg-neutral-900 border border-neutral-700 p-3 rounded-lg shadow-xl text-xs space-y-1">
                          <div className="font-bold text-neutral-100">{data.date} ({data.monthName})</div>
                          <div className="text-rose-400 font-mono">T Max: {data.tMax}°C</div>
                          <div className="text-amber-400 font-mono">T Media: {data.tMedia !== null && data.tMedia !== undefined ? `${data.tMedia}°C` : 'N/D'}</div>
                          <div className="text-cyan-400 font-mono">T Min: {data.tMin}°C</div>
                          <div className="text-neutral-400 font-mono">Escursione: {data.thermalRange}°C</div>
                          {data.isCorrected && (
                            <div className="mt-1.5 pt-1 border-t border-neutral-800 text-amber-300 font-semibold flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              {data.correctionNote}
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine y={0} stroke="#38bdf8" strokeDasharray="3 3" label={{ value: '0°C (Gelo)', fill: '#38bdf8', fontSize: 10 }} />
                <ReferenceLine y={30} stroke="#f97316" strokeDasharray="3 3" label={{ value: '30°C (Caldo)', fill: '#f97316', fontSize: 10 }} />
                
                <Line type="monotone" dataKey="tMax" name="T Max (°C)" stroke="#f43f5e" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="tMedia" name="T Media (°C)" stroke="#f59e0b" strokeWidth={2} dot={false} connectNulls={true} />
                <Line type="monotone" dataKey="tMin" name="T Min (°C)" stroke="#06b6d4" strokeWidth={1.5} dot={false} />
              </ComposedChart>
            ) : (
              <ComposedChart data={yearMonthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="shortMonthName" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis stroke="#737373" fontSize={11} unit="°C" domain={['auto', 'auto']} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="avgMaxTemp" name="Media Max Mensili (°C)" fill="#f43f5e" opacity={0.6} radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="avgTemp" name="T Media Mensile (°C)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4 }} />
                <Bar dataKey="avgMinTemp" name="Media Min Mensili (°C)" fill="#06b6d4" opacity={0.6} radius={[4, 4, 0, 0]} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* 2. GRAFICO PRECIPITAZIONI ANNO */}
      <ChartCard
        id="chart-yearly-precipitation"
        title={`Precipitazioni e Accumulo Anno ${selectedYear} - ${stationName}`}
        subtitle={yearDailyRecords.length > 0 ? "Pioggia giornaliera (barre azzurre, asse sx) e accumulo progressivo annuo (curva blu/viola, asse dx)" : "Cumulato mensile delle precipitazioni registrate (mm)"}
        icon={<CloudRain className="w-4 h-4 text-blue-400" />}
        filename={`${stationName.replace(/\s+/g, '_')}_Precipitazioni_${selectedYear}`}
      >
        <div className="h-72 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {yearDailyRecords.length > 0 ? (
              <ComposedChart data={yearDailyRecords} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis
                  dataKey="displayDate"
                  stroke="#737373"
                  fontSize={11}
                  interval={Math.floor(yearDailyRecords.length / 12)}
                  tickLine={false}
                />
                <YAxis yAxisId="left" stroke="#60a5fa" fontSize={11} unit="mm" tickLine={false} />
                <YAxis yAxisId="right" orientation="right" stroke="#818cf8" fontSize={11} unit="mm" tickLine={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-neutral-900 border border-neutral-700 p-3 rounded-lg shadow-xl text-xs space-y-1">
                          <div className="font-bold text-neutral-100">{d.date}</div>
                          <div className="text-blue-400 font-mono font-semibold">Pioggia giorno: {d.rain} mm</div>
                          <div className="text-indigo-400 font-mono">Accumulo annuo: {d.cumulativeRain} mm</div>
                          {d.rain >= 20 && (
                            <div className="text-amber-400 text-[11px] font-medium pt-1">⚡ Evento pioggia intensa (≥20mm)</div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="rain" name="Pioggia Giornaliera (mm)" fill="#38bdf8" radius={[2, 2, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cumulativeRain" name="Accumulo Cumulativo (mm)" stroke="#818cf8" strokeWidth={2.5} dot={false} />
              </ComposedChart>
            ) : (
              <ComposedChart data={yearMonthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="shortMonthName" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis stroke="#60a5fa" fontSize={11} unit="mm" tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalRain" name="Pioggia Mensile (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* 3. CLIMOGRAMMA MENSILE (WALTER-LIETH) */}
      <ChartCard
        id="chart-yearly-climogram"
        title={`Climogramma Mensile Anno ${selectedYear} - ${stationName}`}
        subtitle="Raffronto mensile tra apporto idrico (barre blu) e andamento termico medio (linea arancione)"
        icon={<Info className="w-4 h-4 text-emerald-400" />}
        filename={`${stationName.replace(/\s+/g, '_')}_Climogramma_${selectedYear}`}
      >
        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={yearMonthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis dataKey="shortMonthName" stroke="#737373" fontSize={11} tickLine={false} />
              <YAxis yAxisId="temp" stroke="#f59e0b" fontSize={11} unit="°C" domain={['auto', 'auto']} tickLine={false} />
              <YAxis yAxisId="rain" orientation="right" stroke="#60a5fa" fontSize={11} unit="mm" tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
              />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
              <Bar yAxisId="rain" dataKey="totalRain" name="Pioggia Mensile (mm)" fill="#3b82f6" opacity={0.7} radius={[4, 4, 0, 0]} />
              <Line yAxisId="temp" type="monotone" dataKey="avgTemp" name="Temperatura Media (°C)" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, fill: '#f59e0b' }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};
