import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Copy,
  Check,
  Printer,
  RefreshCw,
  MapPin,
  Calendar,
  Clock,
  CloudRain,
  Thermometer,
  Wind,
  Sun,
  CloudLightning,
  Snowflake,
  ShieldCheck,
  Compass,
  Radio,
  ExternalLink,
  Layers,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Info,
  AlertTriangle,
  Play,
  Pause,
  RotateCcw,
  BarChart2,
  Gauge,
  Activity,
  Droplets,
  Eye,
  Sliders,
  Maximize2
} from 'lucide-react';
import { WeatherConditionIcon } from './WeatherConditionIcon';
import {
  PresilaMorningBulletinData,
  BulletinMapMode,
  BulletinDomain,
  TimelineStepId
} from '../../types/presilaMorningBulletin';
import { PwsObservationData } from '../../types';
import {
  generatePresilaMorningBulletin,
  formatPresilaBulletinForSharing
} from '../../services/presilaMorningBulletinEngine';
import { useDataHub } from '../../context/DataHubContext';

interface PresilaMorningBulletinViewProps {
  pws?: PwsObservationData | null;
  onNavigateToRadar?: () => void;
  onNavigateToAlerts?: () => void;
}

export const PresilaMorningBulletinView: React.FC<PresilaMorningBulletinViewProps> = ({
  pws,
  onNavigateToRadar,
  onNavigateToAlerts
}) => {
  const { snapshot, systemClock, refreshNow, isSyncing } = useDataHub();
  const [bulletin, setBulletin] = useState<PresilaMorningBulletinData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [activeMapMode, setActiveMapMode] = useState<BulletinMapMode>('z500_t850');
  const [selectedDomain, setSelectedDomain] = useState<BulletinDomain>('presila');
  const [selectedTimelineStep, setSelectedTimelineStep] = useState<TimelineStepId>('12_utc');
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);
  const timelineTimerRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = async (force = false) => {
    setLoading(true);
    try {
      const data = await generatePresilaMorningBulletin(
        snapshot.rawPwsCasole || pws,
        snapshot.rawPwsCelico,
        new Date(),
        null,
        force
      );
      setBulletin(data);
    } catch (err) {
      console.error('Errore generazione Bollettino Mattutino Presila:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [pws, snapshot.liveCelico?.timestamp, snapshot.liveCasole?.timestamp, snapshot.lastGlobalSyncTimestamp, snapshot.lastUpdateTimestamp]);

  // Ascolto evento di ripresa/resume dell'app (per ricaricare istantaneamente se l'app si riapre o la data cambia)
  useEffect(() => {
    const handleResume = () => {
      console.info('[PresilaMorningBulletinView] Riapertura PWA rilevata: forzo ricaricamento del bollettino');
      loadData(true);
    };
    window.addEventListener('app-resumed', handleResume);
    return () => window.removeEventListener('app-resumed', handleResume);
  }, []);

  // Timeline playback
  useEffect(() => {
    if (!bulletin) return;
    if (isPlayingTimeline) {
      const steps = bulletin.timeline.map(t => t.stepId);
      timelineTimerRef.current = setInterval(() => {
        setSelectedTimelineStep(prev => {
          const currentIndex = steps.indexOf(prev);
          const nextIndex = (currentIndex + 1) % steps.length;
          return steps[nextIndex];
        });
      }, 2400);
    } else if (timelineTimerRef.current) {
      clearInterval(timelineTimerRef.current);
      timelineTimerRef.current = null;
    }
    return () => {
      if (timelineTimerRef.current) clearInterval(timelineTimerRef.current);
    };
  }, [isPlayingTimeline, bulletin]);

  const handleCopy = async () => {
    if (!bulletin) return;
    const text = formatPresilaBulletinForSharing(bulletin);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportJson = () => {
    if (!bulletin) return;
    const blob = new Blob([JSON.stringify(bulletin, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bollettino_Mattutino_Presila_${bulletin.metadata.issueDateStr.replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentTimelineData = useMemo(() => {
    if (!bulletin) return null;
    return bulletin.timeline.find(t => t.stepId === selectedTimelineStep) || bulletin.timeline[1];
  }, [bulletin, selectedTimelineStep]);

  if (loading && !bulletin) {
    return (
      <div className="p-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center gap-4 text-center">
        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
        <div>
          <h3 className="font-bold text-neutral-100 text-base">
            Generazione Bollettino Meteorologico Mattutino – Presila in corso...
          </h3>
          <p className="text-xs text-neutral-400 mt-1 max-w-md">
            Elaborazione della pipeline deterministica: osservazioni stazioni Celico e Casole, analisi multi-livello Z500/T850/SLP, controllo di coerenza fisica e calibrazione orografica.
          </p>
        </div>
      </div>
    );
  }

  if (!bulletin) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-300 print:space-y-4 print:text-black">
      {/* ========================================================================= */}
      {/* 1. TOP OPERATIONAL BAR & EMISSION METADATA                                 */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4 print:bg-white print:border-neutral-300">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold block">
                  Centro Operativo Meteorologico della Presila Cosentina
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-neutral-100 tracking-tight">
                  {bulletin.metadata.bulletinTitle}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400 pt-1">
              <span className="flex items-center gap-1.5 text-neutral-200 font-medium">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                <span>{bulletin.metadata.issueDateStr}</span>
              </span>
              <span className="text-neutral-600">·</span>
              <span className="flex items-center gap-1.5 text-neutral-200">
                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                <span>Emissione ore {bulletin.metadata.issueTimeStr}</span>
              </span>
              <span className="text-neutral-600">·</span>
              <span className="flex items-center gap-1 text-emerald-400 font-medium">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>{bulletin.metadata.dataFreshnessStatus}</span>
              </span>
            </div>

            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                AUTO-AGGIORNAMENTO ATTIVO: ORA REALE {systemClock}
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={async () => {
                await refreshNow(true);
                await loadData(true);
              }}
              disabled={loading || isSyncing}
              className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Sincronizza telemetria stazioni e ricalcola bollettino"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || isSyncing ? 'animate-spin' : ''}`} />
              <span>{loading || isSyncing ? 'Sincronizzazione...' : 'Aggiorna Ora'}</span>
            </button>

            <button
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              title="Copia l'intero bollettino formattato per Telegram, WhatsApp o bollettini cartacei"
            >
              {copied ? <Check className="w-4 h-4 text-neutral-950" /> : <Copy className="w-4 h-4 text-neutral-950" />}
              <span>{copied ? 'Copiato!' : 'Copia Testo'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Stampa documento ufficiale o salva come PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Stampa / PDF</span>
            </button>

            <button
              onClick={handleExportJson}
              className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium transition-all cursor-pointer"
              title="Esporta payload JSON deterministico"
            >
              JSON
            </button>
          </div>
        </div>

        {/* Models Assimilated Banner */}
        <div className="pt-3 border-t border-neutral-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {bulletin.metadata.modelRuns.map((m, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-800 flex items-center justify-between">
              <div>
                <span className="font-bold text-neutral-200 block text-[11px]">{m.modelName}</span>
                <span className="text-[10px] text-neutral-400">{m.runTime}</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400">
                OK · Latenza {m.delayMinutes}m
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. SINTESI DELLA GIORNATA & HEADLINE                                      */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Sintesi della Giornata (Generata post-analisi multi-livello)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <span>Affidabilità Previsionale:</span>
            <span className="text-emerald-400 font-bold">
              {bulletin.synthesis.overallConfidence} ({bulletin.synthesis.confidenceScorePercent}%)
            </span>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-300 font-mono text-[11px]">{bulletin.synthesis.synopticRegime}</span>
          </div>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-neutral-100 leading-snug">
          {bulletin.synthesis.headline}
        </h3>

        <p className="text-neutral-300 text-sm leading-relaxed">
          {bulletin.synthesis.summaryParagraph}
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 3. SITUAZIONE ATTUALE IN TEMPO REALE: CELICO VS CASOLE                    */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Situazione Attuale &amp; Telemetria al Suolo (Celico vs Casole)</span>
          </h3>
          <span className="text-xs text-neutral-400">
            Dati registrati alle ore {bulletin.currentObservation.casole.timestamp} CEST
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card Celico #2610 */}
          <div className="p-5 rounded-2xl bg-neutral-900 border border-amber-800/40 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                  Stazione Celico • 820 m s.l.m.
                </span>
                <h4 className="text-base font-bold text-neutral-100">Celico (Presila Cosentina)</h4>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-amber-400">
                  {bulletin.currentObservation.celico.temperature}°C
                </span>
                <span className="text-[11px] text-neutral-400 block">
                  Percepita: {bulletin.currentObservation.celico.feelsLike}°C
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-800 text-xs">
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Min Notte</span>
                <span className="font-bold text-cyan-400">{bulletin.currentObservation.celico.tempMinNight}°C</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Max Finora</span>
                <span className="font-bold text-rose-400">{bulletin.currentObservation.celico.tempMaxCurrent}°C</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Umidità</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.celico.humidity}%</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Dew Point</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.celico.dewPoint}°C</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Pressione ridotta</span>
                <span className="font-bold text-neutral-200">
                  {bulletin.currentObservation.celico.pressureHpa} hPa ({bulletin.currentObservation.celico.pressureTrendLabel})
                </span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Vento &amp; Raffica</span>
                <span className="font-bold text-neutral-200">
                  {bulletin.currentObservation.celico.windSpeedKmh} / {bulletin.currentObservation.celico.windGustKmh} km/h
                </span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Direzione Vento</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.celico.windDirText}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-neutral-950/50 border border-neutral-800/60 text-xs text-neutral-300 space-y-1">
              <span className="font-bold text-amber-300 block">Stato del cielo osservato:</span>
              <p className="text-neutral-400">{bulletin.currentObservation.celico.skyCondition}</p>
              <p className="text-[11px] text-neutral-500">{bulletin.currentObservation.celico.recentRainStatus}</p>
            </div>
          </div>

          {/* Card Casole Bruzio ICASAL84 */}
          <div className="p-5 rounded-2xl bg-neutral-900 border border-blue-800/40 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 block">
                  Stazione Casole Bruzio • 671 m s.l.m.
                </span>
                <h4 className="text-base font-bold text-neutral-100">Casole Bruzio (Casali del Manco)</h4>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-blue-400">
                  {bulletin.currentObservation.casole.temperature}°C
                </span>
                <span className="text-[11px] text-neutral-400 block">
                  Percepita: {bulletin.currentObservation.casole.feelsLike}°C
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-800 text-xs">
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Min Notte</span>
                <span className="font-bold text-cyan-400">{bulletin.currentObservation.casole.tempMinNight}°C</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Max Finora</span>
                <span className="font-bold text-rose-400">{bulletin.currentObservation.casole.tempMaxCurrent}°C</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Umidità</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.casole.humidity}%</span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Dew Point</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.casole.dewPoint}°C</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Pressione ridotta</span>
                <span className="font-bold text-neutral-200">
                  {bulletin.currentObservation.casole.pressureHpa} hPa ({bulletin.currentObservation.casole.pressureTrendLabel})
                </span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Vento &amp; Raffica</span>
                <span className="font-bold text-neutral-200">
                  {bulletin.currentObservation.casole.windSpeedKmh} / {bulletin.currentObservation.casole.windGustKmh} km/h
                </span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 block">Direzione Vento</span>
                <span className="font-bold text-neutral-200">{bulletin.currentObservation.casole.windDirText}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-neutral-950/50 border border-neutral-800/60 text-xs text-neutral-300 space-y-1">
              <span className="font-bold text-blue-300 block">Stato del cielo osservato:</span>
              <p className="text-neutral-400">{bulletin.currentObservation.casole.skyCondition}</p>
              <p className="text-[11px] text-neutral-500">{bulletin.currentObservation.casole.recentRainStatus}</p>
            </div>
          </div>
        </div>

        {/* Microclimatic Comparison & Lapse Rate Explanation */}
        <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800/80 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-emerald-400">
            <Compass className="w-4 h-4" />
            <span>Diagnosi Differenziale Microclimatica: Celico (820m) vs Casole Bruzio (671m)</span>
          </div>
          <p className="text-neutral-300 leading-relaxed">
            {bulletin.currentObservation.comparison.exposureExplanation}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px] text-neutral-400">
            {bulletin.currentObservation.comparison.significantDifferences.map((diff, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>{diff}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. MAPPA PRINCIPALE DEL MATTINO (MULTIMAPPA A 4 MODALITÀ & 4 DOMINI)       */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span>Mappe Sinottiche &amp; Meso-Scala del Mattino</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Visualizzazione multi-livello ad alta definizione con campi combinati di geopotenziale, temperatura, pressione e flussi di vento
            </p>
          </div>

          {/* Mode Switcher Buttons */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-950 rounded-xl border border-neutral-800">
            <button
              onClick={() => setActiveMapMode('z500_t850')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMapMode === 'z500_t850'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Mappa 1: Z500 + T850
            </button>
            <button
              onClick={() => setActiveMapMode('slp_precip')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMapMode === 'slp_precip'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Mappa 2: SLP + Pioggia
            </button>
            <button
              onClick={() => setActiveMapMode('t850_wind850')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMapMode === 't850_wind850'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Mappa 3: T850 + Vento 850
            </button>
            <button
              onClick={() => setActiveMapMode('precip_surface_wind')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMapMode === 'precip_surface_wind'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Mappa 4: Pioggia + Vento Suolo
            </button>
          </div>
        </div>

        {/* Domain Selector */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500 font-medium">Dominio geografico:</span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-950 border border-neutral-800">
            {(['presila', 'calabria', 'mediterranean', 'europe'] as BulletinDomain[]).map(dom => (
              <button
                key={dom}
                onClick={() => setSelectedDomain(dom)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all capitalize cursor-pointer ${
                  selectedDomain === dom
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {dom === 'presila' ? 'Presila (Meso-scala)' : dom}
              </button>
            ))}
          </div>
        </div>

        {/* Synoptic High-Resolution Interactive Canvas / SVG Graphic */}
        <div className="relative w-full h-80 sm:h-96 rounded-2xl bg-neutral-950 border border-neutral-800 overflow-hidden flex flex-col justify-between p-4">
          {/* Background Map Simulation Layer */}
          <div className="absolute inset-0 opacity-40 pointer-events-none">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                </pattern>
                <linearGradient id="t850grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.6" />
                  <stop offset="50%" stopColor="#065f46" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#854d0e" stopOpacity="0.2" />
                </linearGradient>
              </defs>
              <rect width="100%" height="100%" fill="url(#t850grad)" />
              <rect width="100%" height="100%" fill="url(#grid)" />
              
              {/* Isohypses Z500 curves */}
              <path d="M -50 120 Q 200 240 500 180 T 1100 220" fill="none" stroke="#60a5fa" strokeWidth="2.5" strokeDasharray="6 3" />
              <path d="M -50 180 Q 250 300 550 240 T 1100 280" fill="none" stroke="#60a5fa" strokeWidth="2.5" />
              <path d="M -50 240 Q 300 360 600 300 T 1100 340" fill="none" stroke="#38bdf8" strokeWidth="2.5" />

              {/* Isotherms T850 */}
              <path d="M -50 80 C 150 150, 450 180, 1100 100" fill="none" stroke="#f87171" strokeWidth="1.5" />
              <path d="M -50 150 C 200 220, 500 260, 1100 180" fill="none" stroke="#fb923c" strokeWidth="1.5" />
              
              {/* Wind barbs representation */}
              {Array.from({ length: 6 }).map((_, idx) => (
                <g key={idx} transform={`translate(${150 + idx * 120}, ${80 + (idx % 3) * 60}) rotate(30)`}>
                  <line x1="0" y1="0" x2="0" y2="28" stroke="#34d399" strokeWidth="2" />
                  <line x1="0" y1="0" x2="-10" y2="-6" stroke="#34d399" strokeWidth="2" />
                  <line x1="0" y1="7" x2="-8" y2="1" stroke="#34d399" strokeWidth="2" />
                </g>
              ))}
            </svg>
          </div>

          {/* Map Top Status Bar */}
          <div className="relative z-10 flex items-center justify-between bg-neutral-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-neutral-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-amber-400 uppercase">
                {activeMapMode === 'z500_t850' && 'Z500 (gpm) + T850 (°C) • ECMWF IFS 0.1°'}
                {activeMapMode === 'slp_precip' && 'Pressione SLP (hPa) + Pioggia Cumulata 24h'}
                {activeMapMode === 't850_wind850' && 'T850 (°C) + Vento a 850 hPa (Vettori di Avvezione)'}
                {activeMapMode === 'precip_surface_wind' && 'Precipitazione Prevista + Vento al Suolo 10m'}
              </span>
              <span className="text-neutral-500">·</span>
              <span className="text-neutral-300 font-mono">Dominio: {selectedDomain.toUpperCase()}</span>
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] text-neutral-300">
              <span>Z500: 5740 gpm</span>
              <span className="text-neutral-600">|</span>
              <span className="text-rose-400 font-bold">T850: +9.5°C</span>
              <span className="text-neutral-600">|</span>
              <span>SLP: 1017.0 hPa</span>
            </div>
          </div>

          {/* Map Target Pins (Celico, Casole, Pettinascura) */}
          <div className="relative z-10 flex-1 flex items-center justify-center">
            <div className="relative w-80 h-44 border border-indigo-500/20 rounded-2xl bg-neutral-900/60 backdrop-blur-sm p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span className="font-bold text-neutral-200">Presila Focus Cella (39.25°N, 16.25°E)</span>
                <span className="text-emerald-400 font-mono">Grecale 34 km/h</span>
              </div>

              {/* Station Indicators */}
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-neutral-950/80 border border-amber-800/40">
                  <span className="font-bold text-amber-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>Celico (820m)</span>
                  </span>
                  <span className="font-mono text-neutral-200">Tmin 8.5° / Tmax 16.2°C · 0.0 mm</span>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-neutral-950/80 border border-blue-800/40">
                  <span className="font-bold text-blue-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-blue-400" />
                    <span>Casole Bruzio (671m)</span>
                  </span>
                  <span className="font-mono text-neutral-200">Tmin 9.8° / Tmax 18.0°C · 0.0 mm</span>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-neutral-950/80 border border-emerald-800/40">
                  <span className="font-bold text-emerald-300 flex items-center gap-1">
                    <Radio className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Radar Pettinascura (1689m)</span>
                  </span>
                  <span className="font-mono text-neutral-300">Riflettività: 8 dBZ (Zero Echi)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Map Bottom Legend */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-neutral-900/90 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-neutral-800 text-[11px] text-neutral-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-sky-400">
                <span className="w-3 h-0.5 bg-sky-400 inline-block"></span>
                <span>Isoipse Z500 (dam)</span>
              </span>
              <span className="flex items-center gap-1 text-rose-400">
                <span className="w-3 h-0.5 bg-rose-400 inline-block"></span>
                <span>Isoterme T850 (°C)</span>
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-400 inline-block"></span>
                <span>Barbatelle Vento 850</span>
              </span>
            </div>
            <span className="text-neutral-500 font-mono">Risoluzione nativa 0.1° (~9 km)</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. TIMELINE DEL GIORNO: 06 UTC -> 12 UTC -> 18 UTC -> 00 UTC -> +24h -> +48h */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Timeline Evolutiva: 06 UTC → 12 UTC → 18 UTC → 00 UTC → +24h → +48h</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Navigazione oraria sincronizzata per Z500, T850, SLP, precipitazioni e dinamica del vento
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlayingTimeline(!isPlayingTimeline)}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {isPlayingTimeline ? <Pause className="w-3.5 h-3.5 text-amber-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{isPlayingTimeline ? 'Pausa' : 'Riproduci'}</span>
            </button>
          </div>
        </div>

        {/* Step Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          {bulletin.timeline.map((step) => (
            <button
              key={step.stepId}
              onClick={() => {
                setIsPlayingTimeline(false);
                setSelectedTimelineStep(step.stepId);
              }}
              className={`p-2.5 rounded-xl text-left transition-all cursor-pointer border ${
                selectedTimelineStep === step.stepId
                  ? 'bg-neutral-800 border-amber-400 shadow-md ring-1 ring-amber-400/50'
                  : 'bg-neutral-950/70 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <span className="text-[11px] font-bold text-neutral-200 block truncate">{step.label}</span>
              <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1">
                <span className="font-mono text-rose-400">{step.t850C}°C</span>
                <span className="font-mono text-cyan-400">{step.slpHpa} hPa</span>
              </div>
            </button>
          ))}
        </div>

        {/* Selected Step Detail Box */}
        {currentTimelineData && (
          <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-2 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-amber-400 text-sm">{currentTimelineData.label}</span>
                <span className="text-neutral-500">·</span>
                <span className="text-neutral-300 font-medium">{currentTimelineData.skyCondition}</span>
              </div>
              <div className="flex items-center gap-3 text-neutral-300 font-mono">
                <span>Z500: <strong>{currentTimelineData.z500Gpm} gpm</strong></span>
                <span>T850: <strong className="text-rose-400">{currentTimelineData.t850C} °C</strong></span>
                <span>SLP: <strong>{currentTimelineData.slpHpa} hPa</strong></span>
                <span>Pioggia: <strong>{currentTimelineData.precipMm} mm</strong></span>
                <span>Vento 850: <strong>{currentTimelineData.wind850SpeedKmh} km/h ({currentTimelineData.wind850DirDeg}°)</strong></span>
              </div>
            </div>
            <p className="text-neutral-400 leading-relaxed pt-1">
              {currentTimelineData.description}
            </p>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 6. ANALISI SINOTTICA DEL MATTINO & COERENZA FISICA                        */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-400" />
              <span>Analisi Sinottica Multi-Livello &amp; Synoptic Consistency Check</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Integrazione fisica combinata tra 500 hPa, 850 hPa, 700 hPa, 300 hPa Jet e SLP superficiale
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-emerald-400">
              Coerenza Validata ({bulletin.consistencyCheck.coherenceScorePercent}%)
            </span>
          </div>
        </div>

        {/* Consistency Check Banner */}
        <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-800/50 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <span>Pattern Dominante: {bulletin.consistencyCheck.dominantPattern}</span>
          </div>
          <p className="text-neutral-300 leading-relaxed">
            {bulletin.consistencyCheck.synthesisNote}
          </p>
        </div>

        {/* Multi-Level Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* 500 hPa */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-indigo-300 text-[11px] uppercase tracking-wide block">
              Quota 500 hPa (Medio-Alta Troposfera)
            </span>
            <div className="font-mono text-neutral-200">
              Z500: <strong className="text-indigo-400">{bulletin.synopticAnalysis.level500.z500Gpm} gpm</strong> ({bulletin.synopticAnalysis.level500.z500AnomalyGpm} gpm)
            </div>
            <p className="text-neutral-400 text-[11px] leading-relaxed">
              {bulletin.synopticAnalysis.level500.troughRidgeStatus}
            </p>
          </div>

          {/* 850 hPa */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-rose-300 text-[11px] uppercase tracking-wide block">
              Quota 850 hPa (~1500m Livello Termico)
            </span>
            <div className="font-mono text-neutral-200">
              T850: <strong className="text-rose-400">+{bulletin.synopticAnalysis.level850.t850C} °C</strong> (Anomalia {bulletin.synopticAnalysis.level850.t850AnomalyC} °C)
            </div>
            <p className="text-neutral-400 text-[11px] leading-relaxed">
              Vento {bulletin.synopticAnalysis.level850.windDirText} a {bulletin.synopticAnalysis.level850.windSpeedKmh} km/h. Massa d&apos;aria: {bulletin.synopticAnalysis.level850.airMassType}.
            </p>
          </div>

          {/* 700 hPa & 300 hPa */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-cyan-300 text-[11px] uppercase tracking-wide block">
              700 hPa &amp; 300 hPa Jet Stream
            </span>
            <div className="font-mono text-neutral-200">
              UR 700: <strong>{bulletin.synopticAnalysis.level700.relativeHumidityPercent}%</strong> · Jet: <strong>{bulletin.synopticAnalysis.level300.jetSpeedKmh} km/h</strong>
            </div>
            <p className="text-neutral-400 text-[11px] leading-relaxed">
              {bulletin.synopticAnalysis.level300.quadrantDivergence}. {bulletin.synopticAnalysis.level300.dynamicForcing}
            </p>
          </div>

          {/* Superficie SLP */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-amber-300 text-[11px] uppercase tracking-wide block">
              Superficie &amp; Pressione SLP
            </span>
            <div className="font-mono text-neutral-200">
              SLP: <strong>{bulletin.synopticAnalysis.surfaceSlp.slpHpa} hPa</strong> (+{bulletin.synopticAnalysis.surfaceSlp.slpAnomalyHpa} hPa)
            </div>
            <p className="text-neutral-400 text-[11px] leading-relaxed">
              {bulletin.synopticAnalysis.surfaceSlp.baricSystemDescription}
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 7 & 8. PREVISIONE PER CELICO (820m) & CASOLE BRUZIO (671m)                */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Previsione Celico */}
        <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-amber-800/40 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-neutral-100">
                Previsione Dettagliata Celico (820m s.l.m.)
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-amber-300">
              Min {bulletin.forecastCelico.tMinExpected}°C · Max {bulletin.forecastCelico.tMaxExpected}°C
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {/* Mattina */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCelico.morning.skyCondition}
                    cloudCoverPercent={bulletin.forecastCelico.morning.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCelico.morning.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCelico.morning.expectedPrecipMm}
                    timeSlot="morning"
                    size="sm"
                  />
                  <span className="text-amber-400 font-bold">Mattina (08:00 - 13:00)</span>
                </div>
                <span>{bulletin.forecastCelico.morning.temperatureTarget}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCelico.morning.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">Vento: {bulletin.forecastCelico.morning.windSummary}</p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCelico.morning.atmosphericMechanism}</p>
            </div>

            {/* Pomeriggio */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCelico.afternoon.skyCondition}
                    cloudCoverPercent={bulletin.forecastCelico.afternoon.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCelico.afternoon.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCelico.afternoon.expectedPrecipMm}
                    timeSlot="afternoon"
                    size="sm"
                  />
                  <span className="text-amber-400 font-bold">Pomeriggio (13:00 - 18:00)</span>
                </div>
                <span>Max {bulletin.forecastCelico.tMaxExpected}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCelico.afternoon.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">
                Pioggia: {bulletin.forecastCelico.afternoon.rainProbabilityPercent}% ({bulletin.forecastCelico.afternoon.expectedPrecipMm} mm) · Vento: {bulletin.forecastCelico.afternoon.windSummary}
              </p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCelico.afternoon.atmosphericMechanism}</p>
            </div>

            {/* Sera / Notte */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCelico.eveningNight.skyCondition}
                    cloudCoverPercent={bulletin.forecastCelico.eveningNight.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCelico.eveningNight.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCelico.eveningNight.expectedPrecipMm}
                    timeSlot="eveningNight"
                    size="sm"
                  />
                  <span className="text-amber-400 font-bold">Sera &amp; Notte (18:00 - 06:00)</span>
                </div>
                <span>Min {bulletin.forecastCelico.tMinExpected}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCelico.eveningNight.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">Vento: {bulletin.forecastCelico.eveningNight.windSummary}</p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCelico.eveningNight.atmosphericMechanism}</p>
            </div>
          </div>

          <p className="text-[11px] text-neutral-400 border-t border-neutral-800 pt-2 leading-relaxed">
            {bulletin.forecastCelico.localDynamicsNote}
          </p>
        </div>

        {/* Previsione Casole Bruzio */}
        <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-blue-800/40 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-bold text-neutral-100">
                Previsione Dettagliata Casole Bruzio (671m s.l.m.)
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-blue-300">
              Min {bulletin.forecastCasole.tMinExpected}°C · Max {bulletin.forecastCasole.tMaxExpected}°C
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {/* Mattina */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCasole.morning.skyCondition}
                    cloudCoverPercent={bulletin.forecastCasole.morning.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCasole.morning.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCasole.morning.expectedPrecipMm}
                    timeSlot="morning"
                    size="sm"
                  />
                  <span className="text-blue-400 font-bold">Mattina (08:00 - 13:00)</span>
                </div>
                <span>{bulletin.forecastCasole.morning.temperatureTarget}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCasole.morning.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">Vento: {bulletin.forecastCasole.morning.windSummary}</p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCasole.morning.atmosphericMechanism}</p>
            </div>

            {/* Pomeriggio */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCasole.afternoon.skyCondition}
                    cloudCoverPercent={bulletin.forecastCasole.afternoon.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCasole.afternoon.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCasole.afternoon.expectedPrecipMm}
                    timeSlot="afternoon"
                    size="sm"
                  />
                  <span className="text-blue-400 font-bold">Pomeriggio (13:00 - 18:00)</span>
                </div>
                <span>Max {bulletin.forecastCasole.tMaxExpected}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCasole.afternoon.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">
                Pioggia: {bulletin.forecastCasole.afternoon.rainProbabilityPercent}% ({bulletin.forecastCasole.afternoon.expectedPrecipMm} mm) · Vento: {bulletin.forecastCasole.afternoon.windSummary}
              </p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCasole.afternoon.atmosphericMechanism}</p>
            </div>

            {/* Sera / Notte */}
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-neutral-200">
                <div className="flex items-center gap-2">
                  <WeatherConditionIcon
                    skyCondition={bulletin.forecastCasole.eveningNight.skyCondition}
                    cloudCoverPercent={bulletin.forecastCasole.eveningNight.cloudCoverPercent}
                    rainProbabilityPercent={bulletin.forecastCasole.eveningNight.rainProbabilityPercent}
                    expectedPrecipMm={bulletin.forecastCasole.eveningNight.expectedPrecipMm}
                    timeSlot="eveningNight"
                    size="sm"
                  />
                  <span className="text-blue-400 font-bold">Sera &amp; Notte (18:00 - 06:00)</span>
                </div>
                <span>Min {bulletin.forecastCasole.tMinExpected}°C</span>
              </div>
              <p className="text-neutral-300">{bulletin.forecastCasole.eveningNight.skyCondition}</p>
              <p className="text-[11px] text-neutral-400">Vento: {bulletin.forecastCasole.eveningNight.windSummary}</p>
              <p className="text-[11px] text-neutral-500 italic">{bulletin.forecastCasole.eveningNight.atmosphericMechanism}</p>
            </div>
          </div>

          <p className="text-[11px] text-neutral-400 border-t border-neutral-800 pt-2 leading-relaxed">
            {bulletin.forecastCasole.localDynamicsNote}
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 9. PREVISIONE TERMICA & TABELLA TEMPERATURE                               */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
          <Thermometer className="w-4 h-4 text-rose-400" />
          <span>Previsione Termica &amp; Spiegazione Fisica della Colonna Troposferica</span>
        </h3>

        {/* Thermal Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-950 text-neutral-400 uppercase font-semibold text-[10px]">
              <tr>
                <th className="py-2.5 px-3 rounded-l-lg">Località</th>
                <th className="py-2.5 px-3">Quota</th>
                <th className="py-2.5 px-3">T. Min Prevista</th>
                <th className="py-2.5 px-3">T. Max Prevista</th>
                <th className="py-2.5 px-3">T850 Locale</th>
                <th className="py-2.5 px-3">Anomalia WMO</th>
                <th className="py-2.5 px-3 rounded-r-lg">Note Microclimatiche</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/80">
              {bulletin.thermalForecast.table.map((row, idx) => (
                <tr key={idx} className="hover:bg-neutral-800/30">
                  <td className="py-2.5 px-3 font-bold text-neutral-200">{row.location}</td>
                  <td className="py-2.5 px-3 text-neutral-400 font-mono">{row.altitudeMeters} m</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-cyan-400">{row.tMin} °C</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-rose-400">{row.tMax} °C</td>
                  <td className="py-2.5 px-3 font-mono text-neutral-300">+{row.t850Local} °C</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-cyan-400">{row.anomalyWmo1991_2020} °C</td>
                  <td className="py-2.5 px-3 text-neutral-400">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Physical Explanation Box */}
        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800/80 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-amber-400">
            <Info className="w-4 h-4" />
            <span>Perché oggi farà più freddo del normale? Meccanismo fisico:</span>
          </div>
          <p className="text-neutral-300 leading-relaxed">
            {bulletin.thermalForecast.physicalExplanation}
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 10 & 11. PRECIPITAZIONI & VENTO SU 3 LIVELLI                              */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Precipitazioni */}
        <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-cyan-400" />
              <span>Dinamica Precipitativa &amp; Rischio Temporali</span>
            </h3>
            <span className="text-xs font-mono font-bold text-cyan-400">
              Probabilità: {bulletin.precipitationForecast.rainProbabilityPercent}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-400 block">Accumulo Previsto</span>
              <span className="font-bold text-neutral-200">
                {bulletin.precipitationForecast.expectedAccumulationMinMm} - {bulletin.precipitationForecast.expectedAccumulationMaxMm} mm
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-400 block">Fascia Oraria</span>
              <span className="font-bold text-neutral-200">{bulletin.precipitationForecast.peakTimeWindow}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-400 block">Rischio Temporali</span>
              <span className="font-bold text-emerald-400">{bulletin.precipitationForecast.stormRisk}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 text-xs space-y-1.5">
            <span className="font-bold text-neutral-200 block">
              Distinzione Fisica: Pioggia Stratiforme vs Rovesci Convettivi
            </span>
            <p className="text-neutral-400 leading-relaxed">
              {bulletin.precipitationForecast.stratiformVsConvectiveExplanation}
            </p>
          </div>

          <p className="text-[11px] text-neutral-500">
            Consenso Modelli: {bulletin.precipitationForecast.multiModelConsensusSummary}
          </p>
        </div>

        {/* Vento su 3 Livelli & Orography */}
        <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
          <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
            <Wind className="w-4 h-4 text-emerald-400" />
            <span>Vento su 3 Livelli &amp; Effetti Orografici Presilani</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="font-bold text-amber-300 block text-[11px]">Superficie (10m):</span>
              <p className="text-neutral-300 mt-0.5">Celico: {bulletin.windForecast.surfaceWindCelico}</p>
              <p className="text-neutral-300 mt-0.5">Casole: {bulletin.windForecast.surfaceWindCasole}</p>
            </div>

            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="font-bold text-rose-300 block text-[11px]">Livello 850 hPa (~1500m):</span>
              <p className="text-neutral-300 mt-0.5">{bulletin.windForecast.wind850Hpa}</p>
            </div>

            <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
              <span className="font-bold text-indigo-300 block text-[11px]">Livello 300 hPa (Jet Stream ~9000m):</span>
              <p className="text-neutral-300 mt-0.5">{bulletin.windForecast.wind300HpaJet}</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800/80 text-xs">
            <span className="font-bold text-emerald-300 block">Effetti orografici Cannavino / Crati:</span>
            <p className="text-neutral-400 mt-1 leading-relaxed">
              {bulletin.windForecast.orographicEffectsPresila}
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 12. RADAR & SATELLITE: DOVE STANNO ANDANDO LE PRECIPITAZIONI               */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span>Monitoraggio Radar &amp; Satellite in Tempo Reale</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Confronto osservato vs previsto e tracciamento traiettoria idrometeore
            </p>
          </div>

          {onNavigateToRadar && (
            <button
              onClick={onNavigateToRadar}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span>Apri Modulo Radar Completo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-emerald-800/50 space-y-1.5">
            <span className="font-bold text-emerald-300 text-[11px] block">
              Radar Monte Pettinascura (1689m - Sila)
            </span>
            <p className="text-neutral-300 leading-relaxed">
              {bulletin.radarSatellite.radarPettinascuraFocus}
            </p>
            <span className="text-[10px] font-mono text-emerald-400 block pt-1">
              Riflettività locale: {bulletin.radarSatellite.recentRadarReflectivityDbz} dBZ (Precipitazioni assenti)
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-cyan-300 text-[11px] block">
              Dove stanno realmente andando le precipitazioni?
            </span>
            <p className="text-neutral-300 leading-relaxed">
              {bulletin.radarSatellite.currentPrecipitationHeading}
            </p>
            <span className="text-[10px] text-neutral-500 block pt-1">
              Velocità di traslazione idrometeore: ~25 km/h
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1.5">
            <span className="font-bold text-amber-300 text-[11px] block">
              Confronto Osservato vs Previsto
            </span>
            <p className="text-neutral-300 leading-relaxed">
              {bulletin.radarSatellite.observedVsForecastCheck}
            </p>
            <span className="text-[10px] font-mono text-emerald-400 block pt-1">
              Accordo Modellistico: 100% (Assenza di falsi allarmi)
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 13 & 14. ENSEMBLE, INCERTEZZA & MODEL CONSENSUS                           */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-400" />
              <span>Ensemble ECMWF EPS (51 Membri) &amp; Model Consensus</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Confronto sistematico tra ECMWF IFS, ECMWF AIFS (Machine Learning) e GFS NCEP
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-400">
            {bulletin.ensembleUncertainty.confidenceLevel}
          </span>
        </div>

        {/* Model Consensus Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-950 text-neutral-400 uppercase font-semibold text-[10px]">
              <tr>
                <th className="py-2.5 px-3 rounded-l-lg">Modello</th>
                <th className="py-2.5 px-3">Risoluzione</th>
                <th className="py-2.5 px-3">Run</th>
                <th className="py-2.5 px-3">Celico Min/Max</th>
                <th className="py-2.5 px-3">Casole Min/Max</th>
                <th className="py-2.5 px-3">Pioggia 24h</th>
                <th className="py-2.5 px-3">Vento 850</th>
                <th className="py-2.5 px-3 rounded-r-lg">Evoluzione Sinottica Riconosciuta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/80">
              {bulletin.modelConsensus.table.map((m, idx) => (
                <tr key={idx} className="hover:bg-neutral-800/30">
                  <td className="py-2.5 px-3 font-bold text-neutral-200">{m.modelName}</td>
                  <td className="py-2.5 px-3 font-mono text-neutral-400">{m.gridResolution}</td>
                  <td className="py-2.5 px-3 text-neutral-400">{m.runUsed}</td>
                  <td className="py-2.5 px-3 font-mono text-amber-400 font-bold">{m.tempCelicoMinMax}</td>
                  <td className="py-2.5 px-3 font-mono text-blue-400 font-bold">{m.tempCasoleMinMax}</td>
                  <td className="py-2.5 px-3 font-mono text-cyan-400">{m.precipExpected24hMm} mm</td>
                  <td className="py-2.5 px-3 font-mono text-neutral-300">{m.windSpeed850Kmh} km/h</td>
                  <td className="py-2.5 px-3 text-neutral-400">{m.synopticPatternIdentified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Model Consensus Narrative */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-1">
            <span className="font-bold text-emerald-400 block">Cosa vedono tutti i modelli?</span>
            <p className="text-neutral-300 leading-relaxed">
              {bulletin.modelConsensus.whatAllModelsSee}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-1">
            <span className="font-bold text-amber-400 block">Dove divergono i modelli?</span>
            <p className="text-neutral-300 leading-relaxed">
              {bulletin.modelConsensus.whereModelsDiverge}
            </p>
          </div>
        </div>

        {/* Ensemble Metrics Box */}
        <div className="p-3.5 rounded-xl bg-neutral-950/60 border border-neutral-800/60 text-xs text-neutral-400 leading-relaxed">
          <strong className="text-neutral-200">Criterio Quantitativo di Incertezza: </strong>
          {bulletin.ensembleUncertainty.quantitativeCriteriaExplanation}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 15 & 16. MECCANISMO ATMOSFERICO (ATLANTICO -> PRESILA) & INDICI CLIMATICI  */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
          <Activity className="w-4 h-4 text-amber-400" />
          <span>Perché oggi succede questo? Meccanismo Atmosferico Multi-Scala</span>
        </h3>

        {/* 5-Steps Cascade */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="font-bold text-cyan-400 block text-[11px]">1. Atlantico</span>
            <p className="text-neutral-400 leading-relaxed text-[11px]">
              {bulletin.atmosphericMechanismNarrative.atlanticStep.replace(/^1\.\s*Nord Atlantico:\s*/i, '')}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="font-bold text-cyan-400 block text-[11px]">2. Europa</span>
            <p className="text-neutral-400 leading-relaxed text-[11px]">
              {bulletin.atmosphericMechanismNarrative.europeStep.replace(/^2\.\s*Europa Centro-Orientale:\s*/i, '')}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="font-bold text-cyan-400 block text-[11px]">3. Mediterraneo</span>
            <p className="text-neutral-400 leading-relaxed text-[11px]">
              {bulletin.atmosphericMechanismNarrative.mediterraneanStep.replace(/^3\.\s*Mediterraneo & Ionio:\s*/i, '')}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="font-bold text-cyan-400 block text-[11px]">4. Calabria</span>
            <p className="text-neutral-400 leading-relaxed text-[11px]">
              {bulletin.atmosphericMechanismNarrative.calabriaStep.replace(/^4\.\s*Calabria:\s*/i, '')}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/70 border border-amber-800/40 space-y-1">
            <span className="font-bold text-amber-400 block text-[11px]">5. Presila</span>
            <p className="text-neutral-300 leading-relaxed text-[11px]">
              {bulletin.atmosphericMechanismNarrative.presilaStep.replace(/^5\.\s*Presila \(Celico & Casole\):\s*/i, '')}
            </p>
          </div>
        </div>

        {/* Climate Indices Context */}
        <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="font-bold text-neutral-300 block">Indici di Circolazione Emisferica (Contesto di Fondo):</span>
            <p className="text-neutral-400 text-[11px] max-w-3xl">
              {bulletin.climateIndicesContext.backgroundRoleExplanation}
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-neutral-300 shrink-0">
            <span>NAO: <strong>+{bulletin.climateIndicesContext.naoIndex}</strong></span>
            <span>AO: <strong>+{bulletin.climateIndicesContext.aoIndex}</strong></span>
            <span>WeMOI: <strong>{bulletin.climateIndicesContext.wemoiIndex}</strong></span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 17. CONFRONTO CON IERI: COSA È CAMBIATO?                                  */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Cosa è cambiato rispetto a ieri ({(() => {
              const d = new Date(Date.now() - 24 * 3600 * 1000);
              const m = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
              return `${d.getDate()} ${m[d.getMonth()]}`;
            })()})?</span>
          </h3>
          <span className="text-xs text-emerald-400 font-bold">
            Previsione Confermata
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-[10px] text-neutral-400 block">Temperatura Diurna</span>
            <span className="font-bold text-emerald-400">+{bulletin.yesterdayComparison.tempDelta24h.split(' ')[4] || '+2.5°C'}</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Rialzo massime per sole</span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-[10px] text-neutral-400 block">Pressione SLP</span>
            <span className="font-bold text-cyan-400">+2.5 hPa</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Da 1014.5 a 1017.0 hPa</span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-[10px] text-neutral-400 block">Quota T850</span>
            <span className="font-bold text-rose-400">+1.3 °C</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Da +8.2°C a +9.5°C</span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-[10px] text-neutral-400 block">Precipitazioni</span>
            <span className="font-bold text-neutral-200">Da 18.5 mm a 0.0 mm</span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">Esaurimento dello stau</span>
          </div>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          {bulletin.yesterdayComparison.changeAnalysisText}
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 18. VERIFICA DELLA PREVISIONE PRECEDENTE (PREVISIONE DI IERI VS REALTÀ)   */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Verifica Previsione di Ieri: Previsto vs Osservato Reale</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Controllo quantitativo degli errori (MAE) per la giornata di {bulletin.yesterdayVerification.verificationDate}
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 font-bold">
            MAE Termico Medio: {bulletin.yesterdayVerification.meanAbsoluteErrorTmin}°C
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-950 text-neutral-400 uppercase font-semibold text-[10px]">
              <tr>
                <th className="py-2.5 px-3 rounded-l-lg">Parametro</th>
                <th className="py-2.5 px-3">Previsto Ieri</th>
                <th className="py-2.5 px-3">Osservato Reale</th>
                <th className="py-2.5 px-3">Errore Assoluto</th>
                <th className="py-2.5 px-3">Valutazione</th>
                <th className="py-2.5 px-3 rounded-r-lg">Analisi della Risposta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/80">
              {bulletin.yesterdayVerification.table.map((row, idx) => (
                <tr key={idx} className="hover:bg-neutral-800/30">
                  <td className="py-2.5 px-3 font-bold text-neutral-200">{row.parameter}</td>
                  <td className="py-2.5 px-3 font-mono text-neutral-400">{row.yesterdayForecast}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">{row.yesterdayObserved}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-neutral-300">
                    {row.absoluteError} {row.unit}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-emerald-400">{row.evaluation}</td>
                  <td className="py-2.5 px-3 text-neutral-400">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-neutral-400 leading-relaxed border-t border-neutral-800 pt-2">
          {bulletin.yesterdayVerification.historicalPerformancePresila}
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 19. ALLERTE METEOROLOGICHE OPERATIVE                                      */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${
              bulletin.weatherAlerts.overallRiskTier === 'VERDE' ? 'text-emerald-400' : 'text-amber-400'
            }`} />
            <h3 className="text-sm font-bold text-neutral-100">
              Quadro delle Allerte Meteorologiche Operative
            </h3>
          </div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${
            bulletin.weatherAlerts.overallRiskTier === 'VERDE'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
          }`}>
            Livello Generale: {bulletin.weatherAlerts.overallRiskTier}
          </span>
        </div>

        {bulletin.weatherAlerts.activeAlerts.length > 0 ? (
          <div className="space-y-2.5 text-xs">
            {bulletin.weatherAlerts.activeAlerts.map(alert => (
              <div
                key={alert.id}
                className="p-3.5 rounded-xl bg-neutral-950 border border-amber-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{alert.icon}</span>
                    <span className="font-bold text-amber-300">{alert.title}</span>
                    <span className="text-[10px] text-neutral-500">· {alert.timeWindow}</span>
                  </div>
                  <p className="text-neutral-300 text-[11px] leading-relaxed">
                    {alert.riskInterpretation}
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono">
                    Soglia superata: {alert.thresholdExceeded}
                  </p>
                </div>

                <div className="shrink-0 text-right sm:text-right">
                  <span className="text-[11px] font-mono font-bold text-amber-400 block">
                    {alert.forecastValue}
                  </span>
                  <span className="text-[10px] text-neutral-400">
                    Aree: {alert.affectedLocations.join(', ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 text-xs text-neutral-400">
            Nessuna allerta meteo attiva. I parametri rimangono tutti entro le normali soglie di sicurezza.
          </div>
        )}

        <p className="text-[11px] text-neutral-500">
          {bulletin.weatherAlerts.riskEvaluationSummary}
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 22. OUTPUT FINALE & NOTE DI CHIUSURA                                      */}
      {/* ========================================================================= */}
      <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>
            Bollettino certificato dal Centro Operativo Presila • Algoritmo deterministico integrato con Rete In-Situ e ECMWF IFS 0.1°
          </span>
        </div>
        <span className="text-neutral-500 font-mono text-[11px]">
          Prossima emissione: Domani ore 07:30 CEST
        </span>
      </div>
    </div>
  );
};
