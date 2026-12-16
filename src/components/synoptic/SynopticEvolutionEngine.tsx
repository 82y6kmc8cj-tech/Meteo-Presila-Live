import React, { useState, useEffect, useMemo } from 'react';
import {
  SynopticDomain,
  ActiveMapMode,
  SynopticEvolutionTimeframe,
  SynopticScenarioId
} from '../../types/synopticEngine';
import { evaluateSynopticConsistency } from '../../data/synoptic/synopticConsistencyEvaluator';
import { SynopticMapCanvas } from './SynopticMapCanvas';
import { useDataHub } from '../../context/DataHubContext';
import { useTheme } from '../../context/ThemeContext';
import {
  getSinotticaState,
  UnifiedSinotticaState
} from '../../services/synoptic/unifiedSynopticState';
import {
  getDynamicSynopticTimeframes,
  formatItalianWeekdayDate,
  detectCurrentSynopticScenario
} from '../../services/synoptic/dynamicSynopticService';
import {
  fetchOpenMeteoSynoptic,
  getStoredSynopticData,
  OpenMeteoSynopticLive
} from '../../services/synoptic/openMeteoSynopticService';
import {
  Compass,
  TrendingUp,
  MapPin,
  RefreshCw
} from 'lucide-react';

interface SynopticEvolutionEngineProps {
  isActive?: boolean;
}

