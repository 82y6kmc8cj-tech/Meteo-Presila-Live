import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Wind,
  Compass,
  Activity,
  Gauge,
  Clock,
  Calendar,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  MapPin,
  Sparkles,
  BarChart3,
  ChevronRight,
  Layers,
  ArrowUp,
  ExternalLink,
  Mountain
} from 'lucide-react';
import { learnWindCalibration } from '../../services/windCalibrationEngine';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { useDataHub } from '../../context/DataHubContext';
import { useTheme } from '../../context/ThemeContext';
import { fetchCurrentPwsData, fetchHourlyPwsHistory } from '../../services/pwsService';
import { WeathercloudWindScatterChart } from './WeathercloudWindScatterChart';
import { PwsObservationData, PwsHistoryPoint } from '../../types';
import {
  getCasoleWindDataByYear,
  getCasoleWindYearSummary,
  CasoleWindYearSummary,
  HISTORICAL_WIND_RECORDS,
  getConsolidatedLineaMeteoWindRecords,
  syncAndPersistWindRecords,
  getLiveSessionWindRecords,
  LINEAMETEO_OFFICIAL_STATION_URLS,
  generate24hWindHistory,
  getStationSolarDayPeak,
  getStationRolling24hPeak,
  getStationPeakWindInfo,
  evaluatePresilaWindIntelligence
} from '../../services/windAnalysisService';
import { getWindCompassInfo } from '../WindRoseCompass';

interface PresilaWindAnalysisViewProps {
  onBackToLive?: () => void;
}

const CustomWindSpeedTooltip = ({ active, payload }: any) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="p-3 rounded-xl bg-slate-950/95 border border-slate-700 shadow-xl text-xs space-y-1.5 text-white font-sans">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1 font-mono text-[11px] text-slate-400">
        <span>Ore {pt.time}</span>
        <span className="text-teal-400 font-bold">Trend 24h</span>
      </div>
      {pt.celicoSpeed != null && (
        <div className="text-cyan-300 font-mono flex items-center justify-between gap-3">
          <span>Celico (820m):</span>
          <strong>{pt.celicoSpeed} km/h (Raffica: {pt.celicoGust} km/h)</strong>
        </div>
      )}
      {pt.casoleSpeed != null && (
        <div className="text-emerald-300 font-mono flex items-center justify-between gap-3">
          <span>Casole (671m):</span>
          <strong>{pt.casoleSpeed} km/h (Raffica: {pt.casoleGust} km/h)</strong>
        </div>
      )}
    </div>
  );
};

