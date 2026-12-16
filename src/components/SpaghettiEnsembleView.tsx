import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import {
  GitBranch,
  RefreshCw,
  Clock,
  Calendar,
  CloudRain,
  Thermometer,
  Info,
  Layers,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Compass,
  AlertTriangle,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { fetchSpaghettiEnsemble, EnsembleSpaghettiResponse, EnsembleSeriesPoint } from '../services/ensembleSpaghettiService';

const SPAGHETTI_COLORS = [
  '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fb7185',
  '#f87171', '#fb923c', '#fbbf24', '#a3e635', '#4ade80',
  '#34d399', '#2dd4bf', '#22d3ee', '#60a5fa', '#a78bfa',
  '#e879f9', '#fb7185', '#fca5a5', '#fdba74', '#fde047',
  '#bef264', '#86efac', '#6ee7b7', '#5eead4', '#67e8f9',
  '#93c5fd', '#c4b5fd', '#f0abfc', '#fda4af', '#fecaca',
  '#fed7aa', '#fef08a', '#d9f99d', '#bbf7d0', '#99f6e4'
];

export const SpaghettiEnsembleView: React.FC = () => {
  const [model, setModel] = useState<'gfs' | 'ecmwf'>('gfs');
  const [data, setData] = useState<EnsembleSpaghettiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [parameter, setParameter] = useState<'850' | '2m'>('850');
  const [highlightedMember, setHighlightedMember] = useState<string | null>(null);
  const [showClima, setShowClima] = useState<boolean>(true);
  const [showMean, setShowMean] = useState<boolean>(true);
  const [selectedHorizon, setSelectedHorizon] = useState<'all' | '7days' | '10days'>('all');

  const loadData = async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSpaghettiEnsemble(model, force);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Errore nel caricamento degli spaghetti ensemble.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [model]);

  // Filtra l'orizzonte temporale
  const filteredSeries = useMemo(() => {
    if (!data || !data.series) return [];
    if (selectedHorizon === '7days') {
      return data.series.slice(0, 24 * 7);
    }
    if (selectedHorizon === '10days') {
      return data.series.slice(0, 24 * 10);
    }
    return data.series;
  }, [data, selectedHorizon]);

  // Aggrega per giorno per la tabella riepilogativa
  const dailySummary = useMemo(() => {
    if (!filteredSeries || filteredSeries.length === 0) return [];
    const map = new Map<string, EnsembleSeriesPoint[]>();
    filteredSeries.forEach(p => {
      const dayKey = p.time.split('T')[0];
      if (!map.has(dayKey)) map.set(dayKey, []);
      map.get(dayKey)!.push(p);
    });

    return Array.from(map.entries()).map(([dateStr, points]) => {
      const valid850 = points.map(p => p.mean850).filter(v => v !== null) as number[];
      const avg850 = valid850.length > 0 ? Number((valid850.reduce((a, b) => a + b, 0) / valid850.length).toFixed(1)) : 0;
      const minPoints = points.map(p => p.min850).filter(v => v !== null) as number[];
      const maxPoints = points.map(p => p.max850).filter(v => v !== null) as number[];
      const min850 = minPoints.length > 0 ? Math.min(...minPoints) : 0;
      const max850 = maxPoints.length > 0 ? Math.max(...maxPoints) : 0;
      const spread = Number((max850 - min850).toFixed(1));

      const rainSum = points.reduce((acc, p) => acc + (p.meanRain || 0), 0);
      const maxPop = Math.max(...points.map(p => p.popPercent || 0));

      const d = new Date(dateStr);
      const dayName = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });

      // Indice di affidabilità
      let uncertainty: 'Alta affidabilità' | 'Moderata' | 'Alta incertezza' = 'Alta affidabilità';
      if (spread > 7.0) uncertainty = 'Alta incertezza';
      else if (spread > 4.0) uncertainty = 'Moderata';

      return {
        dateStr,
        dayName,
        avg850,
        min850,
        max850,
        spread,
        rainSum: Number(rainSum.toFixed(1)),
        maxPop,
        uncertainty
      };
    });
  }, [filteredSeries]);

  const activeMemberKeys = useMemo(() => {
    if (!data) return [];
    return parameter === '850' ? data.memberKeys.temp850 : data.memberKeys.temp2m;
  }, [data, parameter]);

  // Calcolo delle etichette asse X a bassa densità: una data ogni 2 o 3 giorni (evita sovrapposizioni)
  const ensembleDateTicks = useMemo(() => {
    if (!filteredSeries || filteredSeries.length === 0) return [];
    // 24 punti = 1 giorno. Se orizzonte <= 7 gg (168h) -> ogni 2 giorni (48h). Se > 7 gg -> ogni 3 giorni (72h)
    const stepHours = filteredSeries.length <= 168 ? 48 : 72;
    const ticks: string[] = [];
    for (let i = 0; i < filteredSeries.length; i += stepHours) {
      if (filteredSeries[i]?.displayTime) {
        ticks.push(filteredSeries[i].displayTime);
      }
    }
    return ticks;
  }, [filteredSeries]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-56 h-56 bg-gradient-to-br from-blue-600/10 to-indigo-600/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400 tracking-wider uppercase mb-1">
              <GitBranch className="w-4 h-4 text-blue-400" />
              <span>Modelli Matematici Ensemble a Scenari Multipli</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-neutral-100 tracking-tight flex flex-wrap items-center gap-2">
              Spaghetti Meteo Celico (CS)
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-semibold">
                Quota 820 m s.l.m.
              </span>
            </h2>
            <p className="text-xs text-neutral-400 mt-1 max-w-2xl">
              Evoluzione probabilistica a 31 scenari (GFS) e 51 scenari (ECMWF) aggiornata ogni 6 ore per la Presila Cosentina.
              Ogni spaghetto rappresenta una simulazione fisica dell'atmosfera calcolata con perturbazione delle condizioni iniziali.
            </p>
          </div>

          {/* Model Switcher & Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-neutral-950 p-1 rounded-xl border border-neutral-800 flex items-center gap-1">
              <button
                onClick={() => setModel('gfs')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  model === 'gfs'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                GFS Ensemble (31 membri)
              </button>
              <button
                onClick={() => setModel('ecmwf')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  model === 'ecmwf'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                ECMWF Ensemble (51 membri)
              </button>
            </div>

            <button
              onClick={() => loadData(true)}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              title="Forza l'aggiornamento dell'ultimo Run modellistico da Open-Meteo"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-400' : ''}`} />
              <span>Aggiorna Run</span>
            </button>
          </div>
        </div>

        {/* Status Bar */}
        {data && (
          <div className="mt-4 pt-4 border-t border-neutral-800/80 flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-neutral-400">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Run Attivo:</span>
              <strong className="text-emerald-300 font-mono font-bold">{data.runInfo.activeRun}</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              <span>Prossimo Run:</span>
              <strong className="text-amber-300">{data.runInfo.nextRun}</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span>Membri elaborati:</span>
              <strong className="text-neutral-200">{data.totalMembers} scenari perturbati</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-400" />
              <span>Orizzonte:</span>
              <strong className="text-neutral-200">{data.forecastDays} giorni</strong>
            </div>
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Interactive Controls Bar */}
      <div className="p-4 rounded-xl bg-neutral-900/60 border border-neutral-800 flex flex-wrap items-center justify-between gap-3">
        {/* Parametro 850hPa vs 2m */}
        <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-neutral-800">
          <button
            onClick={() => setParameter('850')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              parameter === '850'
                ? 'bg-amber-500 text-neutral-950 shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            T 850 hPa (~1500m)
          </button>
          <button
            onClick={() => setParameter('2m')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              parameter === '2m'
                ? 'bg-amber-500 text-neutral-950 shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            T al Suolo 2m (Celico 820m)
          </button>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => setShowMean(!showMean)}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
              showMean
                ? 'bg-white/10 text-white border-white/30'
                : 'text-neutral-500 border-neutral-800 hover:text-neutral-300'
            }`}
          >
            Media Ensemble (Linea Bianca)
          </button>

          {parameter === '850' && (
            <button
              onClick={() => setShowClima(!showClima)}
              className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                showClima
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : 'text-neutral-500 border-neutral-800 hover:text-neutral-300'
              }`}
            >
              Climatologia 1991-2020 (Tratteggiata)
            </button>
          )}

          {/* Orizzonte */}
          <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-neutral-800 ml-2">
            <button
              onClick={() => setSelectedHorizon('7days')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                selectedHorizon === '7days' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              7 gg
            </button>
            <button
              onClick={() => setSelectedHorizon('10days')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                selectedHorizon === '10days' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              10 gg
            </button>
            <button
              onClick={() => setSelectedHorizon('all')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                selectedHorizon === 'all' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Tutto ({data?.forecastDays || 16} gg)
            </button>
          </div>
        </div>
      </div>

      {/* Main Diagram Panel */}
      <div className="p-4 sm:p-6 rounded-2xl bg-neutral-900/80 border border-neutral-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-amber-400" />
              <span>
                {parameter === '850'
                  ? 'Spaghetti Termici a 850 hPa (~1500m) - Celico'
                  : 'Spaghetti Termici al Suolo 2m (820 m s.l.m.) - Celico'}
              </span>
            </h3>
            <p className="text-[11px] text-neutral-400">
              {parameter === '850'
                ? 'La temperatura a 850 hPa consente di analizzare l\'arrivo di masse d\'aria senza l\'influenza dell\'inversione o dell\'irraggiamento notturno'
                : 'Stima termica per il centro abitato di Celico e la dorsale presilana cosentina'}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1 text-white font-semibold">
              <span className="w-3 h-1 bg-white rounded-full" />
              Media ENS
            </span>
            <span className="flex items-center gap-1 text-sky-400">
              <span className="w-3 h-1 bg-sky-400 rounded-full" />
              Run Ufficiale
            </span>
            {parameter === '850' && (
              <span className="flex items-center gap-1 text-rose-400">
                <span className="w-3 h-0.5 border-b border-dashed border-rose-400" />
                Clima 91-20
              </span>
            )}
          </div>
        </div>

        {/* Interactive Temperature Chart */}
        <div className="h-80 sm:h-96 w-full">
          {loading ? (
            <div className="h-full w-full flex flex-col items-center justify-center text-neutral-400 gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-400" />
              <span className="text-xs">Elaborazione ensemble probabilistico in corso...</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredSeries} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                <XAxis
                  dataKey="displayTime"
                  stroke="#737373"
                  tick={{ fontSize: 10 }}
                  ticks={ensembleDateTicks.length > 0 ? ensembleDateTicks : undefined}
                  tickFormatter={(val: string) => {
                    const parts = val.split(' ');
                    return parts[0].replace(',', '');
                  }}
                  interval={0}
                />
                <YAxis
                  stroke="#737373"
                  tick={{ fontSize: 10 }}
                  unit="°C"
                  domain={['auto', 'auto']}
                />
                <Tooltip content={<CustomSpaghettiTooltip parameter={parameter} />} />

                {/* Linea dello Zero Termico */}
                <ReferenceLine y={0} stroke="#38bdf8" strokeDasharray="4 4" label={{ value: '0°C (Gelo/Neve)', fill: '#38bdf8', fontSize: 10, position: 'insideTopLeft' }} />

                {/* Linea Clima 1991-2020 */}
                {parameter === '850' && showClima && (
                  <Line
                    type="monotone"
                    dataKey="clima850"
                    name="Climatologia 1991-2020"
                    stroke="#f43f5e"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}

                {/* I singoli membri spaghetti (31 GFS o 51 ECMWF) */}
                {activeMemberKeys.map((memberKey, idx) => {
                  const isHighlighted = highlightedMember === memberKey;
                  const isDeterministic = memberKey.endsWith('temperature_850hPa') || memberKey === 'temperature_850hPa' || memberKey.endsWith('temperature_2m') || memberKey === 'temperature_2m';
                  const color = isDeterministic ? '#38bdf8' : SPAGHETTI_COLORS[idx % SPAGHETTI_COLORS.length];
                  const strokeOpacity = highlightedMember
                    ? (isHighlighted ? 1 : 0.08)
                    : (isDeterministic ? 0.95 : 0.38);
                  const strokeWidth = isHighlighted ? 2.5 : (isDeterministic ? 2.0 : 1.0);

                  return (
                    <Line
                      key={memberKey}
                      type="monotone"
                      dataKey={memberKey}
                      stroke={color}
                      strokeWidth={strokeWidth}
                      strokeOpacity={strokeOpacity}
                      dot={false}
                      isAnimationActive={false}
                      onMouseEnter={() => setHighlightedMember(memberKey)}
                      onMouseLeave={() => setHighlightedMember(null)}
                    />
                  );
                })}

                {/* Media Ensemble (Linea evidenziata bianca spessa) */}
                {showMean && (
                  <Line
                    type="monotone"
                    dataKey={parameter === '850' ? 'mean850' : 'mean2m'}
                    name="Media Ensemble"
                    stroke="#ffffff"
                    strokeWidth={3.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Lower Diagram: Precipitation Spikes & Probability */}
        <div className="pt-4 border-t border-neutral-800/80">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-neutral-200 flex items-center gap-1.5">
              <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
              <span>Precipitazioni Orarie Previste (mm) & Probabilità (%)</span>
            </span>
            <span className="text-[11px] text-neutral-400">Spighe di pioggia per ciascun membro ensemble</span>
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredSeries} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                <XAxis
                  dataKey="displayTime"
                  stroke="#737373"
                  tick={{ fontSize: 9 }}
                  ticks={ensembleDateTicks.length > 0 ? ensembleDateTicks : undefined}
                  tickFormatter={(val: string) => {
                    const parts = val.split(' ');
                    return parts[0].replace(',', '');
                  }}
                  interval={0}
                />
                <YAxis
                  stroke="#737373"
                  tick={{ fontSize: 9 }}
                  unit="mm"
                  domain={[0, 'auto']}
                />
                <Tooltip content={<CustomRainTooltip />} />
                <Bar dataKey="meanRain" fill="#06b6d4" opacity={0.85} radius={[2, 2, 0, 0]} name="Pioggia Media (mm)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Day-by-Day Forecast Cluster Table */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/60 border border-neutral-800 overflow-x-auto">
        <h3 className="text-sm font-bold text-neutral-200 mb-1 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-400" />
          <span>Tabella Sintetica per Giorno - Cluster Previsionali Celico</span>
        </h3>
        <p className="text-xs text-neutral-400 mb-3">
          Spread termico ed incertezza calcolata sull'insieme dei membri {model.toUpperCase()}
        </p>

        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-800 text-neutral-400">
              <th className="py-2.5 px-3 font-semibold">Giorno</th>
              <th className="py-2.5 px-3 font-semibold text-right">T 850 Media</th>
              <th className="py-2.5 px-3 font-semibold text-right">Range (Min - Max)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Spread Incertezza</th>
              <th className="py-2.5 px-3 font-semibold text-right text-cyan-400">Prob. Pioggia (PoP)</th>
              <th className="py-2.5 px-3 font-semibold text-right text-cyan-300">Cumulata Mediana</th>
              <th className="py-2.5 px-3 font-semibold text-center">Affidabilità</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/60 font-mono">
            {dailySummary.map(row => {
              let badgeColor = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
              if (row.uncertainty === 'Moderata') {
                badgeColor = 'bg-amber-500/20 text-amber-300 border-amber-500/30';
              } else if (row.uncertainty === 'Alta incertezza') {
                badgeColor = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
              }

              return (
                <tr key={row.dateStr} className="hover:bg-neutral-800/40 transition-colors">
                  <td className="py-2.5 px-3 font-sans font-medium text-neutral-200">{row.dayName}</td>
                  <td className="py-2.5 px-3 text-right text-amber-300 font-bold">{row.avg850 > 0 ? `+${row.avg850}` : row.avg850}°C</td>
                  <td className="py-2.5 px-3 text-right text-neutral-400">
                    <span className="text-sky-400">{row.min850}°</span> ... <span className="text-rose-400">{row.max850}°</span>
                  </td>
                  <td className="py-2.5 px-3 text-right text-neutral-300">± {row.spread}°C</td>
                  <td className="py-2.5 px-3 text-right text-cyan-400 font-bold">
                    {row.maxPop > 0 ? `${row.maxPop}%` : '0%'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-cyan-300">
                    {row.rainSum > 0 ? `${row.rainSum} mm` : '0 mm'}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-sans font-semibold border ${badgeColor}`}>
                      {row.uncertainty}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Guida Meteorologica agli Spaghetti Ensemble */}
      <div className="p-4 sm:p-5 rounded-xl bg-neutral-900/40 border border-neutral-800/80 text-xs text-neutral-400 space-y-3">
        <h4 className="text-sm font-bold text-neutral-200 flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-400" />
          <span>Come leggere e interpretare gli Spaghetti Meteo per Celico</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3 rounded-lg bg-neutral-950/60 border border-neutral-800/60 space-y-1">
            <strong className="text-neutral-200 block">1. Quota 850 hPa (~1500 m)</strong>
            <p>
              In meteorologia si usa la superficie isobarica a 850 hPa perché non risente delle inversioni termiche notturne del fondo valle del Crati o del riscaldamento solare del suolo, mostrando la vera temperatura della massa d'aria in transito sulla Calabria.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/60 border border-neutral-800/60 space-y-1">
            <strong className="text-neutral-200 block">2. Lo Spread (Ampiezza del Fascio)</strong>
            <p>
              Quando tutti gli spaghetti sono raggruppati vicini (spread &lt; 3°C), l'evoluzione meteo è praticamente certa. Quando si aprono a ventaglio (spread elevato), subentra l'incertezza caotica e la previsione oltre 5-7 giorni va considerata come linea di tendenza.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/60 border border-neutral-800/60 space-y-1">
            <strong className="text-neutral-200 block">3. Spighe di Precipitazione in basso</strong>
            <p>
              Ciascuna barra verticale indica la probabilità e la stima di accumulo per i singoli scenari. Se molteplici scenari mostrano pioggia contemporaneamente, aumenta sensibilmente la probabilità di piogge, temporali o nevicate (in base alla quota termica).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Custom Tooltip Temperature
function CustomSpaghettiTooltip({ active, payload, label, parameter }: any) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 shadow-2xl text-xs space-y-1.5 font-sans z-50">
      <div className="text-neutral-400 font-semibold border-b border-neutral-800 pb-1 flex justify-between gap-4">
        <span>{point.displayTime}</span>
        <span className="text-blue-400 font-mono">Celico 820m</span>
      </div>

      <div className="space-y-1 font-mono">
        <div className="flex items-center justify-between gap-4 text-white font-bold">
          <span>Media Ensemble:</span>
          <span className="text-amber-300 text-sm">
            {parameter === '850' ? point.mean850 : point.mean2m}°C
          </span>
        </div>

        {point.spread850 !== undefined && (
          <div className="flex items-center justify-between gap-4 text-neutral-400 text-[11px]">
            <span>Range Spread (Min/Max):</span>
            <span>{point.min850}°C / {point.max850}°C (±{point.spread850}°)</span>
          </div>
        )}

        {parameter === '850' && point.clima850 !== undefined && (
          <div className="flex items-center justify-between gap-4 text-neutral-400 text-[11px]">
            <span>Media Climatica 1991-2020:</span>
            <span className="text-rose-400">{point.clima850}°C</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 text-cyan-400 text-[11px] pt-1 border-t border-neutral-800/60">
          <span>Probabilità Pioggia (PoP):</span>
          <span className="font-bold">{point.popPercent || 0}%</span>
        </div>
      </div>
    </div>
  );
}

// Custom Tooltip Pioggia
function CustomRainTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 shadow-xl text-xs space-y-1 font-sans">
      <div className="text-neutral-400 text-[11px]">{point.displayTime}</div>
      <div className="flex items-center justify-between gap-3 text-cyan-300 font-mono font-bold">
        <span>Pioggia Prevista:</span>
        <span>{point.meanRain} mm</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-neutral-300 text-[11px]">
        <span>Probabilità (PoP):</span>
        <span>{point.popPercent || 0}%</span>
      </div>
    </div>
  );
}
