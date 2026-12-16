import React, { useMemo, useState, useEffect } from 'react';
import { AppTab } from '../types';
import { useDataHub } from '../context/DataHubContext';
import { useTheme } from '../context/ThemeContext';
import { fetchProtezioneCivileAlerts, ProtezioneCivileAlertData } from '../services/protezioneCivileAlertsService';
import { sampleWeatherConditionFromRadarAndEcmwf } from '../services/weatherConditionSamplingService';
import {
  Bell,
  RefreshCw,
  ExternalLink,
  Sun,
  Moon,
  Lock,
  Unlock,
  MessageSquarePlus
} from 'lucide-react';

interface HeaderProps {
  onOpenAlerts: () => void;
  onSelectTab: (tab: AppTab) => void;
  isPinAuthenticated?: boolean;
  onOpenPinModal?: () => void;
  onLogoutPin?: () => void;
  onOpenFeedback?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenAlerts,
  onSelectTab,
  isPinAuthenticated = false,
  onOpenPinModal,
  onLogoutPin,
  onOpenFeedback
}) => {
  const { snapshot, isSyncing, refreshNow } = useDataHub();
  const { isDarkMode, themeMode, toggleTheme, cycleThemeMode, solarTimes } = useTheme();
  const [dpcAlert, setDpcAlert] = useState<ProtezioneCivileAlertData | null>(null);

  useEffect(() => {
    fetchProtezioneCivileAlerts().then(setDpcAlert).catch(() => {});
  }, []);

  const hasCriticalDpc = Boolean(dpcAlert && dpcAlert.level && dpcAlert.level !== 'VERDE');
  const dpcAlreadyInSnapshot = snapshot.alerts.some(a => a.id.startsWith('dpc-') || a.stationId === 'CALABRIA_DPC');
  const alertCount = snapshot.alerts.length + (hasCriticalDpc && !dpcAlreadyInSnapshot ? 1 : 0);
  const isCelicoWc = Boolean(snapshot.rawPwsCelico?.isWeathercloudFallback);

  // Calcolo dinamico dell'icona meteo principale dell'app dai layer Radar DPC ed ECMWF
  const weatherCond = useMemo(() => {
    return sampleWeatherConditionFromRadarAndEcmwf({
      pws: snapshot.rawPwsCelico || snapshot.rawPwsCasole,
      rainRadar: snapshot.rainRadar,
      synopticLive: snapshot.synopticLive
    });
  }, [snapshot.rawPwsCelico, snapshot.rawPwsCasole, snapshot.rainRadar, snapshot.synopticLive]);

  return (
    <header className="sticky top-0 z-40 bg-[#090d16]/95 backdrop-blur-md border-b border-white/10 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
          {/* Brand */}
          <div
            className="flex items-center gap-3 cursor-pointer select-none"
            onClick={() => onSelectTab('overview')}
            title={`Meteo Presila: ${weatherCond.label} (${weatherCond.sourceDiagnostic})`}
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-amber-500 to-emerald-500 p-0.5 shadow-lg shadow-cyan-500/20">
              <div className="w-full h-full bg-[#090d16] rounded-[10px] flex items-center justify-center">
                <weatherCond.icon className={`w-5 h-5 sm:w-6 sm:h-6 ${weatherCond.glowColor}`} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg text-white tracking-tight">
                  Meteo Presila Live
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  LIVE
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Celico (820 m) &bull; Casole Bruzio (671 m) &bull; Sila Occidentale
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Indicatore telemetria di riserva attiva in background */}
            {isCelicoWc && (
              <div
                title="Sorgente di telemetria di riserva attiva"
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/40 text-cyan-300 text-xs border border-cyan-500/30"
              >
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                <span>Rete Riserva</span>
              </div>
            )}

            {/* Pulsante Switch Tema Giorno/Notte (Ciclo: Auto Solare Alba/Tramonto -> Diurna -> Notturna) */}
            <button
              onClick={cycleThemeMode}
              title={
                themeMode === 'auto'
                  ? `Modalità Automatica Solare (ATTIVA)\nAll'alba (${solarTimes.sunriseFormatted}) entra in funzione la modalità Diurna ☀️\nAl tramonto (${solarTimes.sunsetFormatted}) entra in funzione la modalità Notturna 🌙\nStato attuale: ${solarTimes.isDaytime ? 'Modalità Diurna ☀️' : 'Modalità Notturna 🌙'}\nClicca per passare a Diurna forzata`
                  : themeMode === 'light'
                  ? `Modalità Diurna Forzata ☀️\nClicca per passare a Notturna forzata 🌙`
                  : `Modalità Notturna Forzata 🌙\nClicca per riattivare la modalità Automatica Solare (Alba/Tramonto ☀️/🌙)`
              }
              aria-label="Inverti tema chiaro/scuro"
              className={`w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center shrink-0 transition-all duration-200 active:scale-95 cursor-pointer relative ${
                isDarkMode
                  ? 'bg-neutral-900 border-white/10 text-amber-400 hover:bg-neutral-800 hover:text-amber-300'
                  : 'bg-white border-slate-200 text-amber-500 hover:bg-slate-50 hover:text-amber-600 shadow-sm'
              }`}
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 transition-transform duration-300 hover:rotate-45" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500 transition-transform duration-300 hover:-rotate-12" />
              )}
              {/* Indicatore visivo se attivo il ciclo astronomico automatico */}
              {themeMode === 'auto' && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#090d16]"
                  title="Sincronizzato con orario Alba/Tramonto locale (Casole Bruzio / Celico)"
                />
              )}
            </button>

            {/* Refresh button */}
            <button
              onClick={() => refreshNow(true)}
              disabled={isSyncing}
              title="Aggiorna telemetria in tempo reale"
              style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
              className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-neutral-900 border border-white/10 hover:bg-neutral-800 text-neutral-300 flex items-center justify-center shrink-0 transition-opacity duration-200 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
            </button>

            {/* Alerts button */}
            <button
              onClick={onOpenAlerts}
              className={`relative p-2 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                hasCriticalDpc
                  ? dpcAlert?.level === 'ROSSO'
                    ? 'bg-red-500/20 border-red-500/60 text-red-400 ring-2 ring-red-500/40'
                    : dpcAlert?.level === 'ARANCIONE'
                    ? 'bg-orange-500/20 border-orange-500/60 text-orange-400 ring-2 ring-orange-500/40'
                    : 'bg-amber-500/20 border-amber-500/60 text-amber-400 ring-2 ring-amber-500/40'
                  : alertCount > 0
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-white'
              }`}
              title={
                hasCriticalDpc
                  ? `Allerta Protezione Civile ${dpcAlert?.level} (Cala 1 & Cala 2) · Clicca per dettagli`
                  : 'Centro allerte e avvisi meteo'
              }
            >
              <Bell className={`w-4 h-4 ${hasCriticalDpc ? 'animate-bounce' : ''}`} />
              {(alertCount > 0 || hasCriticalDpc) && (
                <span
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full font-black text-[10px] flex items-center justify-center shadow-md"
                  style={{
                    backgroundColor: hasCriticalDpc
                      ? (dpcAlert?.level === 'ROSSO' ? '#EF4444' : dpcAlert?.level === 'ARANCIONE' ? '#F97316' : '#EAB308')
                      : '#F59E0B',
                    color: hasCriticalDpc && dpcAlert?.level === 'GIALLO' ? '#0f172a' : '#ffffff'
                  }}
                >
                  {alertCount > 0 ? alertCount : '!'}
                </span>
              )}
            </button>

            {/* Pulsante Crowdsourcing & Feedback ("Migliora l'App") */}
            {onOpenFeedback && (
              <button
                onClick={onOpenFeedback}
                title="Aiutaci a migliorare l'App (Crowdsourcing & Segnalazioni)"
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-neutral-900 border border-white/10 hover:bg-neutral-800 text-cyan-400 hover:text-cyan-300 flex items-center justify-center shrink-0 transition-all duration-200 active:scale-95 cursor-pointer shadow-sm"
                aria-label="Apri finestra di feedback e segnalazioni"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>
            )}

            {/* Pulsante Area Riservata / PIN Admin */}
            {isPinAuthenticated ? (
              <button
                onClick={onLogoutPin}
                title="Area Riservata ATTIVA (Climatologia ed Archivio sbloccati) • Clicca per disconnetterti"
                className="flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 transition-all active:scale-95 cursor-pointer shadow-sm shadow-emerald-950/30"
              >
                <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-bold hidden sm:inline">Admin</span>
              </button>
            ) : (
              <button
                onClick={onOpenPinModal}
                title="Accesso Riservato Amministrazione (PIN)"
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-neutral-900 border border-white/10 hover:bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center shrink-0 transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