export const SynopticEvolutionEngine: React.FC<SynopticEvolutionEngineProps> = ({ isActive = true }) => {
  const { snapshot, systemClock, refreshNow, isSyncing } = useDataHub();
  const { isDarkMode } = useTheme();

  // Open-Meteo Global Weather Models Live Data (Presila Cosentina: 39.31°N, 16.33°E)
  const [openMeteoLive, setOpenMeteoLive] = useState<OpenMeteoSynopticLive | null>(() => getStoredSynopticData());
  const [isFetchingOpenMeteo, setIsFetchingOpenMeteo] = useState<boolean>(false);
  const [lastOpenMeteoSync, setLastOpenMeteoSync] = useState<string>(() => {
    const stored = getStoredSynopticData();
    return stored ? stored.acquiredAt : '';
  });
  const [mapTimestamp, setMapTimestamp] = useState<number>(() => Date.now());

  // Funzione recupero dati Open-Meteo per MSLP, T850, Z500, T500, Vento, RH e Precipitazioni
  const loadOpenMeteoData = React.useCallback(async (force = false) => {
    setIsFetchingOpenMeteo(true);
    try {
      const data = await fetchOpenMeteoSynoptic(force);
      setOpenMeteoLive(data);
      setLastOpenMeteoSync(data.acquiredAt);
      setMapTimestamp(Date.now());
    } catch (err) {
      console.warn('Avviso recupero Open-Meteo synoptic:', err);
    } finally {
      setIsFetchingOpenMeteo(false);
    }
  }, []);

  // Caricamento in background all'attivazione
  useEffect(() => {
    if (isActive && !openMeteoLive) {
      loadOpenMeteoData(false);
    }
  }, [isActive, openMeteoLive, loadOpenMeteoData]);

  // Gestione pulsante manuale "Aggiorna Quadro Sinottico" per sincronizzazione forzata
  const handleManualRefresh = async () => {
    setMapTimestamp(Date.now());
    await Promise.all([
      refreshNow(true),
      loadOpenMeteoData(true)
    ]);
  };

  // Rilevamento automatico dinamico del regime sinottico attuale estratto via API
  const currentDetectedScenario = useMemo(() => {
    return detectCurrentSynopticScenario(new Date(), snapshot.liveCelico, snapshot.liveCasole, openMeteoLive);
  }, [snapshot.liveCelico, snapshot.liveCasole, openMeteoLive]);

  // Scenario sempre allineato alla configurazione riconosciuta in automatico via API
  const selectedScenarioId: SynopticScenarioId = currentDetectedScenario;

  // Map Controls State (Focus geografico esclusivo su Calabria & Mediterraneo Centrale)
  const [selectedDomain, setSelectedDomain] = useState<SynopticDomain>('calabria');
  const [selectedVariable, setSelectedVariable] = useState<ActiveMapMode>('combo_z500_t850');
  const currentFrameIndex = 3; // Default T0 (Oggi - Analisi Live)

  // Active timeline frames based on selected scenario, Open-Meteo API and real-time live data
  const timelineFrames = useMemo(() => {
    return getDynamicSynopticTimeframes(
      selectedScenarioId,
      new Date(),
      snapshot.liveCelico,
      snapshot.liveCasole,
      snapshot.celicoProvisionalToday,
      snapshot.casoleProvisionalToday,
      openMeteoLive
    );
  }, [selectedScenarioId, snapshot, openMeteoLive]);

  const currentTimeframe = timelineFrames[currentFrameIndex] || timelineFrames[0];

  // Dynamic Synoptic Consistency Check
  const consistencyResult = useMemo(() => {
    return evaluateSynopticConsistency(currentTimeframe);
  }, [currentTimeframe]);

  // STATO SINOTTICO UNICO CENTRALIZZATO (UNICA FONTE DI VERITÀ PER CARD SUPERIORE E PUNTI 1-4 INFERIORI)
  const sinotticaState: UnifiedSinotticaState = useMemo(() => {
    const mslp = openMeteoLive?.current.mslpHpa ?? snapshot.liveCelico?.pressione ?? currentTimeframe.presilaProfile.slpHpa ?? 1016.0;
    const z500 = openMeteoLive?.current.z500Gpm ?? currentTimeframe.presilaProfile.z500Gpm ?? 5720;
    const t850 = openMeteoLive?.current.t850C ?? currentTimeframe.presilaProfile.t850C ?? 10.0;
    const t500 = openMeteoLive?.current.t500C ?? currentTimeframe.presilaProfile.t500C ?? -15.0;
    const windDir = openMeteoLive?.current.wind850DirDeg ?? snapshot.liveCelico?.vento_gradi ?? snapshot.liveCasole?.vento_gradi ?? currentTimeframe.presilaProfile.wind850DirDeg ?? 270;
    const windDirName = openMeteoLive?.current.wind850DirName ?? currentTimeframe.presilaProfile.wind850DirName;
    const windSpeed = openMeteoLive?.current.wind850SpeedKmh ?? snapshot.liveCelico?.vento_velocita ?? snapshot.liveCasole?.vento_velocita ?? currentTimeframe.presilaProfile.wind850SpeedKmh ?? 12;
    const cloudCover = openMeteoLive?.current.cloudCoverPct ?? 20;
    const precipProb =
      openMeteoLive?.current.rain24hProbMaxPct ??
      openMeteoLive?.current.precipitationProbabilityPct ??
      openMeteoLive?.daily?.precipitationProbabilityMax?.[0] ??
      0;
    const hasLiveRate =
      snapshot.liveCelico?.rateo_precipitazione != null ||
      snapshot.liveCasole?.rateo_precipitazione != null;
    const precipNow = hasLiveRate
      ? Math.max(
          snapshot.liveCelico?.rateo_precipitazione ?? 0,
          snapshot.liveCasole?.rateo_precipitazione ?? 0
        )
      : (openMeteoLive?.current.precipitationMm ?? 0);
    const rain24h =
      openMeteoLive?.current.rain24hMm ??
      currentTimeframe.presilaProfile.rain24hMm ??
      0;

    const deltaP6h = openMeteoLive
      ? openMeteoLive.forecastSteps.plus6h.mslpHpa - openMeteoLive.current.mslpHpa
      : 0;
    const deltaP24h = openMeteoLive
      ? openMeteoLive.forecastSteps.plus24h.mslpHpa - openMeteoLive.current.mslpHpa
      : 0;
    const deltaT850_24h = openMeteoLive
      ? openMeteoLive.forecastSteps.plus24h.t850C - openMeteoLive.current.t850C
      : 0;

    return getSinotticaState({
      mslpHpa: mslp,
      z500Gpm: z500,
      t850C: t850,
      t500C: t500,
      wind850SpeedKmh: windSpeed,
      wind850DirDeg: windDir,
      wind850DirName: windDirName,
      cloudCoverPct: cloudCover,
      precipProbPct: precipProb,
      precipNowMm: precipNow,
      rain24hMm: rain24h,
      humidity850Pct: openMeteoLive?.current.humidity850Pct ?? currentTimeframe.presilaProfile.humidity850Pct,
      deltaZ500: currentTimeframe.presilaProfile.z500AnomalyGpm,
      deltaT850: openMeteoLive ? (openMeteoLive.current.t850C - 13.0) : currentTimeframe.presilaProfile.t850AnomalyC,
      deltaP6h,
      deltaP24h,
      deltaT850_24h,
      t850Plus24: openMeteoLive?.forecastSteps.plus24h.t850C,
      t850Plus48: openMeteoLive?.forecastSteps.plus48h.t850C,
      celicoTemp: snapshot.liveCelico?.temperatura ?? null,
      casoleTemp: snapshot.liveCasole?.temperatura ?? null
    });
  }, [openMeteoLive, snapshot.liveCelico, snapshot.liveCasole, currentTimeframe]);

  return (
    <div className="space-y-6 w-full max-w-full overflow-x-hidden">
      {/* 1. Header Card: Configurazione Riconosciuta & Sintesi Sinottica */}
      <div className={`${isDarkMode ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-indigo-900/60 text-slate-100 shadow-2xl' : 'bg-white border-slate-200 text-slate-900 shadow-xl'} border rounded-2xl p-4 sm:p-6 space-y-4 transition-colors duration-300 w-full max-w-full overflow-hidden`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2 min-w-0">
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono font-bold flex items-center gap-1.5 max-w-full whitespace-normal break-words ${
                isDarkMode
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 shadow-xs'
              }`}>
                <MapPin className={`w-3.5 h-3.5 shrink-0 ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`} />
                <span className="min-w-0 whitespace-normal break-words">Focus Meso-scala: Presila Cosentina &amp; Calabria (39.30°N, 16.35°E)</span>
              </span>
              <span className={`text-xs font-mono px-2 py-0.5 rounded-md border shrink-0 ${
                isDarkMode
                  ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
                  : 'text-emerald-800 bg-emerald-50 border-emerald-200'
              }`}>
                Affidabilità {sinotticaState.confidenceScore ?? consistencyResult.confidenceScore}%
              </span>
            </div>

            {/* Configurazione riconosciuta con Badge Multi-Pattern ad alto contrasto (leggibile sia di giorno che di notte) */}
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight flex flex-wrap items-center gap-2.5 min-w-0">
              <Compass className={`w-7 h-7 shrink-0 ${isDarkMode ? 'text-cyan-400' : 'text-cyan-600'}`} />
              <span className={isDarkMode ? 'text-white' : 'text-slate-900 font-extrabold'}>
                Configurazione riconosciuta:
              </span>
              <span
                className={`synoptic-recognized-badge inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-black tracking-wide text-sm sm:text-base md:text-lg border shadow-lg transition-transform duration-200 max-w-full whitespace-normal break-words ${sinotticaState.gradientClass} ${sinotticaState.borderClass}`}
                style={{
                  ...sinotticaState.badgeStyle,
                  color: '#FFFFFF'
                }}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shrink-0 shadow-sm" />
                <span className="text-white font-extrabold tracking-wide drop-shadow-md min-w-0 whitespace-normal break-words">
                  {sinotticaState.badgeLabel}
                  {sinotticaState.badgeSubtitle ? ` (${sinotticaState.badgeSubtitle})` : ''}
                </span>
              </span>
            </h1>
          </div>

          {/* Live Sync Status & Trigger */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto min-w-0 shrink-0">
            <div className={`p-3 rounded-xl border text-xs text-left sm:text-right min-w-0 ${
              isDarkMode
                ? 'bg-slate-950/90 border-indigo-800/60 text-slate-100'
                : 'bg-slate-50 border-slate-200 text-slate-800 shadow-xs'
            }`}>
              <div className="flex items-center sm:justify-end gap-1.5 mb-1">
                <span className={`w-2 h-2 rounded-full ${isFetchingOpenMeteo ? 'bg-amber-400 animate-spin' : 'bg-emerald-400 animate-pulse'}`}></span>
                <span className={`font-bold uppercase tracking-wider text-[10px] ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  T0 Live Auto-Sync
                </span>
              </div>
              <div className={`font-mono font-bold text-xs ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {formatItalianWeekdayDate(new Date())}
              </div>
              <div className={`text-[11px] font-mono mt-0.5 break-words ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                Open-Meteo: <span className={`font-semibold ${isDarkMode ? 'text-cyan-300' : 'text-cyan-700'}`}>{lastOpenMeteoSync ? `${lastOpenMeteoSync}` : 'Attiva (1h)'}</span> • Orologio: <span className={`font-semibold ${isDarkMode ? 'text-amber-300' : 'text-amber-700'}`}>{systemClock}</span>
              </div>
            </div>

            <button
              onClick={handleManualRefresh}
              disabled={isSyncing || isFetchingOpenMeteo}
              style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
              className="px-3.5 py-2.5 w-full sm:w-auto sm:min-w-[190px] min-h-[38px] rounded-xl bg-[#E0E7FF] hover:bg-[#C7D2FE] border border-[#A5B4FC] text-[#1E1B4B] text-xs font-mono font-bold flex items-center justify-center gap-2 shrink-0 transition-all duration-200 cursor-pointer shadow-md disabled:opacity-50"
              title="Risincronizzazione diretta Open-Meteo Global Models e refresh mappe"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 text-[#1E1B4B] ${(isSyncing || isFetchingOpenMeteo) ? 'animate-spin' : ''}`} />
              <span className="text-[#1E1B4B] font-bold">{(isSyncing || isFetchingOpenMeteo) ? 'Sincronizzazione...' : 'Aggiorna Dati Sinottici'}</span>
            </button>
          </div>
        </div>

        {/* Sintesi Sinottica Dinamica Presilese con previsione a 850 hPa dettagliata e impatto sul microclima */}
        <div className={`p-4 rounded-xl border-l-4 border-l-cyan-500 border shadow-md space-y-3 ${
          isDarkMode
            ? 'bg-slate-950/90 border-slate-800 text-slate-200'
            : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <strong className={`uppercase font-mono text-xs tracking-wider ${isDarkMode ? 'text-cyan-300' : 'text-cyan-700'}`}>
                Sintesi Sinottica Presilana:
              </strong>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                isDarkMode ? 'text-slate-400 bg-slate-900 border-slate-800' : 'text-slate-600 bg-white border-slate-200'
              }`}>
                Pattern: {sinotticaState.fullTitle}
              </span>
            </div>
            <span className={`text-[11px] font-mono ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Diagnosi: {sinotticaState.diagnosticExplanation}
            </span>
          </div>

          <p className={`text-xs sm:text-sm leading-relaxed font-sans ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
            {sinotticaState.topSynthesisText}
          </p>

          {/* Microclimatic Quick-Impact Pills per Presila Cosentina (Celico 820m & Casole 671m) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 border-t border-slate-200/20 dark:border-slate-800/60">
            <div className={`p-2 rounded-lg text-xs border ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              <div className="text-[10px] uppercase font-bold text-cyan-500 dark:text-cyan-400 mb-0.5">
                Stau / Foehn (Sila):
              </div>
              <div className={`text-[11px] leading-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {sinotticaState.impactDetails.stauOrFoehn}
              </div>
            </div>

            <div className={`p-2 rounded-lg text-xs border ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              <div className="text-[10px] uppercase font-bold text-teal-500 dark:text-teal-400 mb-0.5">
                Dinamica del Vento:
              </div>
              <div className={`text-[11px] leading-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {sinotticaState.impactDetails.windDynamics}
              </div>
            </div>

            <div className={`p-2 rounded-lg text-xs border ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              <div className="text-[10px] uppercase font-bold text-amber-500 dark:text-amber-400 mb-0.5">
                Termica &amp; Quota Neve:
              </div>
              <div className={`text-[11px] leading-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {sinotticaState.impactDetails.temperatureRegime}
              </div>
            </div>

            <div className={`p-2 rounded-lg text-xs border ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              <div className="text-[10px] uppercase font-bold text-rose-500 dark:text-rose-400 mb-0.5">
                Rischio Convettivo:
              </div>
              <div className={`text-[11px] leading-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {sinotticaState.impactDetails.convectiveRisk}
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* EVOLUZIONE ATMOSFERICA & PREVISIONE SINOTTICA (DOMANDA 1 SINOTTICA)        */}
        {/* ========================================================================= */}
        <div className={`p-4 rounded-xl border border-l-4 border-l-blue-500 shadow-lg space-y-3 ${
          isDarkMode
            ? 'bg-slate-950/90 border-slate-800 text-slate-200'
            : 'bg-white border-slate-200 text-slate-800'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/20 dark:border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/30">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div>
                <span className={`text-[10px] font-mono font-bold uppercase tracking-wider block ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                  Evoluzione Atmosferica &amp; Previsione Sinottica
                </span>
                <h3 className={`text-sm sm:text-base font-extrabold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Che tempo farà e quale sarà l'evoluzione atmosferica?
                </h3>
              </div>
            </div>
            <span className={`text-[11px] font-mono self-start sm:self-auto ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Dinamica a Meso-scala • Proiezione 0–48h
            </span>
          </div>

          {/* I 4 Box di Evoluzione Atmosferica condividono lo stesso oggetto sinotticaState calcolato a monte */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* 1. Configurazione Barica & Sinottica */}
            <div className={`p-3 rounded-lg border flex flex-col justify-between ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800/90 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div>
                <strong className={`block mb-1 font-mono text-[11px] uppercase ${isDarkMode ? 'text-cyan-300' : 'text-cyan-700'}`}>
                  1. Configurazione Barica &amp; Sinottica:
                </strong>
                <p className="leading-relaxed">
                  {sinotticaState.boxes.box1Barica}
                </p>
              </div>
            </div>

            {/* 2. Masse d'Aria & Quota */}
            <div className={`p-3 rounded-lg border flex flex-col justify-between ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800/90 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div>
                <strong className={`block mb-1 font-mono text-[11px] uppercase ${isDarkMode ? 'text-cyan-300' : 'text-cyan-700'}`}>
                  2. Masse d'Aria &amp; Quota (Z500 / T850):
                </strong>
                <p className="leading-relaxed">
                  {sinotticaState.boxes.box2MasseAria}
                </p>
              </div>
            </div>

            {/* 3. Conseguenze sulla Calabria & Presila */}
            <div className={`p-3 rounded-lg border flex flex-col justify-between ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800/90 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div>
                <strong className={`block mb-1 font-mono text-[11px] uppercase ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  3. Conseguenze sulla Calabria &amp; Presila:
                </strong>
                <p className="leading-relaxed">
                  {sinotticaState.boxes.box3CalabriaPresila}
                </p>
              </div>
            </div>

            {/* 4. Conseguenze su Celico #2610 e Casole */}
            <div className={`p-3 rounded-lg border flex flex-col justify-between ${
              isDarkMode ? 'bg-slate-900/80 border-slate-800/90 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div>
                <strong className={`block mb-1 font-mono text-[11px] uppercase ${isDarkMode ? 'text-amber-400' : 'text-amber-700'}`}>
                  4. Conseguenze su Celico (820m) e Casole (671m):
                </strong>
                <p className="leading-relaxed">
                  {sinotticaState.boxes.box4CelicoCasole}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Focus esclusivo Calabria & Mediterraneo Centrale */}
        <div className={`w-full max-w-full overflow-x-hidden p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
          isDarkMode
            ? 'bg-slate-950/90 border-indigo-900/60 text-slate-100'
            : 'bg-slate-50 border-slate-200 text-slate-800 shadow-xs'
        }`}>
          <div className="w-full sm:w-auto min-w-0 flex items-start gap-2">
            <span className="w-full max-w-full whitespace-normal break-words text-xs font-mono font-bold text-amber-500 uppercase tracking-wider flex items-start gap-1.5 leading-snug">
              <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span className="min-w-0 flex-1 whitespace-normal break-words">
                Focus Esclusivo Mappe: Calabria &amp; Mediterraneo Centrale
              </span>
            </span>
          </div>

          <div className={`w-full sm:w-auto min-w-0 whitespace-normal break-words text-[11px] font-mono flex items-start gap-1.5 leading-snug ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <span className="text-emerald-500 font-bold shrink-0">●</span>
            <span className="min-w-0 flex-1 whitespace-normal break-words">
              Centro visivo: Lat 39.30°N, Lon 16.35°E (Zoom 8) • Celico 820m &amp; Casole Bruzio 671m • Sila, Tirreno &amp; Ionio
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SEZIONE MAPPA IN TEMPO REALE (FOCUS ESCLUSIVO CALABRIA)                   */}
      {/* ========================================================================= */}
      <div className="space-y-4 w-full max-w-full overflow-x-hidden">
        <div className="transition-all duration-300">
          <SynopticMapCanvas
            timeframe={currentTimeframe}
            selectedVariable={selectedVariable}
            selectedDomain="calabria"
            onSelectVariable={setSelectedVariable}
            onSelectDomain={setSelectedDomain}
            timestamp={mapTimestamp}
          />
        </div>
      </div>
    </div>
  );
};

export default SynopticEvolutionEngine;
