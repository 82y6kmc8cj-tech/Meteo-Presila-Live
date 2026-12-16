import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  ExternalLink,
  Calendar,
  Clock,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Compass,
  Wind,
  Droplets,
  Layers,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Info
} from 'lucide-react';
import { useDataHub } from '../context/DataHubContext';
import { PwsObservationData } from '../types';
import { fetchExternalNews, ExternalNewsArticle } from '../services/weatherNewsService';
import {
  getOrGenerateLocalStationReport,
  getStoredLocalWeatherReport,
  LocalStationWeatherReport
} from '../services/localWeatherReportService';

export const WeatherNewsView: React.FC = () => {
  const { snapshot } = useDataHub();
  const pwsDataRef = useRef<PwsObservationData | null>(snapshot.rawPwsCelico || snapshot.rawPwsCasole || null);

  // Mantieni il riferimento ai dati correnti senza innescare ricalcoli automatici
  useEffect(() => {
    pwsDataRef.current = snapshot.rawPwsCelico || snapshot.rawPwsCasole || null;
  }, [snapshot]);

  // 1. STRUTTURA A SCHEDE (TAB): 2 schede semplici in alto
  const [activeTab, setActiveTab] = useState<'external' | 'local'>('external');

  // 2. STATO NOTIZIE ESTERNE (ITALIA, EUROPA & CLIMA)
  const [externalArticles, setExternalArticles] = useState<ExternalNewsArticle[]>([]);
  const [isFetchingExternal, setIsFetchingExternal] = useState<boolean>(false);
  const [externalCategory, setExternalCategory] = useState<'tutte' | 'italia' | 'europa' | 'clima_copernicus'>('tutte');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lastExternalFetchTime, setLastExternalFetchTime] = useState<string>('');

  // 3. STATO REPORT LOCALE (STABILE IN LOCALSTORAGE, ZERO LOOP)
  const [localReport, setLocalReport] = useState<LocalStationWeatherReport | null>(() => {
    return getStoredLocalWeatherReport();
  });
  const [isRegeneratingLocal, setIsRegeneratingLocal] = useState<boolean>(false);

  // Caricamento notizie esterne (RSS Italia, Europa, Copernicus) con cache e tasto manuale
  const loadExternalNews = useCallback(async (force = false) => {
    setIsFetchingExternal(true);
    try {
      const articles = await fetchExternalNews(force);
      setExternalArticles(articles);
      const nowStr = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      setLastExternalFetchTime(nowStr);
    } catch (err) {
      console.warn('Errore caricamento notizie esterne:', err);
    } finally {
      setIsFetchingExternal(false);
    }
  }, []);

  // Caricamento / Valutazione Report Locale (massimo 1 al giorno o solo su superamento T Max/Min o scarto > +/- 3.0°C)
  const initOrCheckLocalReport = useCallback((force = false) => {
    if (force) {
      setIsRegeneratingLocal(true);
    }
    try {
      const currentPws = pwsDataRef.current;
      const report = getOrGenerateLocalStationReport(currentPws, force);
      setLocalReport(report);
    } finally {
      if (force) {
        setTimeout(() => setIsRegeneratingLocal(false), 300);
      }
    }
  }, []);

  // Esegui caricamento una sola volta all'apertura del modulo (zero loop di aggiornamento automatico continuo)
  useEffect(() => {
    loadExternalNews(false);
    initOrCheckLocalReport(false);
  }, [loadExternalNews, initOrCheckLocalReport]);

  // Filtraggio notizie esterne per categoria e ricerca testuale
  const filteredExternalArticles = useMemo(() => {
    let list = externalArticles;
    if (externalCategory !== 'tutte') {
      list = list.filter((a) => a.category === externalCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q)
      );
    }
    return list;
  }, [externalArticles, externalCategory, searchQuery]);

  return (
    <div className="space-y-6">
      {/* HEADER PRINCIPALE MODULO NOTIZIE */}
      <div className="p-5 sm:p-6 rounded-3xl bg-neutral-900/90 border border-white/10 shadow-xl relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Informazione Meteorologica &amp; Clima
              </span>
              <span className="text-xs text-neutral-400 font-mono hidden sm:inline">
                Fonti Ufficiali Verificate
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Notizie, Clima &amp; Report Stazione
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1 max-w-2xl leading-relaxed">
              Consulta le notizie in tempo reale su Italia, Europa e trend climatici Copernicus, oppure esamina il report quotidiano stabilizzato della stazione di Celico e Casole Bruzio.
            </p>
          </div>

          {/* PULSANTI TABS (2 SCHEDE SEMPLICI SENZA TREMOLIO) */}
          <div className="flex items-center p-1.5 rounded-2xl bg-neutral-950 border border-white/10 self-start md:self-auto shadow-inner">
            <button
              onClick={() => setActiveTab('external')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'external'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Globe2 className="w-4 h-4 shrink-0" />
              <span>Italia &amp; Europa</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'external' ? 'bg-neutral-950/25 text-neutral-900' : 'bg-neutral-800 text-neutral-300'
              }`}>
                {externalArticles.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('local')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'local'
                  ? 'bg-emerald-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Report Locale</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === 'local' ? 'bg-neutral-950/25 text-neutral-900' : 'bg-neutral-800 text-neutral-300'
              }`}>
                Presila
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: ITALIA & EUROPA (FEED NOTIZIE ESTERNE)           */}
      {/* ======================================================== */}
      {activeTab === 'external' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* BARRA CONTROLLI: FILTRI, RICERCA E REFRESH MANUALE */}
          <div className="p-4 rounded-2xl bg-neutral-900 border border-white/10 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setExternalCategory('tutte')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  externalCategory === 'tutte'
                    ? 'bg-amber-500 text-neutral-950 shadow-sm'
                    : 'bg-neutral-950 text-neutral-400 hover:text-white border border-white/5'
                }`}
              >
                Tutte ({externalArticles.length})
              </button>
              <button
                onClick={() => setExternalCategory('italia')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  externalCategory === 'italia'
                    ? 'bg-emerald-500 text-neutral-950 shadow-sm'
                    : 'bg-neutral-950 text-neutral-400 hover:text-white border border-white/5'
                }`}
              >
                Italia &amp; Territorio
              </button>
              <button
                onClick={() => setExternalCategory('europa')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  externalCategory === 'europa'
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'bg-neutral-950 text-neutral-400 hover:text-white border border-white/5'
                }`}
              >
                Europa
              </button>
              <button
                onClick={() => setExternalCategory('clima_copernicus')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  externalCategory === 'clima_copernicus'
                    ? 'bg-purple-500 text-white shadow-sm'
                    : 'bg-neutral-950 text-neutral-400 hover:text-white border border-white/5'
                }`}
              >
                Copernicus &amp; Clima
              </button>
            </div>

            <div className="flex items-center gap-2 self-stretch md:self-auto">
              {/* Input Ricerca */}
              <div className="relative flex-1 md:w-56">
                <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cerca notizie..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-neutral-950 text-xs text-white pl-8 pr-3 py-1.5 rounded-xl border border-white/10 focus:outline-none focus:border-amber-500 transition-colors placeholder:text-neutral-500"
                />
              </div>

              {/* Pulsante Aggiornamento Manuale (nessun tremolio o blocco) */}
              <button
                onClick={() => loadExternalNews(true)}
                disabled={isFetchingExternal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold border border-white/10 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                title="Aggiorna feed notizie esterne"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-amber-400 shrink-0 ${isFetchingExternal ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Aggiorna</span>
              </button>
            </div>
          </div>

          {/* STATO AGGIORNAMENTO */}
          {lastExternalFetchTime && (
            <div className="flex items-center justify-between text-[11px] text-neutral-400 px-1 font-mono">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-neutral-500 shrink-0" />
                Ultimo controllo feed: <strong className="text-neutral-300">{lastExternalFetchTime}</strong>
              </span>
              <span>
                Mostrati <strong className="text-white">{filteredExternalArticles.length}</strong> articoli
              </span>
            </div>
          )}

          {/* GRIGLIA ARTICOLI ESTERNI */}
          {filteredExternalArticles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredExternalArticles.map((article) => {
                const isCopernicus = article.source.toLowerCase().includes('copernicus');
                const isRai = article.source.toLowerCase().includes('rai');
                const isBBC = article.source.toLowerCase().includes('bbc');
                const isAnsa = article.source.toLowerCase().includes('ansa');
                const isEumetsat = article.source.toLowerCase().includes('eumetsat');

                return (
                  <article
                    key={article.id}
                    className="p-5 rounded-2xl bg-neutral-900 border border-white/10 hover:border-amber-500/40 transition-colors shadow-md hover:shadow-xl flex flex-col justify-between group space-y-3.5"
                  >
                    <div className="space-y-2.5">
                      {/* Meta: Fonte e Data/Ora */}
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          isCopernicus
                            ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                            : isRai
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : isAnsa
                            ? 'bg-teal-500/15 text-teal-300 border-teal-500/30'
                            : isBBC
                            ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                            : isEumetsat
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}>
                          {article.regionBadge || article.source}
                        </span>

                        <span className="text-[11px] text-neutral-400 font-mono flex items-center gap-1 shrink-0">
                          <Calendar className="w-3 h-3 text-neutral-500 shrink-0" />
                          {article.publishedAt}
                        </span>
                      </div>

                      {/* Titolo */}
                      <h3 className="font-bold text-white text-base leading-snug group-hover:text-amber-300 transition-colors">
                        {article.title}
                      </h3>

                      {/* Breve estratto / riassunto */}
                      <p className="text-xs text-neutral-300 leading-relaxed line-clamp-4">
                        {article.summary}
                      </p>
                    </div>

                    {/* Footer Articolo con Fonte e Link Esterno */}
                    <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs">
                      <span className="text-neutral-400 font-mono text-[11px] truncate max-w-[170px]">
                        Fonte: <strong className="text-neutral-300">{article.source}</strong>
                      </span>

                      {article.sourceUrl && (
                        <a
                          href={article.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 hover:underline transition-colors cursor-pointer shrink-0"
                        >
                          <span>Leggi fonte</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-neutral-900 border border-white/10 text-center space-y-3">
              <Info className="w-8 h-8 text-neutral-500 mx-auto" />
              <p className="text-sm text-neutral-300">
                Nessuna notizia trovata con i filtri correnti.
              </p>
              <button
                onClick={() => {
                  setExternalCategory('tutte');
                  setSearchQuery('');
                  loadExternalNews(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-neutral-950 font-bold text-xs cursor-pointer hover:bg-amber-400 transition-colors"
              >
                Reimposta filtri e ricarica
              </button>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: REPORT LOCALE (STABILE IN LOCALSTORAGE, ZERO LOOP) */}
      {/* ======================================================== */}
      {activeTab === 'local' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {localReport ? (
            <div className="p-6 rounded-3xl bg-neutral-900 border border-white/10 shadow-xl space-y-6">
              {/* Intestazione Report con Badge di Trigger */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      {localReport.triggerBadge}
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      Stazione di Celico (820m) &amp; Casole Bruzio (671m)
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    {localReport.title}
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5 font-mono">
                    {localReport.subtitle} • Rilevazione delle ore {localReport.generatedTime}
                  </p>
                </div>

                {/* Tasto Rigenerazione Manuale (controllato, senza loop) */}
                <button
                  onClick={() => initOrCheckLocalReport(true)}
                  disabled={isRegeneratingLocal}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold border border-white/10 transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-50 shrink-0"
                  title="Forza un ricalcolo immediato del report locale"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 shrink-0 ${isRegeneratingLocal ? 'animate-spin' : ''}`} />
                  <span>{isRegeneratingLocal ? 'Generazione...' : 'Rigenera Report'}</span>
                </button>
              </div>

              {/* Box Stabilità Metodologica e Blocco Loop */}
              <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 text-xs text-emerald-200/90 flex items-start gap-3">
                <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <strong className="text-emerald-300 block">Stabilità e Blocco Loop Garantiti:</strong>
                  <p className="text-[11px] leading-relaxed text-neutral-300">
                    {localReport.microclimaticNote}
                  </p>
                </div>
              </div>

              {/* Griglia Indicatori Chiave di Giornata */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {localReport.highlights.map((h, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-neutral-950/80 border border-white/5 space-y-1">
                    <span className="text-[11px] text-neutral-400 block font-medium">
                      {h.label}
                    </span>
                    <span className={`text-xl sm:text-2xl font-black font-mono block ${h.color}`}>
                      {h.value}
                    </span>
                    <span className="text-[10px] text-neutral-400 block truncate font-mono">
                      {h.description}
                    </span>
                  </div>
                ))}
              </div>

              {/* Sintesi e Analisi Testuale Completa */}
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-2xl bg-neutral-950 border border-white/5 space-y-2">
                  <h3 className="font-bold text-amber-300 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Sintesi Climatica di Giornata
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                    {localReport.summary}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-950 border border-white/5 space-y-2">
                  <h3 className="font-bold text-cyan-300 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Wind className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    Dinamica Anemometrica &amp; Microclima Presila
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                    {localReport.detailedAnalysis}
                  </p>
                </div>
              </div>

              {/* Dettagli Tecnici Stazione */}
              <div className="p-3.5 rounded-2xl bg-neutral-950/60 border border-white/5 flex flex-wrap items-center justify-between text-xs text-neutral-400 font-mono gap-2">
                <span>Stazione di riferimento: <strong className="text-neutral-200">{localReport.stationName}</strong></span>
                <span>Pressione: <strong className="text-neutral-200">{localReport.pressure} hPa</strong></span>
                <span>Umidità: <strong className="text-neutral-200">{localReport.humidity}%</strong></span>
                <span>Pioggia oggi: <strong className="text-neutral-200">{localReport.rainToday} mm</strong></span>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-neutral-900 border border-white/10 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-emerald-400 animate-spin mx-auto shrink-0" />
              <p className="text-xs text-neutral-300">
                Generazione del report locale in corso...
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WeatherNewsView;