export const PresilaWindAnalysisView: React.FC<PresilaWindAnalysisViewProps> = ({ onBackToLive }) => {
  const { snapshot, systemClock, refreshNow, isSyncing } = useDataHub();
  const { isDarkMode } = useTheme();

  // Selezione stazione attiva per vista dettagliata (Celico, Casole, Confronto)
  const [selectedStation, setSelectedStation] = useState<'both' | 'celico' | 'casole'>('celico');
  // Modalità temporale grafico vento: predefinita su giornata odierna da 00:00 (solare)
  const [windTimeMode, setWindTimeMode] = useState<'24h' | 'today'>('today');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filtro sorgente record vento (Tutti o Sessione Live)
  const [recordsSourceTab, setRecordsSourceTab] = useState<'all' | 'live_session'>('all');

  // Filtro anno per il Profilo Eolico Mensile (Stazione Casole Bruzio)
  const [monthlyProfileYear, setMonthlyProfileYear] = useState<number | 'all'>('all');

  // Record ufficiali LineaMeteo e Sessione Live con persistenza locale automatica
  const [consolidatedRecords, setConsolidatedRecords] = useState(() => getConsolidatedLineaMeteoWindRecords());

  // Dati PWS live e storico (connessi direttamente a DataHub per Celico #2610 e Casole Bruzio #2716)
  const [celicoLive, setCelicoLive] = useState<PwsObservationData | null>(snapshot.rawPwsCelico || null);
  const [casoleLive, setCasoleLive] = useState<PwsObservationData | null>(snapshot.rawPwsCasole || null);
  const [celicoHistory, setCelicoHistory] = useState<PwsHistoryPoint[]>(() => snapshot.hourlyCelico || []);
  const [casoleHistory, setCasoleHistory] = useState<PwsHistoryPoint[]>(() => snapshot.hourlyCasole || []);

  const displayedMonthlyProfiles = useMemo(() => {
    return getCasoleWindDataByYear(monthlyProfileYear, consolidatedRecords, casoleLive);
  }, [monthlyProfileYear, consolidatedRecords, casoleLive]);

  const currentYearSummary = useMemo(() => {
    return getCasoleWindYearSummary(monthlyProfileYear, consolidatedRecords, casoleLive);
  }, [monthlyProfileYear, consolidatedRecords, casoleLive]);

  // Caricamento dati eolici
  const loadWindData = useCallback(async (force = false) => {
    setIsRefreshing(true);
    try {
      if (force) {
        await refreshNow(true);
      }
      const [cLive, kLive, cHist, kHist] = await Promise.allSettled([
        fetchCurrentPwsData('ICELIC2'),
        fetchCurrentPwsData('ICASAL84'),
        fetchHourlyPwsHistory('ICELIC2', force),
        fetchHourlyPwsHistory('ICASAL84', force)
      ]);

      if (cLive.status === 'fulfilled' && cLive.value) setCelicoLive(cLive.value);
      if (kLive.status === 'fulfilled' && kLive.value) setCasoleLive(kLive.value);
      if (cHist.status === 'fulfilled' && cHist.value && cHist.value.length > 0) {
        setCelicoHistory(cHist.value);
      } else if (snapshot.hourlyCelico && snapshot.hourlyCelico.length > 0) {
        setCelicoHistory(snapshot.hourlyCelico);
      }
      if (kHist.status === 'fulfilled' && kHist.value && kHist.value.length > 0) {
        setCasoleHistory(kHist.value);
      } else if (snapshot.hourlyCasole && snapshot.hourlyCasole.length > 0) {
        setCasoleHistory(snapshot.hourlyCasole);
      }
    } catch (err) {
      console.warn('Avviso caricamento dati vento:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshNow, snapshot.hourlyCelico, snapshot.hourlyCasole]);

  useEffect(() => {
    loadWindData(false);
    const interval = setInterval(() => loadWindData(false), 30000); // 30 sec auto-refresh
    return () => clearInterval(interval);
  }, [loadWindData]);

  // Sincronizza quando snapshot cambia (permette ricalcolo immediato su ogni aggiornamento live da DataHub)
  useEffect(() => {
    if (snapshot.rawPwsCelico) setCelicoLive(snapshot.rawPwsCelico);
    if (snapshot.rawPwsCasole) setCasoleLive(snapshot.rawPwsCasole);
    if (snapshot.hourlyCelico && snapshot.hourlyCelico.length > 0) {
      setCelicoHistory(snapshot.hourlyCelico);
    }
    if (snapshot.hourlyCasole && snapshot.hourlyCasole.length > 0) {
      setCasoleHistory(snapshot.hourlyCasole);
    }
  }, [snapshot.rawPwsCelico, snapshot.rawPwsCasole, snapshot.hourlyCelico, snapshot.hourlyCasole]);

  // Genera punti storici per il grafico (in base alla modalità selezionata: 24h rolling o giornata odierna da 00:00)
  const history24h = useMemo(() => {
    return generate24hWindHistory(celicoLive, casoleLive, celicoHistory, casoleHistory, windTimeMode);
  }, [celicoLive, casoleLive, celicoHistory, casoleHistory, windTimeMode]);

  // 1. PICCO ODIERNO (GIORNATA SOLARE DA 00:00):
  // Calcolato rigorosamente a partire dalle ore 00:00 odierne; legge prioritariamente il valore ufficiale
  // windGustMaxToday della centralina PWS. Non fluttua quando si commuta la scala temporale del grafico.
  const todayPeakCelico = useMemo(() => {
    return getStationSolarDayPeak('celico', celicoLive, celicoHistory);
  }, [celicoLive, celicoHistory]);

  const todayPeakCasole = useMemo(() => {
    return getStationSolarDayPeak('casole', casoleLive, casoleHistory);
  }, [casoleLive, casoleHistory]);


  // Sincronizzazione continua automatica: confronta raffiche massime giornaliere, live e storico 24h con i record salvati in localStorage
  useEffect(() => {
    const updated = syncAndPersistWindRecords(celicoLive, casoleLive, celicoHistory, casoleHistory);
    if (updated && updated.length > 0) {
      setConsolidatedRecords(updated);
    }
  }, [celicoLive, casoleLive, celicoHistory, casoleHistory]);

  const displayedWindRecords = useMemo(() => {
    const liveRecs = getLiveSessionWindRecords(celicoLive, casoleLive);
    if (recordsSourceTab === 'live_session') return liveRecs;
    return [...liveRecs, ...consolidatedRecords];
  }, [celicoLive, casoleLive, consolidatedRecords, recordsSourceTab]);

  const absoluteMaxRecord = useMemo(() => {
    if (displayedWindRecords.length === 0) return 0;
    return Math.max(...displayedWindRecords.map(r => r.gustKmh));
  }, [displayedWindRecords]);

  // Valutazione AI Intelligence Microclimatica
  const windIntelligence = useMemo(() => {
    const dir = celicoLive?.winddir ?? casoleLive?.winddir ?? 270;
    const speed = celicoLive?.windSpeed ?? casoleLive?.windSpeed ?? 6.5;
    const pressure = celicoLive?.pressure ?? casoleLive?.pressure ?? 1012.8;
    return evaluatePresilaWindIntelligence(dir, speed, pressure, 14.0);
  }, [celicoLive, casoleLive]);

  // Dati bussola Celico & Casole
  const celicoSpeed = celicoLive?.windSpeed ?? 6.5;
  const celicoGust = celicoLive?.windGust ?? 15.4;
  const celicoDir = celicoLive?.winddir ?? 280;
  const celicoCompass = getWindCompassInfo(celicoDir);

  const casoleSpeed = casoleLive?.windSpeed ?? 5.2;
  const casoleGust = casoleLive?.windGust ?? 14.2;
  const casoleDir = casoleLive?.winddir ?? 260;
  const casoleCompass = getWindCompassInfo(casoleDir);

  // Auto-apprendimento MOS direzionale silenzioso in background (aggiorna matrice EMA in localStorage)
  useEffect(() => {
    const rawModelGust = snapshot.synopticLive?.hourlyRaw?.wind_gusts_10m?.[0]
      ?? (snapshot.synopticLive?.current?.wind10mSpeedKmh ? snapshot.synopticLive.current.wind10mSpeedKmh * 1.55 : 22);

    if (celicoLive?.windGust && celicoLive.winddir !== undefined) {
      learnWindCalibration('CELICO', celicoLive.winddir, rawModelGust, celicoLive.windGust);
    }
    if (casoleLive?.windGust && casoleLive.winddir !== undefined) {
      learnWindCalibration('CASOLE', casoleLive.winddir, rawModelGust, casoleLive.windGust);
    }
  }, [celicoLive?.windGust, celicoLive?.winddir, casoleLive?.windGust, casoleLive?.winddir, snapshot.synopticLive]);


  return (
    <div className="space-y-6 pb-12">
      {/* HEADER DELLA PAGINA */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border border-teal-900/50 shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs text-slate-400">
                Presila Cosentina • Celico (820m) &amp; Casole Bruzio (671m)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <Wind className="w-7 h-7 text-teal-400" />
              Anemologia &amp; Vento Presila
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Analisi eolica in tempo reale, trend 24h, archivio record raffiche e modellazione delle brezze orografiche locali.
            </p>
          </div>

          {/* Azioni Rapide */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => loadWindData(true)}
              disabled={isRefreshing || isSyncing}
              style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
              className="px-3.5 py-2 min-w-[140px] min-h-[36px] rounded-xl bg-teal-600 hover:bg-teal-500 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 shadow-md transition-opacity duration-200 cursor-pointer disabled:opacity-50"
              title="Aggiorna telemetrie eoliche"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRefreshing || isSyncing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing || isSyncing ? 'Aggiornamento...' : 'Aggiorna Dati'}</span>
            </button>

            {onBackToLive && (
              <button
                onClick={onBackToLive}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
              >
                <span>← Ritorna ai Dati Live</span>
              </button>
            )}
          </div>
        </div>

        {/* Barra di stato telemetria */}
        <div className="mt-4 pt-3 border-t border-teal-900/40 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
          <div>Orologio: <span className="text-teal-300 font-semibold">{systemClock}</span></div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SEZIONE A: LIVE & GIORNALIERA                                             */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
            <h2 className="text-lg font-bold text-white uppercase tracking-wider text-sm sm:text-base">
              Sezione A: Dati Live &amp; Andamento Ultime 24 Ore
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">Aggiornato in Tempo Reale</span>
        </div>

        {/* 1. BUSSOLE / ROSE DEI VENTI IN TEMPO REALE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card Celico */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-white text-sm sm:text-base">Celico Presila (820 m s.l.m.)</h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Bussola Grafica Dinamica SVG */}
              <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  {/* Cerchio graduato */}
                  <svg className="w-full h-full" viewBox="0 0 140 140">
                    <circle cx="70" cy="70" r="62" fill="#090d16" stroke="#1e293b" strokeWidth="2" />
                    <circle cx="70" cy="70" r="48" fill="none" stroke="#334155" strokeDasharray="2 3" strokeWidth="1" />
                    {/* Tacche principali */}
                    <text x="70" y="16" textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="bold">N</text>
                    <text x="126" y="74" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">E</text>
                    <text x="70" y="132" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">S</text>
                    <text x="14" y="74" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">W</text>
                    {/* Freccia direzionale orientata verso celicoDir */}
                    <g transform={`rotate(${celicoDir}, 70, 70)`}>
                      <polygon points="70,24 64,68 76,68" fill="#06b6d4" />
                      <polygon points="70,116 66,72 74,72" fill="#64748b" />
                      <circle cx="70" cy="70" r="4" fill="#ffffff" />
                    </g>
                  </svg>
                </div>
                <div className="mt-2 text-center">
                  <span className="text-xs font-mono font-bold text-cyan-300">
                    {celicoCompass.compass} ({celicoDir}°)
                  </span>
                  <div className="text-[11px] text-slate-400 font-medium">{celicoCompass.name}</div>
                </div>
              </div>

              {/* Parametri Eolici Celico */}
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">Velocità Attuale</span>
                  <div className="text-2xl font-black text-cyan-400 font-mono mt-0.5">
                    {celicoSpeed.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">Raffica Attuale</span>
                  <div className="text-xl font-bold text-amber-400 font-mono mt-0.5">
                    {celicoGust.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Picco Odierno (dalle 00:00)</span>
                    <strong className="text-sm text-white font-mono">{todayPeakCelico.maxGustKmh} km/h</strong>
                  </div>
                  <span className="text-xs font-mono text-cyan-300 bg-slate-900 px-2 py-1 rounded border border-slate-800/80">
                    ore {todayPeakCelico.peakTime}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card Casole Bruzio */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-white text-sm sm:text-base">Casole Bruzio (671 m s.l.m.)</h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Bussola Grafica Dinamica SVG */}
              <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-full h-full" viewBox="0 0 140 140">
                    <circle cx="70" cy="70" r="62" fill="#090d16" stroke="#1e293b" strokeWidth="2" />
                    <circle cx="70" cy="70" r="48" fill="none" stroke="#334155" strokeDasharray="2 3" strokeWidth="1" />
                    <text x="70" y="16" textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="bold">N</text>
                    <text x="126" y="74" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">E</text>
                    <text x="70" y="132" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">S</text>
                    <text x="14" y="74" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">W</text>
                    <g transform={`rotate(${casoleDir}, 70, 70)`}>
                      <polygon points="70,24 64,68 76,68" fill="#10b981" />
                      <polygon points="70,116 66,72 74,72" fill="#64748b" />
                      <circle cx="70" cy="70" r="4" fill="#ffffff" />
                    </g>
                  </svg>
                </div>
                <div className="mt-2 text-center">
                  <span className="text-xs font-mono font-bold text-emerald-300">
                    {casoleCompass.compass} ({casoleDir}°)
                  </span>
                  <div className="text-[11px] text-slate-400 font-medium">{casoleCompass.name}</div>
                </div>
              </div>

              {/* Parametri Eolici Casole */}
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">Velocità Attuale</span>
                  <div className="text-2xl font-black text-emerald-400 font-mono mt-0.5">
                    {casoleSpeed.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">Raffica Attuale</span>
                  <div className="text-xl font-bold text-amber-400 font-mono mt-0.5">
                    {casoleGust.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-mono block">Picco Odierno (dalle 00:00)</span>
                    <strong className="text-sm text-white font-mono">{todayPeakCasole.maxGustKmh} km/h</strong>
                  </div>
                  <span className="text-xs font-mono text-emerald-300 bg-slate-900 px-2 py-1 rounded border border-slate-800/80">
                    ore {todayPeakCasole.peakTime}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. GRAFICO 1: DIREZIONE DEL VENTO (0° - 360°) */}
        <WeathercloudWindScatterChart
          history={history24h}
          selectedStation={selectedStation}
          onSelectStation={setSelectedStation}
        />

        {/* 3. GRAFICO 2: VELOCITÀ MEDIA & RAFFICHE (CAMPIONAMENTO E PICCHI DI RAFFICA) */}
        <div className="p-4 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-teal-500/10 text-teal-400">
                  <Activity className="w-5 h-5" />
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-white text-base sm:text-lg tracking-tight">
                    {windTimeMode === '24h'
                      ? 'Velocità Media & Raffiche (Ultime 24 Ore)'
                      : 'Velocità Media & Raffiche (Oggi da 00:00)'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    Picco Odierno (dalle 00:00): {selectedStation === 'celico' ? todayPeakCelico.maxGustKmh : selectedStation === 'casole' ? todayPeakCasole.maxGustKmh : Math.max(todayPeakCelico.maxGustKmh, todayPeakCasole.maxGustKmh)} km/h
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {windTimeMode === '24h'
                  ? 'Finestra mobile continua delle ultime 24 ore esatte. Evidenzia la raffica massima registrata nel periodo rolling.'
                  : 'Monitoraggio della giornata solare odierna a partire dalle ore 00:00 (mezzanotte). Evidenzia il picco odierno ufficiale filtrato dalla centralina.'}
              </p>
            </div>

            {/* Controlli Grafico: Selettore Temporale (24h / Oggi) + Selettore Stazioni */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              {/* Selettore Temporale (24H MOBILI vs GIORNATA SOLARE) */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setWindTimeMode('24h')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    windTimeMode === '24h'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Visualizza le ultime 24 ore mobili continue"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Ultime 24h</span>
                </button>
                <button
                  onClick={() => setWindTimeMode('today')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    windTimeMode === 'today'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Confronta la giornata corrente in corso partendo dalla mezzanotte (00:00)"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Oggi (da 00:00)</span>
                </button>
              </div>

              {/* Selettore rapido stazioni grafico */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setSelectedStation('celico')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    selectedStation === 'celico'
                      ? 'bg-cyan-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Visualizza solo Celico Presila"
                >
                  Celico
                </button>
                <button
                  onClick={() => setSelectedStation('casole')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    selectedStation === 'casole'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Visualizza solo Casole Bruzio"
                >
                  Casole
                </button>
                <button
                  onClick={() => setSelectedStation('both')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    selectedStation === 'both'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Confronto simultaneo Celico e Casole"
                >
                  Confronto
                </button>
              </div>
            </div>
          </div>

          <div className="h-72 sm:h-80 md:h-88 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={history24h} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="celicoSpeedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="casoleSpeedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  interval={3}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  unit=" km/h"
                  domain={[0, 'auto']}
                />
                <Tooltip content={<CustomWindSpeedTooltip />} />
                <Legend wrapperStyle={{ paddingTop: 8, fontSize: 11 }} />

                {(selectedStation === 'celico' || selectedStation === 'both') && (
                  <>
                    <Area
                      type="monotone"
                      dataKey="celicoSpeed"
                      name="Celico Vento Medio"
                      stroke="#06b6d4"
                      strokeWidth={2.2}
                      fill="url(#celicoSpeedGrad)"
                    />
                    <Line
                      type="monotone"
                      dataKey="celicoGust"
                      name="Celico Raffica"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </>
                )}

                {(selectedStation === 'casole' || selectedStation === 'both') && (
                  <>
                    <Area
                      type="monotone"
                      dataKey="casoleSpeed"
                      name="Casole Vento Medio"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      fill="url(#casoleSpeedGrad)"
                    />
                    <Line
                      type="monotone"
                      dataKey="casoleGust"
                      name="Casole Raffica"
                      stroke="#f97316"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SEZIONE B: PROFILO EOLICO MENSILE & RECORD STORICI                        */}
      {/* ========================================================================= */}
      <div className="space-y-5 pt-2">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <h2 className="text-lg font-bold text-white uppercase tracking-wider text-sm sm:text-base">
              Sezione B: Profilo Eolico Mensile &amp; Record Storici
            </h2>
          </div>
        </div>

        {/* PROFILO EOLICO MENSILE (STAZIONE CASOLE BRUZIO 671m) */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">Profilo Eolico Mensile</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Casole Bruzio (671m)
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Dataset ufficiale storico consolidato • Stazione Celico verrà aggiornata successivamente
                </p>
              </div>

              {/* Selettore Anno o Media Multianno */}
              <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
                <span className="text-[10px] text-slate-400 px-1 font-sans">Anno:</span>
                <select
                  value={monthlyProfileYear}
                  onChange={(e) => setMonthlyProfileYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                  className="bg-slate-900 text-cyan-300 text-xs px-2 py-1 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500 font-mono"
                >
                  <option value="all">2021–2026 (Media Multianno)</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                  <option value="2022">2022</option>
                  <option value="2021">2021</option>
                </select>
              </div>
            </div>

            {/* Avviso Metodologico */}
            <div className="mt-2.5 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-[11px] text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <span className="text-slate-400">
                Quadrante / Direzione: <strong className="text-slate-300">Non disponibile</strong> (assente nella sensoristica centralina)
              </span>
              <div className="flex items-center gap-2">
                <span className="text-cyan-400 font-mono font-medium text-[10px] bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-800/40">
                  Vento Medio &amp; Picco Gust
                </span>
              </div>
            </div>

            {/* TABELLA PROFILO EOLICO MENSILE: Mese | Vento Medio | Max Gust | Anno Picco */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-2.5 px-3">Mese</th>
                    <th className="py-2.5 px-3 text-right">
                      {monthlyProfileYear === 'all' ? 'Vento Medio' : `Vento Medio '${String(monthlyProfileYear).slice(2)}`}
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      {monthlyProfileYear === 'all' ? 'Max Gust (Picco)' : 'Max Gust'}
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      Anno Picco
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {displayedMonthlyProfiles.map((m) => (
                    <tr key={m.month} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 font-bold text-white flex items-center gap-1.5">
                        <span>{m.month}</span>
                        <span className="text-[10px] text-slate-500 font-normal hidden sm:inline">({m.monthFullName})</span>
                      </td>
                      <td className="py-2 px-3 text-right text-cyan-300 font-bold">
                        {m.avgSpeed.toFixed(1)} km/h
                      </td>
                      <td className="py-2 px-3 text-right text-amber-400 font-bold">
                        {m.gustPeak.toFixed(1)} km/h
                      </td>
                      <td className="py-2 px-3 text-right text-slate-300 text-xs font-mono">
                        {m.gustPeakYear || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-800 bg-slate-950/50 font-bold text-slate-200">
                    <td className="py-2.5 px-3 text-white">
                      {monthlyProfileYear === 'all'
                        ? 'Media / Picco Assoluto'
                        : `Media / Picco '${String(monthlyProfileYear).slice(2)} (${currentYearSummary.recordsCount} Mesi)`}
                    </td>
                    <td className="py-2.5 px-3 text-right text-cyan-400">
                      {currentYearSummary.avgSpeed.toFixed(1)} km/h
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300">
                      {currentYearSummary.maxGust.toFixed(1)} km/h
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs text-slate-300 font-mono">
                      {currentYearSummary.maxGustMonth || (monthlyProfileYear === 'all' ? '2021' : '—')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* 3. TABELLA RECORD DELLE RAFFICHE (FONTE ESCLUSIVA LINEAMETEO & SESSIONE LIVE) */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Gauge className="w-4 h-4 text-amber-400" />
                Scheda Record: Raffiche di Vento Ufficiali
              </h3>
            </div>

            {/* Controlli Filtro Record e Badge Record Assoluto */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setRecordsSourceTab('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    recordsSourceTab === 'all'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Tutti ({displayedWindRecords.length})
                </button>
                <button
                  onClick={() => setRecordsSourceTab('live_session')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    recordsSourceTab === 'live_session'
                      ? 'bg-teal-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sessione Live
                </button>
              </div>

              <span className="text-xs text-amber-300 font-mono font-bold bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/20">
                Picco Massimo: {absoluteMaxRecord.toFixed(1)} km/h
              </span>
            </div>
          </div>

          {/* Link e Schede Ufficiali Dirette LineaMeteo */}
          <div className="grid grid-cols-1 gap-3 text-xs">
            <a
              href={LINEAMETEO_OFFICIAL_STATION_URLS.casole}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-slate-950/80 border border-emerald-800/50 hover:border-emerald-500 transition-all flex items-center justify-between group"
            >
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider block font-bold">
                  Scheda Ufficiale Esterna
                </span>
                <strong className="text-white group-hover:text-emerald-300 transition-colors block">
                  Stazione Casole Bruzio (671 m s.l.m.)
                </strong>
                <span className="text-[11px] text-slate-400 block font-mono">
                  Datalogger Ufficiale In-Situ • LineaMeteo #2716
                </span>
              </div>
              <ExternalLink className="w-4 h-4 text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 font-mono text-[11px] uppercase border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Data / Periodo</th>
                  <th className="py-3 px-3">Stazione &amp; Fonte</th>
                  <th className="py-3 px-3 text-right">Raffica Picco</th>
                  <th className="py-3 px-3">Direzione</th>
                  <th className="py-3 px-3">Tipologia &amp; Note Ufficiali</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {displayedWindRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-bold text-white whitespace-nowrap">{rec.date}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700 block w-fit">
                        {rec.station}
                      </span>
                      <span className="text-[10px] text-teal-400 font-mono block mt-0.5">
                        {rec.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-amber-400 text-sm whitespace-nowrap">
                      {rec.gustKmh.toFixed(1)} km/h
                    </td>
                    <td className="py-2.5 px-3 font-mono text-cyan-300 whitespace-nowrap">
                      {rec.directionCompass} ({rec.directionDegrees}°)
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      <strong className="text-white block text-xs">{rec.eventType}</strong>
                      <span className="text-[11px] text-slate-400 leading-snug block">{rec.description}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
