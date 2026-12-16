import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  FileText,
  ExternalLink,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  X,
  Download
} from 'lucide-react';
import {
  ProtezioneCivileAlertData,
  fetchProtezioneCivileAlerts,
  checkAndNotifyDpcAlertChange,
  isDpcBannerDismissed,
  dismissDpcBanner,
  sanitizeDpcAlertForCurrentTime
} from '../services/protezioneCivileAlertsService';
import { openProtezioneCivilePdf } from './ProtezioneCivilePdfModal';

interface ProtezioneCivileAlertBannerProps {
  onOpenModal?: () => void;
  standalone?: boolean;
}

export const ProtezioneCivileAlertBanner: React.FC<ProtezioneCivileAlertBannerProps> = ({
  onOpenModal,
  standalone = false
}) => {
  const [alertData, setAlertData] = useState<ProtezioneCivileAlertData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [showDetails, setShowDetails] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const loadAlerts = (force = false) => {
      fetchProtezioneCivileAlerts(force)
        .then((data) => {
          if (!mounted) return;
          const cleanData = sanitizeDpcAlertForCurrentTime(data);
          setAlertData(cleanData);
          setLoading(false);

          // Controllo e gestione notifica locale (salvata in localStorage)
          checkAndNotifyDpcAlertChange(cleanData);

          // Controllo se il banner è stato temporaneamente chiuso dall'utente per questo bollettino
          if (cleanData.isCritical && isDpcBannerDismissed(cleanData.bulletinNumber)) {
            setIsDismissed(true);
          } else if (!cleanData.isCritical) {
            setIsDismissed(false);
          }
        })
        .catch((err) => {
          console.warn('Errore caricamento alert DPC banner:', err);
          if (mounted) setLoading(false);
        });
    };

    // Caricamento iniziale
    loadAlerts(false);

    // =========================================================================
    // TRIGGER AUTOMATICO DI TRANSIZIONE ALLO SCOCCARE DELLA MEZZANOTTE (00:00:00)
    // =========================================================================
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 1, 0); // 1 secondo dopo la mezzanotte
    const msUntilMidnight = Math.max(1000, midnight.getTime() - now.getTime());

    const midnightTimeout = setTimeout(() => {
      if (mounted) {
        loadAlerts(true);
      }
    }, msUntilMidnight);

    // Check al resume o focus della PWA / sblocco schermo smartphone
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadAlerts(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Polling ogni 3 minuti
    const interval = setInterval(() => {
      loadAlerts(false);
    }, 180000);

    return () => {
      mounted = false;
      clearInterval(interval);
      clearTimeout(midnightTimeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  if (loading || !alertData) {
    return null;
  }

  // 1. STATO VERDE (Nessuna allerta): Interfaccia pulita senza avvisi invasivi
  if (!alertData.isCritical || alertData.level === 'VERDE') {
    return (
      <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs transition-all shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0 truncate">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 ring-2 ring-emerald-500/30" />
          <span className="font-semibold text-slate-800 dark:text-neutral-200 truncate">
            Protezione Civile Calabria:
          </span>
          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
            Stato Verde (Nessuna allerta)
          </span>
          <span className="hidden sm:inline text-slate-600 dark:text-neutral-400">
            · Sotto-zone Cala 1 (Presila) &amp; Cala 2 (Sila)
          </span>
        </div>

        <div className="shrink-0 flex items-center gap-3">
          <button
            type="button"
            onClick={() => openProtezioneCivilePdf(alertData.pdfUrl || '/api/protezione-civile/bollettino-pdf')}
            title="Consulta il riepilogo del Bollettino Ufficiale in-app"
            className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 underline cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            <span>Bollettino In-App</span>
          </button>
          <a
            href={alertData.pdfUrl || '/api/protezione-civile/bollettino-pdf'}
            target="_blank"
            rel="noopener noreferrer"
            title="Scarica / Apri il file PDF ufficiale"
            className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 underline cursor-pointer"
          >
            <span>PDF</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  }

  // Se l'utente ha temporaneamente chiuso il banner critico per questa sessione
  if (isDismissed) {
    return (
      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs shadow-xs">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          <span className="font-semibold">
            Allerta {alertData.level} in corso (Sotto-zone Cala 1 &amp; Cala 2)
          </span>
        </div>
        <button
          onClick={() => setIsDismissed(false)}
          className="text-[11px] underline font-bold cursor-pointer hover:opacity-80"
        >
          Mostra Avviso Completo
        </button>
      </div>
    );
  }

  // 2. STATO CRITICO: GIALLO (#EAB308), ARANCIONE (#F97316), ROSSO (#EF4444)
  const isGiallo = alertData.level === 'GIALLO';
  const isArancione = alertData.level === 'ARANCIONE';
  const isRosso = alertData.level === 'ROSSO';

  // Configurazione grafica corrispondente al codice colore ufficiale richiesto
  const officialBgColor = isGiallo ? '#EAB308' : isArancione ? '#F97316' : '#EF4444';
  const officialTextColor = isGiallo ? '#0f172a' : '#ffffff';
  const borderClass = isGiallo ? 'border-amber-600' : isArancione ? 'border-orange-700' : 'border-red-700';
  const shadowClass = isGiallo ? 'shadow-amber-500/20' : isArancione ? 'shadow-orange-500/25' : 'shadow-red-500/30';

  const sublineColor = isGiallo
    ? 'text-neutral-900 font-medium'
    : 'text-neutral-100 font-medium';

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDismissed(true);
    dismissDpcBanner(alertData.bulletinNumber);
  };

  return (
    <div
      className={`rounded-2xl border-2 p-4 sm:p-5 shadow-xl transition-all duration-300 backdrop-blur-md relative overflow-hidden ${borderClass} ${shadowClass} ${standalone ? 'mb-4' : ''}`}
      style={{ backgroundColor: officialBgColor, color: officialTextColor }}
      role="alert"
    >
      {/* Sfondo con gradiente sottile per eleganza visiva */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/5 to-transparent pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Blocco Principale con Icona, Tipologia e Validità */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="shrink-0 p-2.5 rounded-xl bg-black/15 backdrop-blur-sm mt-0.5">
            {isRosso ? (
              <ShieldAlert className="w-6 h-6 animate-pulse text-white" />
            ) : isArancione ? (
              <AlertTriangle className="w-6 h-6 animate-bounce text-white" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-neutral-950" />
            )}
          </div>

          <div className="space-y-1 min-w-0">
            {/* Header del Banner con Badge Livello e Bollettino */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider border shadow-xs"
                style={{
                  backgroundColor: isGiallo ? 'rgba(0, 0, 0, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                  color: isGiallo ? '#0f172a' : '#ffffff',
                  borderColor: isGiallo ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.35)'
                }}
              >
                ALLERTA {alertData.level}
              </span>

              <span className={`text-xs font-bold tracking-tight opacity-90 ${sublineColor}`}>
                Protezione Civile Regione Calabria · {alertData.bulletinNumber}
              </span>
            </div>

            {/* Tipologia di Rischio Principale */}
            <h3 className="text-base sm:text-lg font-black tracking-tight leading-snug">
              {alertData.riskType}
            </h3>

            {/* Validità Temporale dell'Avviso */}
            <div className={`text-xs sm:text-sm font-semibold flex items-center gap-1.5 ${sublineColor}`}>
              <span className="font-extrabold uppercase">Validità:</span>
              <span>{alertData.validity}</span>
            </div>

            {/* Sotto-zone di riferimento specifiche */}
            <p className={`text-[11px] sm:text-xs pt-0.5 ${sublineColor} opacity-95`}>
              Sotto-zone di allerta interessate: <strong className="underline">Cala 1</strong> (Bacino Crati/Presila) e <strong className="underline">Cala 2</strong> (Sila - Celico &amp; Casole Bruzio).
            </p>
          </div>
        </div>

        {/* Azioni: Tasto "Leggi Bollettino Ufficiale" e controlli */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 self-end md:self-auto pt-2 md:pt-0">
          {/* Tasto "Leggi Bollettino In-App" per aprire il riepilogo e quadro zonale */}
          <button
            type="button"
            onClick={() => openProtezioneCivilePdf(alertData.pdfUrl || '/api/protezione-civile/bollettino-pdf')}
            title="Consulta il riepilogo ufficiale in-app con quadro criticità Cala 1 e Cala 2"
            className="px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all transform active:scale-95 cursor-pointer shadow-md"
            style={{
              backgroundColor: isGiallo ? '#0f172a' : '#ffffff',
              color: isGiallo ? '#ffffff' : '#0f172a'
            }}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Leggi Bollettino In-App</span>
          </button>

          {/* Link diretto al file PDF Ufficiale */}
          <a
            href={alertData.pdfUrl || '/api/protezione-civile/bollettino-pdf'}
            target="_blank"
            rel="noopener noreferrer"
            title="Scarica / Apri file PDF Ufficiale"
            className="px-3 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer shadow-md border border-black/10 dark:border-white/20"
            style={{
              backgroundColor: isGiallo ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.18)',
              color: isGiallo ? '#0f172a' : '#ffffff'
            }}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>PDF</span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
          </a>

          {/* Tasto Espandi Dettagli Zonali */}
          <button
            onClick={() => setShowDetails(!showDetails)}
            className={`p-2 rounded-xl bg-black/15 hover:bg-black/25 transition-all text-xs font-bold flex items-center gap-1 cursor-pointer ${isGiallo ? 'text-neutral-950' : 'text-white'}`}
            title="Dettagli zonali specifici per Cala 1 e Cala 2"
          >
            {showDetails ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {/* Tasto Chiudi Temporaneamente */}
          <button
            onClick={handleDismiss}
            className={`p-2 rounded-xl bg-black/15 hover:bg-black/25 transition-all cursor-pointer opacity-75 hover:opacity-100 ${isGiallo ? 'text-neutral-950' : 'text-white'}`}
            title="Nascondi per questa sessione"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sezione Dettagli Zonali Espandibile */}
      {showDetails && (
        <div className="mt-4 pt-3.5 border-t border-black/15 relative z-10 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-black/10 backdrop-blur-sm">
              <div className="font-bold flex items-center justify-between">
                <span>Cala 1 (Bacino Crati / Presila):</span>
                <span className="font-extrabold uppercase">
                  Oggi: {alertData.targetZones.cala1.todayLevel} · Domani: {alertData.targetZones.cala1.tomorrowLevel}
                </span>
              </div>
              <p className="text-[11px] opacity-90 mt-0.5">
                Area di fondovalle e versante occidentale verso la confluenza del Crati.
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-black/10 backdrop-blur-sm">
              <div className="font-bold flex items-center justify-between">
                <span>Cala 2 (Sila / Presila Greca):</span>
                <span className="font-extrabold uppercase">
                  Oggi: {alertData.targetZones.cala2.todayLevel} · Domani: {alertData.targetZones.cala2.tomorrowLevel}
                </span>
              </div>
              <p className="text-[11px] opacity-90 mt-0.5">
                Area montana e contrafforti silani di Celico (820 m) e Casole Bruzio (671 m).
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] opacity-80 pt-1">
            <span>Fonte: {alertData.source}</span>
            <span>Data documento: {alertData.documentDateFormatted}</span>
          </div>
        </div>
      )}
    </div>
  );
};
