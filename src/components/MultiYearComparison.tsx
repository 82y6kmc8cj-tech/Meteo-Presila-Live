import React, { useState } from 'react';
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
  CartesianGrid
} from 'recharts';
import { getMultiYearMonthlyComparison } from '../data/weatherDataset';
import { HISTORICAL_YEARLY_SUMMARIES } from '../data/stationYearsSummary';
import { MultiYearMonthlyComparison, YearlySummary } from '../types';
import { GitCompare, Flame, Snowflake, TrendingUp, BarChart2 } from 'lucide-react';
import { ChartCard } from './ChartCard';

interface MultiYearComparisonProps {
  comparisonData?: MultiYearMonthlyComparison[];
  yearlySummaries?: YearlySummary[];
  stationName?: string;
}

export const MultiYearComparison: React.FC<MultiYearComparisonProps> = ({
  comparisonData: customComparisonData,
  yearlySummaries = HISTORICAL_YEARLY_SUMMARIES,
  stationName = 'Casole Bruzio'
}) => {
  const [metricMode, setMetricMode] = useState<'avg' | 'max' | 'min' | 'rain'>('avg');
  const [activeYears, setActiveYears] = useState<{ [year: number]: boolean }>({
    2021: true,
    2022: true,
    2023: true,
    2024: true,
    2025: true,
    2026: true
  });

  const comparisonData = customComparisonData || getMultiYearMonthlyComparison();

  const toggleYear = (y: number) => {
    setActiveYears(prev => ({ ...prev, [y]: !prev[y] }));
  };

  const yearColors: { [key: number]: string } = {
    2021: '#10b981', // emerald
    2022: '#0ea5e9', // sky blue
    2023: '#ef4444', // red (exceptional heat)
    2024: '#f59e0b', // amber
    2025: '#8b5cf6', // violet
    2026: '#ec4899'  // pink
  };

  // Pre-formatted comparison chart data based on active metric
  const formattedData = comparisonData.map(item => {
    const row: Record<string, string | number | null> = {
      month: item.month,
      shortName: item.shortName,
      monthName: item.monthName
    };

    [2021, 2022, 2023, 2024, 2025, 2026].forEach(yr => {
      let val: number | undefined = undefined;
      if (metricMode === 'avg') val = item[String(yr)] as number | undefined;
      if (metricMode === 'max') val = item[`${yr}_Max`] as number | undefined;
      if (metricMode === 'min') val = item[`${yr}_Min`] as number | undefined;
      if (metricMode === 'rain') val = item[`${yr}_Rain`] as number | undefined;
      row[String(yr)] = (val !== undefined && val !== null) ? val : null;
    });

    return row;
  });

  return (
    <div className="space-y-6">
      {/* Overview Intro */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/80 border border-neutral-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-blue-400" />
              Relazione e Confronto Multianno delle Temperature (2021 - 2026)
            </h2>
            <p className="text-xs text-neutral-400 mt-1">
              Confronto diretto dell'andamento termico mensile fra tutti gli anni osservati a Casole Bruzio (CS)
            </p>
          </div>

          {/* Metric Selector */}
          <div className="flex flex-wrap items-center gap-1.5 bg-neutral-800 p-1 rounded-lg text-xs">
            <button
              onClick={() => setMetricMode('avg')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                metricMode === 'avg' ? 'bg-blue-600 text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              T Media Mensile
            </button>
            <button
              onClick={() => setMetricMode('max')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                metricMode === 'max' ? 'bg-rose-600 text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              T Massime Assolute
            </button>
            <button
              onClick={() => setMetricMode('min')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                metricMode === 'min' ? 'bg-cyan-600 text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              T Minime Assolute
            </button>
            <button
              onClick={() => setMetricMode('rain')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                metricMode === 'rain' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Precipitazioni
            </button>
          </div>
        </div>

        {/* Year Toggles */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-neutral-800 text-xs">
          <span className="text-neutral-400 font-medium">Attiva/Disattiva anni:</span>
          {[2021, 2022, 2023, 2024, 2025, 2026].map(y => (
            <button
              key={y}
              onClick={() => toggleYear(y)}
              className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 border transition-all cursor-pointer ${
                activeYears[y]
                  ? 'bg-neutral-800 border-neutral-600 text-white font-semibold'
                  : 'bg-neutral-900 border-neutral-800 text-neutral-500 opacity-60'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: yearColors[y] }}
              />
              <span>{y}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Primary Comparative Line Chart */}
      <ChartCard
        id="chart-multiyear-curve"
        title={`Sovrapposizione Curva ${metricMode === 'avg' ? 'Temperatura Media' : metricMode === 'max' ? 'Massime Assolute' : metricMode === 'min' ? 'Minime Assolute' : 'Precipitazioni'} (Gen - Dic)`}
        subtitle="Tutti i 6 anni sovrapposti sui 12 mesi per rilevare anomalie termiche stagionali ed eventi estremi"
        icon={<TrendingUp className="w-4 h-4 text-amber-400" />}
        filename={`Casole_Bruzio_Confronto_Curva_${metricMode}`}
      >
        <div className="h-80 sm:h-96 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={formattedData} margin={{ top: 10, right: 15, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
              <XAxis dataKey="shortName" stroke="#737373" fontSize={11} tickLine={false} />
              <YAxis
                stroke="#737373"
                fontSize={11}
                unit={metricMode === 'rain' ? 'mm' : '°C'}
                domain={['auto', 'auto']}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-neutral-900 border border-neutral-700 p-3.5 rounded-lg shadow-xl text-xs space-y-1.5 min-w-[170px]">
                        <div className="font-bold text-neutral-100 border-b border-neutral-800 pb-1">
                          Mese: {label}
                        </div>
                        {payload.map((p: any) => (
                          <div key={p.name} className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                              <span className="text-neutral-300">Anno {p.name}:</span>
                            </span>
                            <span className="font-mono font-bold" style={{ color: p.color }}>
                              {p.value} {metricMode === 'rain' ? 'mm' : '°C'}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />

              {[2021, 2022, 2023, 2024, 2025, 2026].map(y => {
                if (!activeYears[y]) return null;
                return (
                  <Line
                    key={y}
                    type="monotone"
                    dataKey={String(y)}
                    name={`Anno ${y}`}
                    stroke={yearColors[y]}
                    strokeWidth={y === 2023 ? 3 : 2}
                    connectNulls={false}
                    dot={{ r: 3, fill: yearColors[y] }}
                    activeDot={{ r: 6 }}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Highlight Note */}
        <div className="mt-4 p-3 rounded-lg bg-amber-950/20 border border-amber-500/30 text-xs text-amber-300/90 flex items-start gap-2.5">
          <Flame className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-rose-300">Evidenza Climatica {stationName}:</span>{' '}
            {stationName.toLowerCase().includes('celico') ? (
              <>Agosto 2021 e 2026 hanno fatto registrare le medie estive più elevate (25.8°C - 26.5°C) con un picco assoluto di 36.7°C ad Agosto 2026. Il record assoluto di freddo del periodo 2021-2026 è di -4.5°C (Gennaio 2026, con -7.5°C nello storico Gennaio 2017). Il mese più piovoso è stato Febbraio 2026 con 367.7 mm.</>
            ) : (
              <>Luglio 2023 ha fatto registrare la media mensile più alta dell'intero periodo (26.5°C) con un picco storico di 39.3°C il 24 luglio. Il mese più freddo è stato Gennaio 2022 (media 5.5°C, minima -2.8°C), mentre il record assoluto di freddo è di -3.8°C (7 Febbraio 2023). Mese più piovoso: Maggio 2023 (624.6 mm).</>
            )}
          </div>
        </div>
      </ChartCard>

      {/* Annual Summary Comparison (Bars) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* T Media Annuale Bar Chart */}
        <ChartCard
          id="chart-multiyear-avg-temp"
          title={`Confronto Temperatura Media Annuale - ${stationName} (°C)`}
          subtitle="Evoluzione della media termica annua calcolata con esattezza aritmetica"
          icon={<BarChart2 className="w-4 h-4 text-emerald-400" />}
          filename={`${stationName.replace(/\s+/g, '_')}_Temperature_Medie_Annue`}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlySummaries} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="year" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis stroke="#737373" fontSize={11} unit="°C" domain={['auto', 'auto']} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="avgTemp" name="T Media Annuale (°C)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Precipitazioni Annuali Bar Chart */}
        <ChartCard
          id="chart-multiyear-rain"
          title={`Confronto Precipitazioni Totali Annue - ${stationName} (mm)`}
          subtitle={`Cumulato annuo di pioggia registrato (${yearlySummaries.map(y => y.year).filter((v, i, a) => a.indexOf(v) === i).join(', ')})`}
          icon={<Snowflake className="w-4 h-4 text-blue-400" />}
          filename={`${stationName.replace(/\s+/g, '_')}_Precipitazioni_Totali_Annue`}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlySummaries} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                <XAxis dataKey="year" stroke="#737373" fontSize={11} tickLine={false} />
                <YAxis stroke="#737373" fontSize={11} unit="mm" tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="totalRain" name="Pioggia Annua (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Monthly Heat Matrix */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/60 border border-neutral-800 overflow-x-auto">
        <h3 className="text-sm font-bold text-neutral-200 mb-1">
          Matrice Termica Mensile {stationName} 2021 - 2026 (°C)
        </h3>
        <p className="text-xs text-neutral-400 mb-3">
          Valori medi mensili rilevati dalla stazione e verificati per l'intero sestennio
        </p>

        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-800 text-neutral-400">
              <th className="py-2 px-3 font-semibold">Mese</th>
              <th className="py-2 px-3 font-semibold text-right">2021</th>
              <th className="py-2 px-3 font-semibold text-right">2022</th>
              <th className="py-2 px-3 font-semibold text-right">2023</th>
              <th className="py-2 px-3 font-semibold text-right">2024</th>
              <th className="py-2 px-3 font-semibold text-right">2025</th>
              <th className="py-2 px-3 font-semibold text-right">2026</th>
              <th className="py-2 px-3 font-semibold text-right text-amber-400">Media Periodo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/60 font-mono">
            {comparisonData.map(row => {
              const yearsList = [2021, 2022, 2023, 2024, 2025, 2026];
              const validVals = yearsList
                .map(y => row[String(y)])
                .filter(v => typeof v === 'number' && !isNaN(v as number)) as number[];
              const mAvg = validVals.length > 0
                ? (validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(1)
                : '-';

              return (
                <tr key={row.month} className="hover:bg-neutral-800/30 transition-colors">
                  <td className="py-2 px-3 font-sans font-medium text-neutral-200">{row.monthName}</td>
                  <td className="py-2 px-3 text-right text-emerald-400">
                    {row['2021'] !== undefined && row['2021'] !== null ? `${row['2021']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-sky-400">
                    {row['2022'] !== undefined && row['2022'] !== null ? `${row['2022']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-rose-400 font-bold">
                    {row['2023'] !== undefined && row['2023'] !== null ? `${row['2023']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-amber-400">
                    {row['2024'] !== undefined && row['2024'] !== null ? `${row['2024']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-violet-400">
                    {row['2025'] !== undefined && row['2025'] !== null ? `${row['2025']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-pink-400">
                    {row['2026'] !== undefined && row['2026'] !== null ? `${row['2026']}°` : <span className="text-neutral-600 font-sans italic text-[11px]">N/D</span>}
                  </td>
                  <td className="py-2 px-3 text-right text-amber-300 font-bold">{mAvg}°C</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
