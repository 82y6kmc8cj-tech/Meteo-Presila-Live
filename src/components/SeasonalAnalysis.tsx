import React, { useState, useMemo } from 'react';
import { WeatherRecord, MonthlySummary, MeteorologicalSeason } from '../types';
import {
  calculateSeasonalSummaries,
  calculateMultiYearSeasonalSummaries,
  SEASONS_CONFIG
} from '../data/seasonalAnalysis';
import { ChartCard } from './ChartCard';
import { SeasonalThermalAnomaliesD3 } from './SeasonalThermalAnomaliesD3';
import {
  ResponsiveContainer,
  LineChart,
  BarChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import {
  Sun,
  CloudSnow,
  Flower2,
  Leaf,
  CloudRain,
  Thermometer,
  Calendar,
  FileSpreadsheet,
  Download,
  Filter,
  Flame,
  Info
} from 'lucide-react';
import { exportToExcel, exportToCSV } from '../utils/exportExcel';

interface SeasonalAnalysisProps {
  records: WeatherRecord[];
  monthlySummaries?: MonthlySummary[];
  stationName?: string;
}

export const SeasonalAnalysis: React.FC<SeasonalAnalysisProps> = ({
  records,
  monthlySummaries,
  stationName
}) => {
  const [selectedSeasonFilter, setSelectedSeasonFilter] = useState<string>('all');
  const [selectedYearFilter, setSelectedYearFilter] = useState<string>('all');

  // Compute seasonal summaries dynamically from records & official monthly summaries
  const seasonalData = useMemo(() => {
    return calculateSeasonalSummaries(records, monthlySummaries);
  }, [records, monthlySummaries]);

  const multiYearData = useMemo(() => {
    return calculateMultiYearSeasonalSummaries(seasonalData);
  }, [seasonalData]);

  // Chart 1: Temperature evolution per season across years
  // Shape: [{ year: 2021, Inverno: 7.8, Primavera: 12.1, Estate: 24.5, Autunno: 15.6 }, ...]
  const tempTrendData = useMemo(() => {
    const years = [2021, 2022, 2023, 2024, 2025, 2026];
    return years.map(yr => {
      const row: any = { year: yr };
      seasonalData
        .filter(s => s.year === yr)
        .forEach(s => {
          row[s.season] = s.avgTemp;
        });
      return row;
    });
  }, [seasonalData]);

  // Chart 2: Rainfall per season across years
  const rainTrendData = useMemo(() => {
    const years = [2021, 2022, 2023, 2024, 2025, 2026];
    return years.map(yr => {
      const row: any = { year: yr };
      seasonalData
        .filter(s => s.year === yr)
        .forEach(s => {
          row[s.season] = s.totalRain;
        });
      return row;
    });
  }, [seasonalData]);

  // Chart 3: Climatological Comparison of the 4 seasons (Multiyear average)
  const multiYearChartData = useMemo(() => {
    return multiYearData.map(m => ({
      season: m.season,
      months: m.months,
      avgTemp: m.avgTemp,
      avgMinTemp: m.avgMinTemp,
      avgMaxTemp: m.avgMaxTemp,
      avgRain: m.avgRain,
      avgFrostDays: m.avgFrostDays,
      avgHotDays: m.avgHotDays,
      avgRainyDays: m.avgRainyDays
    }));
  }, [multiYearData]);

  // Filtered table data
  const filteredTableData = useMemo(() => {
    return seasonalData.filter(item => {
      if (selectedSeasonFilter !== 'all' && item.season !== selectedSeasonFilter) {
        return false;
      }
      if (selectedYearFilter !== 'all' && item.year !== Number(selectedYearFilter)) {
        return false;
      }
      return true;
    });
  }, [seasonalData, selectedSeasonFilter, selectedYearFilter]);

  const seasonIcons: Record<MeteorologicalSeason, React.ReactNode> = {
    Inverno: <CloudSnow className="w-4 h-4 text-sky-400" />,
    Primavera: <Flower2 className="w-4 h-4 text-emerald-400" />,
    Estate: <Sun className="w-4 h-4 text-amber-400" />,
    Autunno: <Leaf className="w-4 h-4 text-orange-400" />
  };

  const seasonColors: Record<MeteorologicalSeason, string> = {
    Inverno: '#38bdf8',
    Primavera: '#10b981',
    Estate: '#f59e0b',
    Autunno: '#f97316'
  };

  return (
    <div className="space-y-6">
      {/* Intro Box */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/80 border border-neutral-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              Analisi Climatica Stagionale di Casole Bruzio (2021 - 2026)
            </h2>
            <p className="text-xs text-neutral-400 mt-1 max-w-3xl leading-relaxed">
              Suddivisione meteorologica standard internazionale in 4 trimestri: <strong>Inverno</strong> (Dicembre-Gennaio-Febbraio), <strong>Primavera</strong> (Marzo-Aprile-Maggio), <strong>Estate</strong> (Giugno-Luglio-Agosto) e <strong>Autunno</strong> (Settembre-Ottobre-Novembre). I valori medi e cumulati sono calcolati matematicamente dai dati giornalieri rilevati a quota ~650 m s.l.m.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                // Export seasonal table to excel
                const rows = filteredTableData.map(s => ({
                  'Anno': s.year,
                  'Stagione': s.season,
                  'Mesi': s.months,
                  'Giorni Osservati': s.daysCount,
                  'T Media (°C)': s.avgTemp,
                  'T Min Media (°C)': s.avgMinTemp,
                  'T Max Media (°C)': s.avgMaxTemp,
                  'T Min Assoluta (°C)': s.absMinTemp,
                  'Data T Min Assoluta': s.absMinTempDate,
                  'T Max Assoluta (°C)': s.absMaxTemp,
                  'Data T Max Assoluta': s.absMaxTempDate,
                  'Escursione Termica Media (°C)': s.avgThermalRange,
                  'Pioggia Totale (mm)': s.totalRain,
                  'Giorni Pioggia (≥1mm)': s.rainyDays,
                  'Giorni Pioggia Intensa (≥20mm)': s.heavyRainDays,
                  'Max Pioggia Giornaliera (mm)': s.maxDailyRain,
                  'Giorni di Gelo (Tmin < 0°C)': s.frostDays,
                  'Giorni Caldi (Tmax ≥ 30°C)': s.hotDays,
                  'Notti Tropicali (Tmin ≥ 20°C)': s.tropicalNights,
                  'Pressione Media (hPa)': s.avgPressure,
                  'Vento Medio (km/h)': s.avgWind
                }));
                const ws = (window as any).XLSX ? (window as any).XLSX.utils.json_to_sheet(rows) : null;
                if (ws) {
                  const wb = (window as any).XLSX.utils.book_new();
                  (window as any).XLSX.utils.book_append_sheet(wb, ws, 'Analisi_Stagionale');
                  (window as any).XLSX.writeFile(wb, 'Casole_Bruzio_Analisi_Stagionale_2021_2026.xlsx');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Esporta Stagioni (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Multi-Year Season Benchmark Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {multiYearData.map(m => {
          const cfg = SEASONS_CONFIG.find(c => c.season === m.season)!;
          return (
            <div
              key={m.season}
              className="p-4 rounded-xl bg-neutral-900/60 border border-neutral-800 relative overflow-hidden space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${seasonColors[m.season]}20`, borderColor: `${seasonColors[m.season]}40` }}
                  >
                    {seasonIcons[m.season]}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100">{m.season}</h3>
                    <span className="text-[10px] text-neutral-400 font-mono">{m.months}</span>
                  </div>
                </div>

                <span
                  className="text-xs px-2 py-0.5 rounded-full font-bold font-mono border"
                  style={{ color: seasonColors[m.season], borderColor: `${seasonColors[m.season]}40`, backgroundColor: `${seasonColors[m.season]}15` }}
                >
                  {m.avgTemp}°C
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
                <div>
                  <span className="text-[10px] text-neutral-400 block">Pioggia Media</span>
                  <span className="font-bold text-blue-400 font-mono">{m.avgRain} mm</span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">Giorni Piovosi</span>
                  <span className="font-bold text-neutral-300 font-mono">{m.avgRainyDays} gg</span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">Range Min / Max</span>
                  <span className="font-mono text-[11px] text-neutral-300">
                    {m.avgMinTemp}° / {m.avgMaxTemp}°
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">
                    {m.season === 'Inverno' ? 'Gelo (<0°C)' : m.season === 'Estate' ? 'Caldo (≥30°C)' : 'Escursione'}
                  </span>
                  <span className="font-bold text-amber-300 font-mono">
                    {m.season === 'Inverno'
                      ? `${m.avgFrostDays} gg`
                      : m.season === 'Estate'
                      ? `${m.avgHotDays} gg`
                      : `${(m.avgMaxTemp - m.avgMinTemp).toFixed(1)}°C`}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-neutral-400 leading-tight pt-1 border-t border-neutral-800/60">
                {m.highestSeasonTempYear > 0 ? (
                  <>
                    <span className="text-neutral-300 font-medium">Estremi 6 anni:</span> più calda nel <strong>{m.highestSeasonTempYear}</strong> ({m.highestSeasonTemp}°C), più piovosa nel <strong>{m.wettestSeasonYear}</strong> ({m.wettestSeasonRain} mm).
                  </>
                ) : (
                  <span className="text-neutral-500 italic">Dati storici stagionali non presenti nell'archivio</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* SEZIONE D3.JS: Trend Multiennale delle Anomalie Termiche Stagionali rispetto alla media 2021-2026 */}
      <SeasonalThermalAnomaliesD3 records={records} />

      {/* CHART 1: Temperature trend per season */}
      <ChartCard
        id="chart-seasonal-temp-trend"
        title="Andamento della Temperatura Media per Stagione (2021 - 2026)"
        subtitle="Confronto dell'evoluzione termica trimestrale nei 6 anni a Casole Bruzio: Inverno (celeste), Primavera (verde), Estate (giallo), Autunno (arancione)"
        icon={<Thermometer className="w-4 h-4 text-amber-400" />}
        filename="Casole_Bruzio_Temperature_Stagionali_2021_2026"
      >
        <div className="h-72 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tempTrendData} margin={{ top: 10, right: 15, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis dataKey="year" stroke="#737373" fontSize={11} tickLine={false} />
              <YAxis stroke="#737373" fontSize={11} unit="°C" domain={['auto', 'auto']} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                formatter={(val: any, name: any) => [`${val} °C`, `Stagione ${name}`]}
              />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
              <ReferenceLine y={0} stroke="#38bdf8" strokeDasharray="3 3" />

              <Line type="monotone" dataKey="Inverno" name="Inverno (DJF)" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 4, fill: '#38bdf8' }} />
              <Line type="monotone" dataKey="Primavera" name="Primavera (MAM)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: '#10b981' }} />
              <Line type="monotone" dataKey="Estate" name="Estate (JJA)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4, fill: '#f59e0b' }} />
              <Line type="monotone" dataKey="Autunno" name="Autunno (SON)" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4, fill: '#f97316' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* CHART 2: Precipitation per season */}
      <ChartCard
        id="chart-seasonal-rain-trend"
        title="Precipitazioni Cumulate per Stagione (mm) dal 2021 al 2026"
        subtitle="Apporto idrico trimestrale: evidenza dell'alternanza tra il periodo piovoso (Inverno e Autunno) e il deficit estivo mediterraneo/montano"
        icon={<CloudRain className="w-4 h-4 text-blue-400" />}
        filename="Casole_Bruzio_Precipitazioni_Stagionali_2021_2026"
      >
        <div className="h-72 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rainTrendData} margin={{ top: 10, right: 15, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis dataKey="year" stroke="#737373" fontSize={11} tickLine={false} />
              <YAxis stroke="#737373" fontSize={11} unit="mm" tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                formatter={(val: any, name: any) => [`${val} mm`, `Pioggia ${name}`]}
              />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Inverno" name="Inverno" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Primavera" name="Primavera" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Estate" name="Estate" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Autunno" name="Autunno" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* 2 Side-by-side charts: Multiyear Season Profiling */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* CHART 3: Multiyear season average temperature */}
        <ChartCard
          id="chart-seasonal-climatology-temp"
          title="Profilo Climatologico Medio: Temperature (°C)"
          subtitle="Medie di riferimento sestennali (2021-2026) di Massime, Medie e Minime per ciascuna stagione"
          icon={<Thermometer className="w-4 h-4 text-emerald-400" />}
          filename="Casole_Bruzio_Profilo_Temperature_Stagionali"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={multiYearChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="season" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis stroke="#737373" fontSize={11} unit="°C" domain={[0, 35]} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="avgMaxTemp" name="Media Massime (°C)" fill="#f43f5e" opacity={0.8} radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgTemp" name="Temperatura Media (°C)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgMinTemp" name="Media Minime (°C)" fill="#06b6d4" opacity={0.8} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* CHART 4: Multiyear season rainfall vs rainy days */}
        <ChartCard
          id="chart-seasonal-climatology-rain"
          title="Profilo Idrologico Medio: Pioggia e Giorni Bagnati"
          subtitle="Distribuzione media delle precipitazioni (mm, asse sx) e giorni piovosi (gg, asse dx)"
          icon={<CloudRain className="w-4 h-4 text-blue-400" />}
          filename="Casole_Bruzio_Profilo_Idrologico_Stagionale"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={multiYearChartData} margin={{ top: 10, right: 15, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="season" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis yAxisId="rain" stroke="#3b82f6" fontSize={11} unit="mm" tickLine={false} />
                <YAxis yAxisId="days" orientation="right" stroke="#10b981" fontSize={11} unit="gg" tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px' }} />
                <Bar yAxisId="rain" dataKey="avgRain" name="Pioggia Media (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="days" dataKey="avgRainyDays" name="Giorni di Pioggia (gg)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Comprehensive Seasonal Data Table */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-200 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" />
              Tabella Completa delle Stagioni Meteorologiche (2021 - 2026)
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Valori termici medi ed estremi, escursione, apporto pluviometrico e giorni caratteristici per ogni trimestre
            </p>
          </div>

          {/* Table Filters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-neutral-400">
              <Filter className="w-3.5 h-3.5" />
              <span>Filtra:</span>
            </div>

            <select
              value={selectedSeasonFilter}
              onChange={e => setSelectedSeasonFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Tutte le Stagioni</option>
              <option value="Inverno">Inverno (DJF)</option>
              <option value="Primavera">Primavera (MAM)</option>
              <option value="Estate">Estate (JJA)</option>
              <option value="Autunno">Autunno (SON)</option>
            </select>

            <select
              value={selectedYearFilter}
              onChange={e => setSelectedYearFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Tutti gli Anni</option>
              {[2021, 2022, 2023, 2024, 2025, 2026].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Table Container */}
        <div className="overflow-x-auto rounded-lg border border-neutral-800">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-neutral-900 border-b border-neutral-800 text-neutral-400 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Anno / Stagione</th>
                <th className="py-2.5 px-3">Mesi Compresi</th>
                <th className="py-2.5 px-3 text-right">Giorni</th>
                <th className="py-2.5 px-3 text-right">T Media</th>
                <th className="py-2.5 px-3 text-right">T Min / Max Media</th>
                <th className="py-2.5 px-3 text-right">Record Freddo</th>
                <th className="py-2.5 px-3 text-right">Record Caldo</th>
                <th className="py-2.5 px-3 text-right">Escursione</th>
                <th className="py-2.5 px-3 text-right">Pioggia Totale</th>
                <th className="py-2.5 px-3 text-right">Giorni Pioggia</th>
                <th className="py-2.5 px-3 text-right">Giorni Gelo / Caldi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-mono">
              {filteredTableData.map(s => {
                const seasonBadgeClass =
                  s.season === 'Inverno'
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                    : s.season === 'Primavera'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : s.season === 'Estate'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-orange-500/20 text-orange-300 border-orange-500/30';

                return (
                  <tr key={s.seasonKey} className="hover:bg-neutral-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-sans font-medium text-neutral-200">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-100">{s.year}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border flex items-center gap-1 ${seasonBadgeClass}`}>
                          {seasonIcons[s.season]}
                          {s.season}
                        </span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 font-sans text-neutral-400">
                      {s.season === 'Inverno' ? 'Dic - Gen - Feb' : s.season === 'Primavera' ? 'Mar - Apr - Mag' : s.season === 'Estate' ? 'Giu - Lug - Ago' : 'Set - Ott - Nov'}
                    </td>

                    <td className="py-2.5 px-3 text-right text-neutral-400">
                      {s.daysCount} gg
                    </td>

                    {/* T Media */}
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-amber-400 font-bold">{s.avgTemp.toFixed(1)}°C</span>
                    </td>

                    {/* T Min / Max Media */}
                    <td className="py-2.5 px-3 text-right text-neutral-300">
                      <span className="text-cyan-400">{s.avgMinTemp.toFixed(1)}°</span> /{' '}
                      <span className="text-rose-400">{s.avgMaxTemp.toFixed(1)}°</span>
                    </td>

                    {/* Record Freddo */}
                    <td className="py-2.5 px-3 text-right" title={`Data: ${s.absMinTempDate}`}>
                      <span className={s.absMinTemp < 0 ? 'text-sky-400 font-bold' : 'text-neutral-300'}>
                        {s.absMinTemp}°C
                      </span>
                    </td>

                    {/* Record Caldo */}
                    <td className="py-2.5 px-3 text-right" title={`Data: ${s.absMaxTempDate}`}>
                      <span className={s.absMaxTemp >= 35 ? 'text-rose-400 font-bold' : s.absMaxTemp >= 30 ? 'text-amber-400' : 'text-neutral-300'}>
                        {s.absMaxTemp}°C
                      </span>
                    </td>

                    {/* Escursione */}
                    <td className="py-2.5 px-3 text-right text-neutral-400">
                      {s.avgThermalRange.toFixed(1)}°C
                    </td>

                    {/* Pioggia Totale */}
                    <td className="py-2.5 px-3 text-right font-bold text-blue-400">
                      {s.totalRain} mm
                    </td>

                    {/* Giorni Pioggia */}
                    <td className="py-2.5 px-3 text-right text-neutral-300">
                      {s.rainyDays} gg <span className="text-[10px] text-neutral-500">({s.heavyRainDays} forti)</span>
                    </td>

                    {/* Gelo / Caldi */}
                    <td className="py-2.5 px-3 text-right text-neutral-300">
                      {s.season === 'Inverno' ? (
                        <span className="text-sky-400 font-medium">{s.frostDays} gg gelo</span>
                      ) : s.season === 'Estate' ? (
                        <span className="text-amber-400 font-medium">{s.hotDays} gg caldi</span>
                      ) : (
                        <span className="text-neutral-500">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
