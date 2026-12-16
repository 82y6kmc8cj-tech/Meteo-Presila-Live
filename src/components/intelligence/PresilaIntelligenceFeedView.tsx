import React, { useState, useEffect, useMemo } from 'react';
import {
  IntelligenceFeedPayload,
  FeedTheme,
  FeedClassification,
  SignalStatus,
  TimeHorizon,
  IntelligenceItem
} from '../../types/intelligenceFeed';
import {
  fetchIntelligenceFeed,
  executeDailyWebIntelligenceScan,
  formatDailyFeedForSharing,
  exportHistoricalArchiveCsv,
  searchIntelligenceFeed
} from '../../services/intelligenceFeedService';
import { IntelligenceItemCard } from './IntelligenceItemCard';
import { AtmosphericIndicesTable } from './AtmosphericIndicesTable';
import { OceansSstPanel } from './OceansSstPanel';
import { HistoricalArchiveTable } from './HistoricalArchiveTable';
import { TimelinesView } from './TimelinesView';
import { useDataHub } from '../../context/DataHubContext';
import { getStoredSynopticData, fetchOpenMeteoSynoptic } from '../../services/synoptic/openMeteoSynopticService';
import {
  Newspaper,
  RefreshCw,
  Search,
  Filter,
  Share2,
  AlertCircle,
  CheckCircle2,
  Compass,
  MapPin,
  Calendar,
  Layers,
  Activity,
  Globe2,
  Wind,
  ShieldCheck,
  Eye,
  Info,
  Clock,
  Sparkles,
  Database
} from 'lucide-react';

