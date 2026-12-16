import React, { useState, useCallback, useLayoutEffect } from 'react';
import { AppTab } from './types';
import { ThemeProvider } from './context/ThemeContext';
import { DataHubProvider, useDataHub } from './context/DataHubContext';
import { Header } from './components/Header';
import { LiveStationView } from './components/LiveStationView';
import { SynopticEvolutionEngine } from './components/synoptic/SynopticEvolutionEngine';
import { WeatherRadarView } from './components/WeatherRadarView';
import { WeatherBulletinView } from './components/WeatherBulletinView';
import { Era5ReanalysisDashboard } from './components/era5/Era5ReanalysisDashboard';
import { PresilaWindAnalysisView } from './components/wind/PresilaWindAnalysisView';
import { LineameteoArchiveView } from './components/LineameteoArchiveView';
import { SpaghettiEnsembleView } from './components/SpaghettiEnsembleView';
import { WeatherAlertsModal } from './components/WeatherAlertsModal';
import { ProtezioneCivileAlertBanner } from './components/ProtezioneCivileAlertBanner';
import { ProtezioneCivilePdfModal } from './components/ProtezioneCivilePdfModal';
import { PresilaRainfallAnalysisView } from './components/rainfall/PresilaRainfallAnalysisView';
import { AdminPinModal } from './components/AdminPinModal';
import { FeedbackModal } from './components/FeedbackModal';
import { getIsPinAuthenticated, logoutAdminPin, subscribeAdminAuth } from './services/adminAuthService';
import {
  Activity,
  Compass,
  Radar as RadarIcon,
  Layers,
  Wind,
  FileText,
  History,
  ArrowRight,
  Info,
  ChevronLeft,
  AlertTriangle,
  CheckCircle2,
  X,
  Database,
  GitBranch,
  Droplets,
  Lock,
  Unlock,
  MessageSquarePlus
} from 'lucide-react';

const MainContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [showAlertsModal, setShowAlertsModal] = useState<boolean>(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [isPinAuthenticated, setIsPinAuthenticated] = useState<boolean>(() => getIsPinAuthenticated());
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinTargetModule, setPinTargetModule] = useState<string | undefined>(undefined);
  const { snapshot, dismissAlert } = useDataHub();

  const celico = snapshot.liveCelico;
  const casole = snapshot.liveCasole;

  // RIPRISTINO AUTOMATICO DELLO SCROLL IN CAMBIO TAB / MODULO (PREVENZIONE SCROLL TRAPPING)
  const resetScrollPosition = useCallback(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      const mainContainer =
        document.getElementById('app-content') ||
        document.querySelector('.main-container') ||
        document.querySelector('.tab-content') ||
        document.querySelector('main');
      if (mainContainer) {
        mainContainer.scrollTop = 0;
      }
    }
  }, []);

  // Router guard / dispatch centrale per i cambi di tab con azzeramento istantaneo dello scroll
  const handleTabChange = useCallback(
    (tab: AppTab) => {
      setActiveTab(tab);
      resetScrollPosition();
    },
    [resetScrollPosition]
  );

  // useLayoutEffect viene eseguito sincronicamente subito dopo la modifica di activeTab prima del paint
  // così l'utente vede sempre immediatamente la parte superiore del nuovo modulo
  useLayoutEffect(() => {
    resetScrollPosition();
    // Secondo passaggio rapido con requestAnimationFrame per garantire l'azzeramento anche dopo reflow asincrono
    const rafId = requestAnimationFrame(() => {
      resetScrollPosition();
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, resetScrollPosition]);

  // Sincronizzazione stato autenticazione PIN (sessionStorage + eventi di cambio auth)
  React.useEffect(() => {
    const unsubscribe = subscribeAdminAuth((auth) => {
      setIsPinAuthenticated(auth);
      if (!auth) {
        setActiveTab((curr) => {
          if (curr === 'climate_era5' || curr === 'archive') {
            resetScrollPosition();
            return 'overview';
          }
          return curr;
        });
      }
    });
    return unsubscribe;
  }, [resetScrollPosition]);

  // Listen to navigation events from notifications and hash changes
  React.useEffect(() => {
    const handleNavigate = (e: any) => {
      const target = e?.detail?.tab;
      if (target === 'climate_era5' || target === 'archive') {
        if (!getIsPinAuthenticated()) {
          console.warn('[Privacy Guard] Navigazione a modulo protetto bloccata.');
          handleTabChange('overview');
          setPinTargetModule(target === 'archive' ? 'Archivio Storico' : 'Climatologia ERA5');
          setShowPinModal(true);
          return;
        }
      }
      if (target) {
        handleTabChange(target);
      }
    };
    window.addEventListener('navigate-tab', handleNavigate);

    const handleHash = () => {
      const hash = window.location.hash.toLowerCase();
      const isAuth = getIsPinAuthenticated();

      // PROTEZIONE NAVIGAZIONE DIRETTA TRAMITE URL/HASH:
      // Se l'utente non è autenticato tramite PIN, impedisci il rendering e reindirizza a Live
      if (
        hash.includes('tab=climate') ||
        hash.includes('tab=era5') ||
        hash.includes('tab=climatolog') ||
        hash.includes('tab=archive') ||
        hash.includes('tab=archivio')
      ) {
        if (!isAuth) {
          console.warn('[Privacy Guard] Tentativo di accesso diretto tramite hash a modulo protetto senza PIN. Reindirizzamento a Live.');
          handleTabChange('overview');
          window.history.replaceState(null, '', window.location.pathname);
          setPinTargetModule(hash.includes('archiv') ? 'Archivio Storico' : 'Climatologia ERA5');
          setShowPinModal(true);
          return;
        } else {
          if (hash.includes('archiv')) {
            handleTabChange('archive');
          } else {
            handleTabChange('climate_era5');
          }
          return;
        }
      }

      if (hash.includes('tab=bulletin')) {
        handleTabChange('bulletin');
      } else if (hash.includes('tab=radar')) {
        handleTabChange('radar');
      } else if (hash.includes('tab=synoptic')) {
        handleTabChange('synoptic');
      } else if (hash.includes('tab=spaghetti') || hash.includes('tab=spaghi')) {
        handleTabChange('spaghetti');
      } else if (hash.includes('tab=wind') || hash.includes('tab=vento')) {
        handleTabChange('wind_cannavino');
      } else if (hash.includes('tab=rain') || hash.includes('tab=pluvio')) {
        handleTabChange('rainfall');
      } else if (hash.includes('tab=more') || hash.includes('tab=altro')) {
        handleTabChange('more');
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);

    if ('serviceWorker' in navigator) {
      const handleWorkerMessage = (event: MessageEvent) => {
        if (event.data?.type === 'NAVIGATE_TAB' && event.data.tab) {
          const target = event.data.tab;
          if ((target === 'climate_era5' || target === 'archive') && !getIsPinAuthenticated()) {
            handleTabChange('overview');
            setPinTargetModule(target === 'archive' ? 'Archivio Storico' : 'Climatologia ERA5');
            setShowPinModal(true);
            return;
          }
          handleTabChange(target);
        }
      };
      navigator.serviceWorker.addEventListener('message', handleWorkerMessage);
      return () => {
        window.removeEventListener('navigate-tab', handleNavigate);
        window.removeEventListener('hashchange', handleHash);
        navigator.serviceWorker.removeEventListener('message', handleWorkerMessage);
      };
    }

    return () => {
      window.removeEventListener('navigate-tab', handleNavigate);
      window.removeEventListener('hashchange', handleHash);
    };
  }, [handleTabChange]);

  // Determine which bottom nav button is active (Altro raggruppa Sinottico, Bollettino, Pluviometro e, se autenticato, Climatologia ed Archivio)
  const isAltroActive = [
    'more',
    'synoptic',
    'bulletin',
    'rainfall',
    ...(isPinAuthenticated ? ['climate_era5', 'archive'] : [])
  ].includes(activeTab);

  return (
    <div className="min-h-screen bg-[#090d16] text-neutral-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      {/* HEADER PULITO CON CONTROLLO ACCESSO PIN */}
      <Header
        onOpenAlerts={() => setShowAlertsModal(true)}
        onSelectTab={handleTabChange}
        isPinAuthenticated={isPinAuthenticated}
        onOpenPinModal={() => {
          setPinTargetModule(undefined);
          setShowPinModal(true);
        }}
        onLogoutPin={() => {
          logoutAdminPin();
          if (activeTab === 'climate_era5' || activeTab === 'archive') {
            handleTabChange('overview');
          }
        }}
        onOpenFeedback={() => setShowFeedbackModal(true)}
      />

      {/* CONTENUTO PRINCIPALE */}
      <main id="app-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 pb-28 sm:pb-24 space-y-6 main-container tab-content">
        {/* BANNER ALLERTE METEO UFFICIALI PROTEZIONE CIVILE CALABRIA (VISIBILE ESCLUSIVAMENTE IN LIVE E BOLLETTINO) */}
        {(activeTab === 'overview' || activeTab === 'bulletin') && (
          <ProtezioneCivileAlertBanner onOpenModal={() => setShowAlertsModal(true)} />
        )}

        {/* 1. SEZIONE LIVE (STAZIONI) */}
        {activeTab === 'overview' && (
          <LiveStationView
            onNavigateToBulletin={() => handleTabChange('bulletin')}
            onNavigateToIntelligence={() => handleTabChange('intelligence')}
            onNavigateToWind={() => handleTabChange('wind_cannavino')}
            onNavigateToNews={() => handleTabChange('more')}
            onOpenAlertsModal={() => setShowAlertsModal(true)}
          />
        )}

        {/* 2. SEZIONE VENTO (IN PRIMO PIANO, EX VENTO & VIADOTTO CANNAVINO) */}
        {activeTab === 'wind_cannavino' && (
          <PresilaWindAnalysisView />
        )}

        {/* 3. SEZIONE RADAR COMPLETO */}
        {activeTab === 'radar' && (
          <WeatherRadarView />
        )}

        {/* 4. SEZIONE SPAGHI METEO ENSEMBLE (IN PRIMO PIANO AL POSTO DI NOTIZIE) */}
        {activeTab === 'spaghetti' && (
          <SpaghettiEnsembleView />
        )}

        {/* 5. SEZIONE ALTRO (HUB STRUMENTI AVANZATI) */}
        {activeTab === 'more' && (
          <div className="space-y-6">
            <div className="p-5 rounded-3xl bg-neutral-900/90 border border-white/10 shadow-xl">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Strumenti Avanzati &amp; Approfondimenti
              </h1>
              <p className="text-xs text-neutral-400 mt-1">
                Consulta i moduli dedicati alla sinottica, all'informazione meteo-climatica, alla microclimatologia della Presila e agli archivi storici.
              </p>
            </div>

            {/* Banner Stato Amministrazione / Privacy (se sbloccato) */}
            {isPinAuthenticated && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 animate-in fade-in duration-300">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Unlock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-emerald-300">Accesso Riservato Attivo</div>
                    <p className="text-[11px] text-neutral-400">
                      I moduli <span className="text-white font-medium">Climatologia ERA5</span> e <span className="text-white font-medium">Archivio Storico</span> sono visibili e sbloccati.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    logoutAdminPin();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-750 text-xs font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer border border-white/10 shadow-sm"
                  title="Blocca e nascondi moduli riservati"
                >
                  Blocca &amp; Esci
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Quadro Sinottico */}
              <div
                onClick={() => handleTabChange('synoptic')}
                className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-cyan-500/40 transition-all cursor-pointer group space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors flex items-center gap-2">
                    <span>Quadro Sinottico</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono font-bold">Meso-scala</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Mappe meteorologiche ad alta risoluzione con focus su Calabria (Meso-scala), modelli numerici ECMWF IFS e GFS.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-cyan-400 pt-1">
                  <span>Apri sinottico</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Bollettino Presila */}
              <div
                onClick={() => handleTabChange('bulletin')}
                className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-emerald-500/40 transition-all cursor-pointer group space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base group-hover:text-emerald-300 transition-colors">
                    Bollettino Presila
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Diagnosi del gradiente termico tra Celico (820 m) e Casole Bruzio (671 m), previsione giornaliera e avvisi.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-emerald-400 pt-1">
                  <span>Apri bollettino</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Modulo Pluviometro & Precipitazioni */}
              <div
                onClick={() => handleTabChange('rainfall')}
                className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-cyan-500/40 transition-all cursor-pointer group space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors flex items-center gap-2">
                    <span>Pluviometro &amp; Precipitazioni</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono font-bold">24h &amp; MTD</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Istogramma cumulato 24h, totale mm giorno per giorno del mese, rain rate massimo e bilancio idrico progressivo.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-cyan-400 pt-1">
                  <span>Apri pluviometro</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Climatologia ERA5 (RISERVATO: VISIBILE SOLO SE AUTENTICATI CON PIN) */}
              {isPinAuthenticated && (
                <div
                  onClick={() => handleTabChange('climate_era5')}
                  className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-purple-500/40 transition-all cursor-pointer group space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base group-hover:text-purple-300 transition-colors flex items-center gap-2">
                      <span>Climatologia ERA5 &amp; Rianalisi</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono font-bold">Riservato 🔓</span>
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                      Confronto tra le temperature attuali e le medie trentennali calcolate per la stazione di Celico (820 m).
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold text-purple-400 pt-1">
                    <span>Vedi anomalie storiche</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              )}

              {/* Archivio Storico (RISERVATO: VISIBILE SOLO SE AUTENTICATI CON PIN) */}
              {isPinAuthenticated && (
                <div
                  onClick={() => handleTabChange('archive')}
                  className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-blue-500/40 transition-all cursor-pointer group space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                    <Database className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base group-hover:text-blue-300 transition-colors flex items-center gap-2">
                      <span>Archivio Storico</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono font-bold">Riservato 🔓</span>
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                      Consulta l'archivio storico completo e le serie pluviotermometriche consolidate per la rete ufficiale.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold text-blue-400 pt-1">
                    <span>Esplora archivio</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              )}

              {/* Card Aiutaci a migliorare l'App (Crowdsourcing & Feedback) */}
              <div
                onClick={() => setShowFeedbackModal(true)}
                className="p-5 rounded-2xl bg-neutral-900 hover:bg-neutral-850 border border-white/10 hover:border-cyan-500/40 transition-all cursor-pointer group space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform">
                  <MessageSquarePlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors flex items-center gap-2">
                    <span>Aiutaci a migliorare l'App</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono font-bold">Feedback</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    Invia segnalazioni microclimatiche su Celico e Casole, proponi nuove funzionalità o segnala anomalie per aiutarci a perfezionare gli algoritmi.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-cyan-400 pt-1">
                  <span>Invia segnalazione</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Card Accesso Riservato PIN (Mostrata solo se non autenticati) */}
              {!isPinAuthenticated && (
                <div
                  onClick={() => {
                    setPinTargetModule(undefined);
                    setShowPinModal(true);
                  }}
                  className="p-5 rounded-2xl bg-neutral-900/60 hover:bg-neutral-850/80 border border-dashed border-neutral-700/80 hover:border-amber-500/40 transition-all cursor-pointer group space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base group-hover:text-amber-300 transition-colors flex items-center gap-2">
                      <span>Area Riservata &amp; Privacy</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono font-bold">PIN</span>
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                      Sblocca i moduli riservati di Climatologia avanzata e Archivio dati storici inserendo il codice di sicurezza.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold text-amber-400 pt-1">
                    <span>Inserisci PIN di sblocco</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              )}
            </div>

            {/* Informazioni Rete Stazioni e Feedback */}
            <div className="p-5 rounded-2xl bg-neutral-900 border border-white/10 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Info className="w-4 h-4 text-emerald-400" />
                  Informazioni Tecniche sulla Rete di Rilevamento
                </h3>
                <button
                  onClick={() => setShowFeedbackModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-bold text-cyan-300 transition-all cursor-pointer w-fit"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Aiutaci a migliorare</span>
                </button>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                Le stazioni meteorologiche sono situate nel comprensorio della Presila Cosentina: Celico (820 m s.l.m.) e Casole Bruzio (671 m s.l.m., nel comune di Casali del Manco).
                I dati vengono campionati costantemente e processati in tempo reale con i modelli sinottici ECMWF e GFS.
              </p>
            </div>
          </div>
        )}

        {/* SUB-VISTA: QUADRO SINOTTICO (ORA IN ALTRO) */}
        {activeTab === 'synoptic' && (
          <div className="space-y-4">
            <button
              onClick={() => handleTabChange('more')}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Torna a Strumenti</span>
            </button>

            <SynopticEvolutionEngine isActive={activeTab === 'synoptic'} />
          </div>
        )}

        {/* SUB-VISTA: BOLLETTINO PRESILA */}
        {activeTab === 'bulletin' && (
          <div className="space-y-4">
            <button
              onClick={() => handleTabChange('more')}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Torna a Strumenti</span>
            </button>

            <WeatherBulletinView
              pws={snapshot.rawPwsCasole || snapshot.rawPwsCelico || null}
              onNavigateToRadar={() => handleTabChange('radar')}
              onNavigateToAlerts={() => setShowAlertsModal(true)}
            />
          </div>
        )}

        {/* SUB-VISTA: CLIMATOLOGIA ERA5 (PROTETTA DA PIN) */}
        {activeTab === 'climate_era5' && (
          <div className="space-y-4">
            {isPinAuthenticated ? (
              <>
                <button
                  onClick={() => handleTabChange('more')}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Torna a Strumenti</span>
                </button>

                <Era5ReanalysisDashboard />
              </>
            ) : (
              <div className="p-8 rounded-3xl bg-neutral-900 border border-purple-500/30 text-center space-y-4 max-w-md mx-auto my-12 shadow-2xl">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Modulo Riservato</h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    La sezione Climatologia ERA5 &amp; Rianalisi è protetta. Inserisci il codice PIN di amministrazione per consultare le serie storiche.
                  </p>
                </div>
                <div className="flex gap-2.5 justify-center pt-2">
                  <button
                    onClick={() => {
                      setPinTargetModule('Climatologia ERA5');
                      setShowPinModal(true);
                    }}
                    className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-lg shadow-purple-900/30 flex items-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Inserisci PIN</span>
                  </button>
                  <button
                    onClick={() => handleTabChange('overview')}
                    className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer border border-white/5"
                  >
                    Torna a Live
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUB-VISTA: ARCHIVIO STORICO (PROTETTA DA PIN) */}
        {activeTab === 'archive' && (
          <div className="space-y-4">
            {isPinAuthenticated ? (
              <>
                <button
                  onClick={() => handleTabChange('more')}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Torna a Strumenti</span>
                </button>

                <LineameteoArchiveView />
              </>
            ) : (
              <div className="p-8 rounded-3xl bg-neutral-900 border border-blue-500/30 text-center space-y-4 max-w-md mx-auto my-12 shadow-2xl">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Modulo Riservato</h3>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    L'Archivio Storico è protetto. Inserisci il codice PIN di amministrazione per consultare il database delle stazioni.
                  </p>
                </div>
                <div className="flex gap-2.5 justify-center pt-2">
                  <button
                    onClick={() => {
                      setPinTargetModule('Archivio Storico');
                      setShowPinModal(true);
                    }}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-lg shadow-blue-900/30 flex items-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Inserisci PIN</span>
                  </button>
                  <button
                    onClick={() => handleTabChange('overview')}
                    className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer border border-white/5"
                  >
                    Torna a Live
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUB-VISTA: MODULO PLUVIOMETRO & ANALISI PRECIPITAZIONI */}
        {activeTab === 'rainfall' && (
          <div className="space-y-4">
            <button
              onClick={() => handleTabChange('more')}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Torna a Strumenti</span>
            </button>

            <PresilaRainfallAnalysisView onBackToLive={() => handleTabChange('overview')} />
          </div>
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR FISSA IN BASSO (5 SEZIONI) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#090d16]/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 sm:py-2 shadow-2xl">
        <div className="max-w-md sm:max-w-xl mx-auto grid grid-cols-5 gap-1 items-center">
          {/* 1. Live */}
          <button
            onClick={() => handleTabChange('overview')}
            className={`flex flex-col items-center justify-center py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'text-amber-400 font-bold bg-amber-500/10'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Activity className="w-5 h-5 shrink-0" />
            <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">Live</span>
          </button>

          {/* 2. Vento (Ex Sinottico) */}
          <button
            onClick={() => handleTabChange('wind_cannavino')}
            className={`flex flex-col items-center justify-center py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'wind_cannavino'
                ? 'text-teal-400 font-bold bg-teal-500/10'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Wind className="w-5 h-5 shrink-0" />
            <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">Vento</span>
          </button>

          {/* 3. Radar */}
          <button
            onClick={() => handleTabChange('radar')}
            className={`flex flex-col items-center justify-center py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'radar'
                ? 'text-emerald-400 font-bold bg-emerald-500/10'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <RadarIcon className="w-5 h-5 shrink-0" />
            <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">Radar</span>
          </button>

          {/* 4. Spaghi (Al posto di Notizie) */}
          <button
            onClick={() => handleTabChange('spaghetti')}
            className={`flex flex-col items-center justify-center py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer relative ${
              activeTab === 'spaghetti'
                ? 'text-indigo-400 font-bold bg-indigo-500/10'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <GitBranch className="w-5 h-5 shrink-0" />
            <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">Spaghi</span>
          </button>

          {/* 5. Altro (con Sinottico, Notizie, Bollettino, ERA5, Archivio) */}
          <button
            onClick={() => handleTabChange('more')}
            className={`flex flex-col items-center justify-center py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer ${
              isAltroActive
                ? 'text-purple-400 font-bold bg-purple-500/10'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Layers className="w-5 h-5 shrink-0" />
            <span className="text-[10px] sm:text-[11px] mt-0.5 tracking-tight font-medium">Altro</span>
          </button>
        </div>
      </nav>

      {/* ALERTS & NOTIFICATIONS MODAL */}
      <WeatherAlertsModal
        isOpen={showAlertsModal}
        onClose={() => setShowAlertsModal(false)}
        activeAlerts={snapshot.alerts}
        onNavigateTab={(tab) => {
          handleTabChange(tab as AppTab);
          setShowAlertsModal(false);
        }}
      />

      {/* MODALE BOLLETTINO PROTEZIONE CIVILE PDF CON HEADER FISSO, POPSTATE E CLEANUP IFRAME */}
      <ProtezioneCivilePdfModal />

      {/* MODALE DI INSERIMENTO PIN AMMINISTRATORE PER CLIMATOLOGIA ED ARCHIVIO */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => {
          setShowPinModal(false);
          setPinTargetModule(undefined);
        }}
        onAuthenticated={() => {
          if (pinTargetModule === 'Archivio Storico') {
            handleTabChange('archive');
          } else if (pinTargetModule === 'Climatologia ERA5') {
            handleTabChange('climate_era5');
          }
          setPinTargetModule(undefined);
        }}
        targetModule={pinTargetModule}
      />

      {/* MODALE DI CROWDSOURCING & FEEDBACK ("MIGLIORA L'APP") */}
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <DataHubProvider>
        <MainContent />
      </DataHubProvider>
    </ThemeProvider>
  );
}
