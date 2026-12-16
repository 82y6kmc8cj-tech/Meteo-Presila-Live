import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudRain,
  Droplets,
  Wind,
  Gauge,
  Compass,
  Mountain,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Radio,
  Clock,
  MapPin,
  TrendingDown,
  SunMedium,
  CheckCircle2
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Line,
  ComposedChart
} from 'recharts';
import { RealTimeRainNowcast, NearbyStationRainData } from '../types';
import { fetchRealTimeRainNowcast } from '../services/rainRadarService';

export const RealTimeRainForecastView: React.FC = () => {
  const [nowcast, setNowcast] = useState<RealTimeRainNowcast | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<NearbyStationRainData | null>(null);

  const loadData = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const data = await fetchRealTimeRainNowcast(force);
      setNowcast(data);
      if (data.stationNetwork && data.stationNetwork.length > 0) {
        setSelectedStation(prev => prev ? (data.stationNetwork.find(s => s.id === prev.id) || data.stationNetwork[0]) : data.stationNetwork[0]);
      }
    } catch (err: any) {
      console.error('Errore caricamento nowcast pioggia:', err);
      setError('Impossibile sincronizzare la rete stazioni in tempo reale. Vengono mantenuti gli ultimi valori.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => loadData(false), 25000); // Poll every 25 seconds
    return () => clearInterval(interval);
  }, [loadData]);

  if (loading && !nowcast) {
    return (
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-12 text-center space-y-4 shadow-xl">
        <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
        <p className="text-sm font-mono text-neutral-300">
          Interrogazione della rete di stazioni Weather Underground e modello pioggia AccuWeather in corso...
        </p>
      </div>
    );
  }

  const stations = nowcast?.stationNetwork || [];
  const accu = nowcast?.accuweatherForecast;
  const celicoStation = stations.find(s => s.id === 'ICELIC2') || stations[0];

  return (
    <div id="realtime-rain-forecast-view" className="space-y-6">
      {/* Top Banner: Status & Nowcast Summary */}
      <div className="bg-gradient-to-br from-cyan-950/40 via-neutral-950 to-neutral-900 border border-cyan-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-[11px] font-mono font-bold tracking-wide uppercase border border-cyan-500/30 flex items-center gap-1.5">
                <Radio className="w-3 h-3 animate-pulse text-cyan-400" />
                Rete Sensori Weather Underground
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                AccuWeather MinuteCast Integration
              </span>
              <span className="text-neutral-500 text-xs font-mono">
                Aggiornato alle {nowcast?.lastUpdate}
              </span>
            </div>

            <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <CloudRain className="w-6 h-6 text-cyan-400" />
              Previsione Pioggia in Tempo Reale & Rete Stazioni • Celico (820m)
            </h2>

            <p className="text-neutral-300 text-sm max-w-3xl leading-relaxed">
              Integrazione sincrona della stazione principale <strong className="text-white">ICELIC2 (Celico, 820m s.l.m.)</strong> con le stazioni limitrofe di <strong className="text-neutral-200">Casole Bruzio (670m), Spezzano Sila (800m), Cosenza Centro (240m), Cosenza Sud (280m) e Rende (320m)</strong>, radar meteo DPC e modello predittivo AccuWeather MinuteCast sui prossimi 120 minuti.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              id="btn-refresh-rain-nowcast"
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 hover:border-cyan-400 text-neutral-200 hover:text-white text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Sincronizzazione...' : 'Aggiorna Rete'}</span>
            </button>
          </div>
        </div>

        {/* Real-Time Rain Status Alert Bar */}
        <div className="mt-5 pt-4 border-t border-neutral-800/80 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Situation at Celico */}
          <div className="p-3.5 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-center gap-3.5">
            <div className={`p-2.5 rounded-xl ${
              celicoStation?.isRaining ? 'bg-cyan-500/20 text-cyan-300' : 'bg-neutral-800 text-neutral-400'
            }`}>
              <CloudRain className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-mono">Pioggia a Celico (820m)</div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>{(celicoStation?.precipRate ?? 0) > 0 ? `${celicoStation?.precipRate} mm/h` : 'Nessuna precipitazione'}</span>
                <span className="text-xs text-cyan-400 font-mono">({celicoStation?.precipTotal ?? 0} mm oggi)</span>
              </div>
            </div>
          </div>

          {/* Situation across Network */}
          <div className="p-3.5 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-center gap-3.5">
            <div className={`p-2.5 rounded-xl ${
              nowcast?.anyRainInArea ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
            }`}>
              {nowcast?.anyRainInArea ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-mono">Rete Val Crati & Presila (6 PWS)</div>
              <div className="text-sm font-bold text-white">
                {nowcast?.anyRainInArea
                  ? `${nowcast.activeRainingStationsCount} stazioni con pioggia attiva`
                  : 'Asciutto su tutta la rete locale'}
              </div>
            </div>
          </div>

          {/* AccuWeather 120-min Outlook */}
          <div className="p-3.5 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-mono">AccuWeather MinuteCast 120m</div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>Probabilità max: {accu?.next120MinRainProbability ?? 0}%</span>
                <span className="text-xs text-neutral-400 font-mono">({accu?.next120MinTotalMm ?? 0} mm st.)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Narrative Banner */}
        <div className="mt-3 p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/20 text-xs text-cyan-200/90 font-mono flex items-start gap-2">
          <MapPin className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-white">Analisi di Avvicinamento Orografico (Celico 820m):</strong> {nowcast?.estimatedRainArrivalCelico || nowcast?.estimatedRainArrivalCasole} — {nowcast?.orographicTrend}
          </div>
        </div>
      </div>

      {/* Multi-Station Weather Underground Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            Rete Stazioni Meteorologiche Attive (Weather Underground PWS)
          </h3>
          <span className="text-xs text-neutral-400 font-mono">
            Dislivello compreso tra 240m (Valle del Crati) e 820m (Celico Presila)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stations.map(st => {
            const isFocus = st.id === 'ICELIC2';
            const isSelected = selectedStation?.id === st.id;

            return (
              <div
                key={st.id}
                id={`station-card-${st.id}`}
                onClick={() => setSelectedStation(st)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                  isSelected
                    ? 'bg-neutral-900 border-cyan-400 ring-2 ring-cyan-400/30 shadow-xl'
                    : isFocus
                    ? 'bg-neutral-950 border-amber-500/40 hover:border-amber-400'
                    : 'bg-neutral-950/80 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                {/* Station Badge Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm font-sans tracking-tight">
                        {st.name}
                      </span>
                      {isFocus && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold uppercase">
                          Principale
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-400 font-mono flex items-center gap-2 mt-0.5">
                      <span>{st.id}</span>
                      <span>•</span>
                      <span>{st.elevation}m s.l.m.</span>
                      {st.distKm > 0 && <span>• {st.distKm} km {st.bearing}</span>}
                    </div>
                  </div>

                  {/* Rain Indicator Badge */}
                  <span className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold uppercase shrink-0 ${
                    st.isRaining
                      ? 'bg-cyan-500 text-neutral-950 animate-pulse'
                      : (st?.precipTotal ?? 0) > 0
                      ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-700/50'
                      : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                  }`}>
                    {st.isRaining ? `${st?.precipRate ?? 0} mm/h` : (st?.precipTotal ?? 0) > 0 ? `${st.precipTotal} mm` : 'Asciutto'}
                  </span>
                </div>

                {/* Telemetry Metrics */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-neutral-800/80 font-mono text-center">
                  <div className="p-2 rounded-xl bg-neutral-900/60">
                    <div className="text-[10px] text-neutral-500">TEMPERATURA</div>
                    <div className="text-sm font-bold text-amber-400">{st.temp.toFixed(1)}°C</div>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-900/60">
                    <div className="text-[10px] text-neutral-500">UMIDITÀ</div>
                    <div className="text-sm font-bold text-teal-300">{st.humidity}%</div>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-900/60">
                    <div className="text-[10px] text-neutral-500">PRESSIONE</div>
                    <div className="text-sm font-bold text-neutral-200">{st.pressure.toFixed(0)} hPa</div>
                  </div>
                </div>

                {/* Wind and Rain status text */}
                <div className="mt-3 flex items-center justify-between text-xs font-mono text-neutral-400">
                  <div className="flex items-center gap-1.5 text-neutral-300">
                    <Wind className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{st.windSpeed.toFixed(1)} km/h {st.windDirectionCompass}</span>
                  </div>
                  <a
                    href={`https://www.wunderground.com/dashboard/pws/${st.id}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 hover:underline"
                  >
                    <span>Dashboard WU</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AccuWeather MinuteCast 120-Minute Forecast Chart */}
      {accu && (
        <div className="bg-neutral-950 border border-neutral-800/90 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold uppercase">
                  AccuWeather MinuteCast
                </span>
                <span className="text-xs text-neutral-400 font-mono">
                  Risoluzione a 10 minuti per Casole Bruzio
                </span>
              </div>
              <h3 className="text-lg font-bold text-white mt-1">
                Evoluzione Precipitazioni Prossime 2 Ore (0 — 120 Minuti)
              </h3>
            </div>

            <div className="text-xs font-mono text-neutral-400 flex items-center gap-3">
              <div>
                Rischio Convezione: <strong className="text-amber-400">{accu.convectiveRisk}</strong>
              </div>
              <div>
                Riflettività Radar: <strong className="text-cyan-400">{accu.radarReflectivityDbz} dBZ</strong>
              </div>
            </div>
          </div>

          {/* Recharts MinuteCast Probability & Rate */}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={accu.minuteCast} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                <XAxis
                  dataKey="timeStr"
                  stroke="#737373"
                  tick={{ fill: '#a3a3a3', fontSize: 11, fontFamily: 'monospace' }}
                />
                <YAxis
                  yAxisId="prob"
                  stroke="#f59e0b"
                  domain={[0, 100]}
                  tick={{ fill: '#f59e0b', fontSize: 11, fontFamily: 'monospace' }}
                  tickFormatter={v => `${v}%`}
                />
                <YAxis
                  yAxisId="rate"
                  orientation="right"
                  stroke="#06b6d4"
                  domain={[0, 10]}
                  tick={{ fill: '#06b6d4', fontSize: 11, fontFamily: 'monospace' }}
                  tickFormatter={v => `${v} mm/h`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const data = payload[0].payload;
                    return (
                      <div className="p-3 bg-neutral-900 border border-neutral-700 rounded-xl shadow-xl font-mono text-xs space-y-1">
                        <div className="font-bold text-white border-b border-neutral-800 pb-1">
                          Ore {data.timeStr} (+{data.minute} min)
                        </div>
                        <div className="text-amber-400">Probabilità Pioggia: {data.precipitationProbability}%</div>
                        <div className="text-cyan-400">Intensità Stimata: {data.rainIntensityRate} mm/h</div>
                        <div className="text-neutral-300">Stato: {data.summary}</div>
                      </div>
                    );
                  }}
                />
                <Bar
                  yAxisId="rate"
                  dataKey="rainIntensityRate"
                  name="Intensità (mm/h)"
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                  opacity={0.8}
                />
                <Line
                  yAxisId="prob"
                  type="monotone"
                  dataKey="precipitationProbability"
                  name="Probabilità (%)"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ fill: '#f59e0b', r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Intervals scroller pills */}
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-13 gap-1.5 pt-2">
            {accu.minuteCast.map(m => (
              <div
                key={m.minute}
                className={`p-2 rounded-xl border text-center font-mono ${
                  m.rainIntensityRate > 0 || m.precipitationProbability >= 50
                    ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-300'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-400'
                }`}
              >
                <div className="text-[10px] text-neutral-500">+{m.minute}m</div>
                <div className="text-xs font-bold text-white">{m.timeStr}</div>
                <div className="text-[11px] font-bold text-amber-400">{m.precipitationProbability}%</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orographic Dynamics: Presila vs Valle del Crati Explained */}
      <div className="bg-neutral-950 border border-neutral-800/90 rounded-2xl p-6 shadow-xl space-y-3">
        <h4 className="text-sm font-bold text-white flex items-center gap-2">
          <Mountain className="w-4 h-4 text-cyan-400" />
          Dinamica Orogrfica della Pioggia: Perché monitorare Valle del Crati e Sila
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-neutral-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-cyan-300 block">1. Flusso da Ovest / Libeccio (Stau Tirrenico):</span>
            <p>
              Quando una perturbazione atlantica o tirrenica entra in Calabria, le nubi attraversano la Catena Costiera e riversano le prime piogge a Rende (320m) e Cosenza (240m). Risalendo verso i primi contrafforti della Presila a Casole Bruzio (670m), l'aria umida subisce sollevamento forzato (effetto stau), amplificando le precipitazioni fino al 40-70% in più rispetto al fondovalle.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-amber-300 block">2. Flusso da Est / Grecale (Stau Ionico & Sfondamento Silano):</span>
            <p>
              In caso di perturbazioni ioniche o balcaniche, la pioggia e la neve colpiscono prima le alture della Sila e Spezzano (800m). Monitorare le stazioni orientali permette di rilevare con anticipo lo sfondamento della linea piovosa verso i borghi presilani prima che raggiunga la valle cosentina.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