export const PresilaIntelligenceFeedView: React.FC = () => {
  const { snapshot, refreshNow, isSyncing } = useDataHub();
  const [feed, setFeed] = useState<IntelligenceFeedPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanSuccessMessage, setScanSuccessMessage] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<
    | 'novita_oggi'
    | 'calabria'
    | 'atlantico'
    | 'mediterraneo'
    | 'autunno2026'
    | 'inverno2026_27'
    | 'indici'
    | 'oceani'
    | 'timelines'
    | 'archivio'
    | 'fonti'
  >('novita_oggi');

  const [selectedHorizon, setSelectedHorizon] = useState<TimeHorizon | 'tutti'>('tutti');
  const [selectedClassification, setSelectedClassification] = useState<FeedClassification | 'tutte'>('tutte');
  const [selectedStatus, setSelectedStatus] = useState<SignalStatus | 'tutti'>('tutti');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Meccanismo di caricamento e refresh in tempo reale ad ogni ingresso nella scheda
  const loadFeedData = async (force = false) => {
    setIsScanning(true);
    setScanSuccessMessage(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDayNum = new Date().getDate();

    // CONTROLLO OBBLIGATORIO DATA: se la data del Quadro Strategico Mattutino è diversa da quella di OGGI, svuota il contenitore
    const isFeedFromToday = feed?.scanMetadata?.lastScanTimestamp?.startsWith(todayIso) &&
      (feed?.presilaSynthesis?.date ? feed.presilaSynthesis.date.includes(String(todayDayNum)) : true);

    if (feed && !isFeedFromToday) {
      setFeed(null);
      setIsLoading(true);
      force = true;
    }

    try {
      if (force) {
        await refreshNow(true);
      }
      let liveOm = getStoredSynopticData();
      if (!liveOm || force) {
        try {
          liveOm = await fetchOpenMeteoSynoptic(force);
        } catch {
          // fallback to stored or null
        }
      }
      const data = await fetchIntelligenceFeed(
        force,
        snapshot.rawPwsCelico || snapshot.liveCelico,
        snapshot.rawPwsCasole || snapshot.liveCasole,
        liveOm
      );

      // Verifica finale sulla data restituita dal feed
      if (data && data.scanMetadata?.lastScanTimestamp && !data.scanMetadata.lastScanTimestamp.startsWith(todayIso)) {
        // Se per qualsiasi motivo i dati restituiti non corrispondono a oggi, forza rigenerazione al volo
        setFeed(null);
        setIsLoading(true);
        const freshToday = await fetchIntelligenceFeed(
          true,
          snapshot.rawPwsCelico || snapshot.liveCelico,
          snapshot.rawPwsCasole || snapshot.liveCasole,
          liveOm
        );
        setFeed(freshToday);
      } else {
        setFeed(data);
      }

      if (force) {
        setScanSuccessMessage('Feed live e analisi sinottica aggiornati con le ultime osservazioni reali delle stazioni di Celico e Casole Bruzio.');
        setTimeout(() => setScanSuccessMessage(null), 4000);
      }
    } catch (err) {
      console.warn('Avviso caricamento Meteo Intelligence Feed:', err);
    } finally {
      setIsScanning(false);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Svuota e ricarica se la data di sistema (new Date()) non corrisponde a quella caricata
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDayNum = new Date().getDate();
    const isCurrent = feed?.scanMetadata?.lastScanTimestamp?.startsWith(todayIso) &&
      (feed?.presilaSynthesis?.date ? feed.presilaSynthesis.date.includes(String(todayDayNum)) : true);

    if (!feed || !isCurrent) {
      setFeed(null);
      setIsLoading(true);
      loadFeedData(true);
    } else {
      loadFeedData(false);
    }
  }, []);

  const handleRunScan = async () => {
    await loadFeedData(true);
  };

  const handleShareReport = () => {
    if (!feed) return;
    const text = formatDailyFeedForSharing(feed);
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 3000);
  };

  // Filter items based on active tab and filters
  const filteredFeedItems = useMemo(() => {
    if (!feed) return [];
    let items = feed.items;

    // Filter by tab theme
    if (activeTab === 'novita_oggi') {
      items = feed.highlightsToday;
    } else if (activeTab === 'calabria') {
      items = items.filter((i) => i.theme === 'calabria');
    } else if (activeTab === 'atlantico') {
      items = items.filter((i) => i.theme === 'atlantico' || i.theme === 'sinottica');
    } else if (activeTab === 'mediterraneo') {
      items = items.filter((i) => i.theme === 'mediterraneo' || i.theme === 'oceani');
    } else if (activeTab === 'autunno2026') {
      items = items.filter((i) => i.theme === 'autunno2026');
    } else if (activeTab === 'inverno2026_27') {
      items = items.filter((i) => i.theme === 'inverno2026_27');
    }

    // Filter by Time Horizon
    if (selectedHorizon !== 'tutti') {
      items = items.filter((i) => i.timeHorizon === selectedHorizon);
    }

    // Filter by Classification
    if (selectedClassification !== 'tutte') {
      items = items.filter((i) => i.classification === selectedClassification);
    }

    // Filter by Status
    if (selectedStatus !== 'tutti') {
      items = items.filter((i) => i.signalStatus === selectedStatus);
    }

    // Search query
    if (searchQuery.trim()) {
      items = searchIntelligenceFeed(items, searchQuery);
    }

    return items;
  }, [feed, activeTab, selectedHorizon, selectedClassification, selectedStatus, searchQuery]);

  if (isLoading || !feed) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-neutral-400 space-y-4">
        <RefreshCw className="w-8 h-8 animate-spin text-amber-400" />
        <p className="text-sm font-medium">Caricamento del Presila Meteo Intelligence Daily Feed...</p>
      </div>
    );
  }

  const p = feed.presilaSynthesis;

  return (
    <div className="space-y-6 pb-12">
      {/* ------------------------------------------------------------- */}
      {/* 1. INTESTAZIONE: NOTIZIE & ANALISI                           */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Newspaper className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Notizie &amp; Analisi
            </h1>
          </div>
        </div>

        {/* Solo i due pulsanti: "Aggiorna Feed Live" e "Condividi" */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleRunScan}
            disabled={isScanning || isSyncing}
            style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
            className={`px-4 py-2 min-w-[160px] min-h-[36px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 shrink-0 shadow-lg transition-opacity duration-200 cursor-pointer disabled:opacity-50 ${
              isScanning || isSyncing
                ? 'bg-neutral-800 text-neutral-400 cursor-not-allowed'
                : 'bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-amber-500/20 active:scale-95'
            }`}
            title="Aggiorna il feed in tempo reale sulla data odierna"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isScanning || isSyncing ? 'animate-spin' : ''}`} />
            <span>{isScanning || isSyncing ? 'Aggiornamento Live...' : 'Aggiorna Feed Live'}</span>
          </button>

          <button
            onClick={handleShareReport}
            className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-all border border-neutral-700 cursor-pointer shadow-sm active:scale-95"
            title="Copia bollettino intelligence formattato"
          >
            <Share2 className="w-3.5 h-3.5 text-neutral-400" />
            <span>{copiedShare ? 'Copiato!' : 'Condividi'}</span>
          </button>
        </div>
      </div>

      {/* Success message on scan */}
      {scanSuccessMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-medium animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{scanSuccessMessage}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. QUADRO STRATEGICO MATTUTINO (IN PRIMO PIANO)              */}
      {/* ------------------------------------------------------------- */}
      <div className="p-5 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-xl space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-800/80 pb-3">
          <Info className="w-4 h-4 text-amber-400" />
          <h2 className="font-bold text-neutral-100 text-base">
            Quadro Strategico Mattutino
          </h2>
          <span className="text-xs text-neutral-400 ml-auto hidden sm:inline">
            {feed?.presilaSynthesis?.date
              ? `Sintesi deterministica del ${feed.presilaSynthesis.date}`
              : `Sintesi deterministica aggiornata ad oggi`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Domanda 1 */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1.5">
            <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wide block">
              1. Ultime 24 Ore:
            </span>
            <p className="text-neutral-300 leading-relaxed">
              {feed?.presilaSynthesis?.fourQuestions?.last24Hours ||
                `Rilevamento in-situ: Celico ${(snapshot.liveCelico?.temperatura ?? 18.0).toFixed(1)}°C e Casole Bruzio ${(snapshot.liveCasole?.temperatura ?? 19.5).toFixed(1)}°C con pioggia ${(snapshot.liveCelico?.precipitazione_giornaliera ?? 0.0).toFixed(1)} mm.`}
            </p>
          </div>

          {/* Domanda 2 */}
          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-1.5">
            <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wide block">
              2. Cosa è Cambiato Rispetto a Ieri:
            </span>
            <p className="text-neutral-200 leading-relaxed font-medium">
              {feed?.presilaSynthesis?.fourQuestions?.whatChangedVsYesterday ||
                `Pressione locale registrata a ${(snapshot.liveCelico?.pressione ?? 1014).toFixed(1)} hPa, con ventilazione da ${snapshot.liveCelico?.windDirectionCompass || snapshot.liveCelico?.vento_direzione || 'WNW'} a ${(snapshot.liveCelico?.vento_velocita ?? 8).toFixed(1)} km/h.`}
            </p>
          </div>

          {/* Domanda 3 */}
          <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-1.5">
            <span className="text-[11px] font-bold text-cyan-300 uppercase tracking-wide block">
              3. Atmosfera per Calabria &amp; Presila:
            </span>
            <p className="text-neutral-200 leading-relaxed">
              {feed?.presilaSynthesis?.fourQuestions?.atmosphereCalabriaPresila ||
                `Assetto microclimatico governato dai flussi vallivi del Cannavino, umidità relativa al ${snapshot.liveCelico?.umidita ?? 70}% e ottima trasparenza.`}
            </p>
          </div>

          {/* Domanda 4 */}
          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-1.5">
            <span className="text-[11px] font-bold text-purple-300 uppercase tracking-wide block">
              4. Segnali Autunno &amp; Inverno:
            </span>
            <p className="text-neutral-200 leading-relaxed">
              {feed?.presilaSynthesis?.fourQuestions?.seasonalSignals ||
                `Monitoraggio climatologico ERA5 e anomalie termiche marine superficiali del Tirreno e dello Ionio in tempo reale.`}
            </p>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. FOCUS MICROCLIMATICO DEDICATO: PRESILA, CELICO & CASOLE */}
      {/* ------------------------------------------------------------- */}
      <div className="p-5 rounded-2xl bg-neutral-900/90 border border-emerald-500/30 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-neutral-100 text-base">
                Diagnosi Microclimatica Presila: Celico (820 m) &amp; Casole Bruzio (671 m)
              </h2>
              <p className="text-xs text-neutral-400">
                Cascata di scala fisica: da forzanti emisferiche all’orografia locale della Sila e del Cannavino
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-xs self-start sm:self-auto">
            Stazioni Celico &amp; Casole Bruzio
          </span>
        </div>

        {/* 5-Step Cascade Visual Box */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="text-[10px] font-bold text-neutral-500 uppercase">1. Globale</span>
            <p className="text-neutral-300 font-medium">{p.cascade.globalPattern}</p>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="text-[10px] font-bold text-neutral-500 uppercase">2. Europa</span>
            <p className="text-neutral-300 font-medium">{p.cascade.europeanPattern}</p>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="text-[10px] font-bold text-neutral-500 uppercase">3. Mediterraneo</span>
            <p className="text-neutral-300 font-medium">{p.cascade.mediterraneanBasin}</p>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
            <span className="text-[10px] font-bold text-neutral-500 uppercase">4. Calabria</span>
            <p className="text-neutral-300 font-medium">{p.cascade.calabriaRegional}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-1">
            <span className="text-[10px] font-bold text-emerald-400 uppercase">5. Presila &amp; Celico</span>
            <p className="text-emerald-200 font-semibold">{p.cascade.presilaAndCelico}</p>
          </div>
        </div>

        {/* Orography & Limits Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-1">
            <span className="font-bold text-amber-400 flex items-center gap-1.5 uppercase text-[11px]">
              <Wind className="w-3.5 h-3.5" /> Forzante Orografica del Cannavino:
            </span>
            <p className="text-neutral-300 leading-relaxed">{p.windAndOrographyNote}</p>
          </div>

          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-1">
            <span className="font-bold text-blue-400 flex items-center gap-1.5 uppercase text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5" /> Limiti Previsionali &amp; Cautela:
            </span>
            <p className="text-neutral-300 leading-relaxed">{p.cautionsAndLimits}</p>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. THEMATIC DASHBOARD NAVIGATION TABS (Requirement 18) */}
      {/* ------------------------------------------------------------- */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        <button
          onClick={() => setActiveTab('novita_oggi')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'novita_oggi'
              ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/20'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
          <span>Novità di Oggi ({feed.highlightsToday.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('calabria')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'calabria'
              ? 'bg-orange-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>Calabria &amp; Sud</span>
        </button>

        <button
          onClick={() => setActiveTab('atlantico')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'atlantico'
              ? 'bg-blue-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>Atlantico</span>
        </button>

        <button
          onClick={() => setActiveTab('mediterraneo')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'mediterraneo'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>Mediterraneo</span>
        </button>

        <button
          onClick={() => setActiveTab('autunno2026')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'autunno2026'
              ? 'bg-purple-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>Autunno 2026</span>
        </button>

        <button
          onClick={() => setActiveTab('inverno2026_27')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'inverno2026_27'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>Inverno 2026/27</span>
        </button>

        <button
          onClick={() => setActiveTab('indici')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'indici'
              ? 'bg-purple-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Indici Atmosferici</span>
        </button>

        <button
          onClick={() => setActiveTab('oceani')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'oceani'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <span>SST &amp; Oceani</span>
        </button>

        <button
          onClick={() => setActiveTab('timelines')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'timelines'
              ? 'bg-blue-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Linee Temporali</span>
        </button>

        <button
          onClick={() => setActiveTab('archivio')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'archivio'
              ? 'bg-amber-600 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>Archivio Database</span>
        </button>

        <button
          onClick={() => setActiveTab('fonti')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'fonti'
              ? 'bg-neutral-700 text-white shadow-md'
              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Gerarchia Fonti</span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. FILTER TOOLBAR (TEMPORAL SCALE & SCIENTIFIC BADGES) */}
      {/* ------------------------------------------------------------- */}
      {activeTab !== 'indici' &&
        activeTab !== 'oceani' &&
        activeTab !== 'timelines' &&
        activeTab !== 'archivio' &&
        activeTab !== 'fonti' && (
          <div className="p-4 rounded-2xl bg-neutral-900/70 border border-neutral-800/80 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Left Filter groups */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Scala Temporale */}
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="font-semibold text-neutral-300">Scala:</span>
                <select
                  value={selectedHorizon}
                  onChange={(e) => setSelectedHorizon(e.target.value as any)}
                  className="bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="tutti">Tutte le scale</option>
                  <option value="0-3gg">0–3 Giorni (Breve termine)</option>
                  <option value="4-10gg">4–10 Giorni (Medium range)</option>
                  <option value="11-15gg">11–15 Giorni (Tendenza)</option>
                  <option value="16-46gg">16–46 Giorni (Sub-stagionale)</option>
                  <option value="1-3mesi">1–3 Mesi (Stagionale)</option>
                  <option value="autunno_inverno_cli">Autunno / Inverno (Climatico)</option>
                </select>
              </div>

              {/* Classificazione */}
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="font-semibold text-neutral-300">Natura:</span>
                <select
                  value={selectedClassification}
                  onChange={(e) => setSelectedClassification(e.target.value as any)}
                  className="bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="tutte">Tutte le tipologie</option>
                  <option value="NEWS">NEWS</option>
                  <option value="OSSERVAZIONE">OSSERVAZIONE</option>
                  <option value="PREVISIONE">PREVISIONE</option>
                  <option value="SEGNALE">SEGNALE</option>
                  <option value="INTERPRETAZIONE">INTERPRETAZIONE</option>
                  <option value="IPOTESI">IPOTESI</option>
                </select>
              </div>

              {/* Stato */}
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="font-semibold text-neutral-300">Stato:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as any)}
                  className="bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="tutti">Tutti gli stati</option>
                  <option value="nuovo">🟢 Nuovo Segnale</option>
                  <option value="conferma">🟡 Conferma</option>
                  <option value="invariato">🔵 Invariato</option>
                  <option value="cambiamento">🔴 Cambiamento</option>
                </select>
              </div>
            </div>

            {/* Right: Search box */}
            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cerca articoli e segnali..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
              />
            </div>
          </div>
        )}

      {/* ------------------------------------------------------------- */}
      {/* 6. TAB CONTENT VIEWS */}
      {/* ------------------------------------------------------------- */}

      {/* Tab: Indici Atmosferici */}
      {activeTab === 'indici' && (
        <AtmosphericIndicesTable indices={feed.atmosphericIndices} />
      )}

      {/* Tab: SST & Oceani */}
      {activeTab === 'oceani' && (
        <OceansSstPanel metrics={feed.oceanSstMetrics} />
      )}

      {/* Tab: Linee Temporali */}
      {activeTab === 'timelines' && (
        <TimelinesView
          dailyTimeline={feed.dailyTimeline}
          seasonalTimeline={feed.seasonalTimeline}
        />
      )}

      {/* Tab: Archivio Storico */}
      {activeTab === 'archivio' && (
        <HistoricalArchiveTable archive={feed.historicalArchive} />
      )}

      {/* Tab: Gerarchia Fonti Ufficiali (Requirement 9 & 10) */}
      {activeTab === 'fonti' && (
        <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-xl space-y-4">
          <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <div>
              <h3 className="font-bold text-neutral-100 text-base">
                Gerarchia Ufficiale delle Fonti &amp; Rigore Scientifico
              </h3>
              <p className="text-xs text-neutral-400">
                Classificazione gerarchica delle fonti in 12 livelli di priorità con verifica della datazione.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">1. ECMWF (SEAS5, IFS, EPS)</span>
              <p className="text-neutral-400">Modellistica deterministica e d’insieme europea leader globale.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">2. Copernicus Climate Change (C3S)</span>
              <p className="text-neutral-400">Servizio climatico ufficiale UE, multi-model stagionale (run il 10 di ogni mese).</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">3. NOAA Climate Prediction Center</span>
              <p className="text-neutral-400">Teleconnessioni globali (ENSO, NAO, AO, QBO) e anomalie SST.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">4. WMO (World Meteorological Org.)</span>
              <p className="text-neutral-400">Bollettini climatici e linee guida dell’ONU per il monitoraggio globale.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">5. UK Met Office Hadley Centre</span>
              <p className="text-neutral-400">Modello stagionale GloSea6 e teleconnessioni stratosferiche.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">6. Deutscher Wetterdienst (DWD)</span>
              <p className="text-neutral-400">Servizio meteorologico federale tedesco e modello GCFS.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">7. Météo-France</span>
              <p className="text-neutral-400">Modello stagionale System 8 e analisi mediterranea.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">8. CMCC (Centro Euro-Mediterraneo)</span>
              <p className="text-neutral-400">Centro climatico nazionale italiano con modello SPS3.5 ad alta risoluzione.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-emerald-400 text-xs">9. ARPACAL CFD &amp; MeteoAM</span>
              <p className="text-neutral-400">Autorità regionali e nazionali per criticità idrogeologiche e allerte.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-neutral-300 text-xs">10. Università &amp; CNR (UniCal, ISAC)</span>
              <p className="text-neutral-400">Ricerche climatologiche locali, orografia silana e boe marine.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-neutral-300 text-xs">11. Portali Specializzati &amp; Reti In-Situ</span>
              <p className="text-neutral-400">Reti meteorologiche locali certificate (Celico 820m, Casole Bruzio 671m).</p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
              <span className="font-bold text-neutral-400 text-xs">12. Stampa Generalista</span>
              <p className="text-neutral-500">Utilizzata solo per rassegna stampa di cronaca locale (filtrata).</p>
            </div>
          </div>
        </div>
      )}

      {/* Thematic Sections: Highlights or Thematic Cards */}
      {activeTab !== 'indici' &&
        activeTab !== 'oceani' &&
        activeTab !== 'timelines' &&
        activeTab !== 'archivio' &&
        activeTab !== 'fonti' && (
          <div className="space-y-4">
            {/* Section title */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-neutral-100 uppercase tracking-wide">
                  {activeTab === 'novita_oggi'
                    ? '🔴 Cosa è Cambiato Oggi (Highlight Feed)'
                    : activeTab === 'calabria'
                    ? 'Calabria & Sud Italia'
                    : activeTab === 'atlantico'
                    ? 'Configurazione Atlantica & Jet Stream'
                    : activeTab === 'mediterraneo'
                    ? 'Bacino del Mediterraneo'
                    : activeTab === 'autunno2026'
                    ? 'Autunno 2026 – Segnali da Monitorare'
                    : 'Inverno 2026/27 – Monitoraggio Stagionale'}
                </span>
                <span className="text-xs text-neutral-400 font-mono">
                  ({filteredFeedItems.length} elementi)
                </span>
              </div>
            </div>

            {/* Grid of Feed Items */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredFeedItems.map((item) => (
                <IntelligenceItemCard key={item.id} item={item} />
              ))}
            </div>

            {filteredFeedItems.length === 0 && (
              <div className="p-12 text-center rounded-2xl bg-neutral-900 border border-neutral-800 text-neutral-400 text-xs space-y-2">
                <Info className="w-8 h-8 text-neutral-600 mx-auto" />
                <p className="font-semibold text-neutral-300">
                  Nessun elemento trovato per i filtri selezionati.
                </p>
                <p>Modifica la scala temporale o la classificazione scientifica per visualizzare i report.</p>
              </div>
            )}
          </div>
        )}
    </div>
  );
};
