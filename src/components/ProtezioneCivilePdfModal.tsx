import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Download,
  ShieldAlert,
  Loader2,
  RefreshCw,
  FileText,
  ExternalLink
} from 'lucide-react';
import {
  ProtezioneCivileAlertData,
  fetchProtezioneCivileAlerts,
  sanitizeDpcAlertForCurrentTime
} from '../services/protezioneCivileAlertsService';

export const DPC_PDF_MODAL_EVENT = 'open-dpc-pdf-modal';

/**
 * Funzione di utilità globale per aprire la modale del Bollettino Protezione Civile da qualsiasi componente
 */
export function openProtezioneCivilePdf(
  url: string = '/api/protezione-civile/bollettino-pdf'
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DPC_PDF_MODAL_EVENT, { detail: { url } })
    );
  }
}

interface ProtezioneCivilePdfModalProps {
  initialUrl?: string;
}

export const ProtezioneCivilePdfModal: React.FC<ProtezioneCivilePdfModalProps> = ({ initialUrl }) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [pdfUrl, setPdfUrl] = useState<string>(initialUrl || '/api/protezione-civile/bollettino-pdf');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [alertSummary, setAlertSummary] = useState<ProtezioneCivileAlertData | null>(null);

  const isHistoryPushedRef = useRef<boolean>(false);

  const loadAlertSummary = useCallback(async (force = false) => {
    try {
      const data = await fetchProtezioneCivileAlerts(force);
      setAlertSummary(sanitizeDpcAlertForCurrentTime(data));
    } catch (e) {
      console.warn('Avviso caricamento riepilogo bollettino:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const openModal = useCallback(
    (targetUrl: string = '/api/protezione-civile/bollettino-pdf') => {
      setPdfUrl(targetUrl);
      setIsLoading(true);
      setIsOpen(true);

      document.body.style.overflow = 'hidden';

      try {
        if (!isHistoryPushedRef.current) {
          window.history.pushState({ dpcPdfModalOpen: true }, '');
          isHistoryPushedRef.current = true;
        }
      } catch (e) {
        console.warn('Impossibile gestire history.pushState:', e);
      }

      loadAlertSummary(false);
    },
    [loadAlertSummary]
  );

  const closeModal = useCallback((shouldPopHistory = true) => {
    if (shouldPopHistory && isHistoryPushedRef.current) {
      isHistoryPushedRef.current = false;
      try {
        window.history.back();
      } catch (e) {
        console.warn('Errore durante history.back():', e);
      }
    } else {
      isHistoryPushedRef.current = false;
    }

    setIsOpen(false);
    setIsLoading(false);
    document.body.style.overflow = '';
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handlePopState = () => {
      closeModal(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeModal]);

  useEffect(() => {
    const handleCustomOpen = (event: Event) => {
      const customEvent = event as CustomEvent<{ url?: string }>;
      const target = customEvent.detail?.url || '/api/protezione-civile/bollettino-pdf';
      openModal(target);
    };

    window.addEventListener(DPC_PDF_MODAL_EVENT, handleCustomOpen);
    return () => {
      window.removeEventListener(DPC_PDF_MODAL_EVENT, handleCustomOpen);
    };
  }, [openModal]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bollettino Ufficiale Protezione Civile Calabria"
      className="fixed inset-0 z-[9998] flex flex-col bg-slate-950 text-white overflow-hidden animate-in fade-in duration-200"
    >
      {/* ========================================================================= */}
      {/* BARRA SUPERIORE FISSA (STICKY TOP, Z-INDEX 9999)                         */}
      {/* ========================================================================= */}
      <header
        style={{ position: 'sticky', top: 0, zIndex: 9999 }}
        className="w-full bg-slate-950/98 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3 shadow-2xl shrink-0 select-none"
      >
        {/* SINISTRA: Pulsante chiaro "← Torna all'App" */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => closeModal(true)}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-cyan-600/30 transition-all active:scale-95 cursor-pointer shrink-0 border border-cyan-400/40"
            title="Chiudi e torna all'applicazione"
          >
            <span>← Torna all&apos;App</span>
          </button>

          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hidden sm:inline-flex shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-white truncate leading-tight">
                Riepilogo &amp; Quadro Criticità (In-App)
              </h2>
              <p className="text-[10px] sm:text-[11px] text-slate-400 truncate hidden md:block">
                Protezione Civile Calabria · Zone Cala 1 (Presila) &amp; Cala 2 (Sila)
              </p>
            </div>
          </div>
        </div>

        {/* DESTRA: Aggiorna, Link diretto PDF e Pulsante Circolare "✕" (Chiudi) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              loadAlertSummary(true);
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors cursor-pointer"
            title="Aggiorna dati bollettino"
            aria-label="Aggiorna dati bollettino"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-800/60 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            title="Scarica / Apri file PDF Ufficiale"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">PDF Ufficiale</span>
          </a>

          {/* Pulsante circolare "✕" (Chiudi) ben visibile */}
          <button
            type="button"
            onClick={() => closeModal(true)}
            aria-label="Chiudi"
            title="Chiudi e torna alla schermata precedente (Esc)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-600 hover:bg-red-500 active:bg-red-700 text-white border border-red-400/60 shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center font-black text-base leading-none shrink-0"
          >
            ✕
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* CORPO MODALE: SOLO RIEPILOGO TESTUALE LEGGIBILE + LINK DIRETTO PDF        */}
      {/* ========================================================================= */}
      <div
        className="flex-1 w-full relative bg-slate-950 flex flex-col items-center overflow-y-auto px-3 sm:px-6 py-4"
        style={{ WebkitOverflowScrolling: 'touch', overflowY: 'auto' }}
      >
        {isLoading && !alertSummary && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 z-20 pointer-events-none p-4 text-center">
            <Loader2 className="w-10 h-10 text-cyan-400 animate-spin mb-3" />
            <span className="text-sm font-bold text-white">Caricamento Bollettino Ufficiale...</span>
            <span className="text-xs text-slate-400 mt-1">Protezione Civile Regione Calabria</span>
          </div>
        )}

        <div className="w-full max-w-4xl space-y-5 pb-12 text-left">
          {/* Header Quadro Regionale */}
          <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-4 h-4 rounded-full animate-pulse shrink-0"
                  style={{ backgroundColor: alertSummary?.colorHex || '#10b981' }}
                />
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Bollettino di Criticità Regionale · {alertSummary?.bulletinNumber || 'MAU Ufficiale'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Centro Funzionale Decentrato (CFD) · Protezione Civile Regione Calabria
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="px-3 py-1 rounded-xl font-mono font-black text-xs sm:text-sm tracking-wider uppercase border shadow"
                  style={{
                    backgroundColor: `${alertSummary?.colorHex || '#10b981'}25`,
                    color: alertSummary?.colorHex || '#10b981',
                    borderColor: `${alertSummary?.colorHex || '#10b981'}60`
                  }}
                >
                  LIVELLO {alertSummary?.level || 'VERDE'}
                </span>
              </div>
            </div>

            {/* Rischio e Validità */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <span className="text-[11px] text-slate-400 uppercase font-mono block">Tipologia di Rischio</span>
                <strong className="text-white font-medium mt-0.5 block">
                  {alertSummary?.riskType || 'Assenza di fenomeni significativi prevedibili'}
                </strong>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <span className="text-[11px] text-slate-400 uppercase font-mono block">Finestra di Validità</span>
                <strong className="text-cyan-300 font-mono mt-0.5 block">
                  {alertSummary?.validity || 'Dalle ore 00:00 alle 24:00'}
                </strong>
              </div>
            </div>
          </div>

          {/* Dettaglio Zonale: Cala 1 (Presila) vs Cala 2 (Sila) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* ZONA CALA 1 */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div>
                  <h4 className="font-bold text-white text-sm sm:text-base">Zona CALA 1</h4>
                  <span className="text-[11px] text-cyan-400 font-medium">
                    Versante Tirrenico Settentrionale &amp; Presila Cosentina
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Bacino Crati
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-slate-300">Criticità Prevista Oggi:</span>
                  <span className="font-bold font-mono text-slate-100">
                    {alertSummary?.targetZones?.cala1?.todayLevel || 'VERDE'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-slate-300">Criticità Prevista Domani:</span>
                  <span className="font-bold font-mono text-slate-100">
                    {alertSummary?.targetZones?.cala1?.tomorrowLevel || 'VERDE'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 pt-1 leading-relaxed">
                  Comprende l&apos;asta fluviale del Crati, i rilievi della Catena Costiera orientale e i versanti occidentali della Presila Cosentina.
                </p>
              </div>
            </div>

            {/* ZONA CALA 2 */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div>
                  <h4 className="font-bold text-white text-sm sm:text-base">Zona CALA 2</h4>
                  <span className="text-[11px] text-emerald-400 font-medium">
                    Altopiano della Sila &amp; Presila Greca
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Celico · Casole
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-slate-300">Criticità Prevista Oggi:</span>
                  <span className="font-bold font-mono text-slate-100">
                    {alertSummary?.targetZones?.cala2?.todayLevel || 'VERDE'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <span className="text-slate-300">Criticità Prevista Domani:</span>
                  <span className="font-bold font-mono text-slate-100">
                    {alertSummary?.targetZones?.cala2?.tomorrowLevel || 'VERDE'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 pt-1 leading-relaxed">
                  Comprende i centri abitati di Celico (820m), Casole Bruzio (671m), l&apos;Altopiano Silano e i valichi montani della SS107.
                </p>
              </div>
            </div>
          </div>

          {/* Quadro di Auto-Protezione & Norme di Comportamento */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs sm:text-sm space-y-2.5">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Norme di Comportamento e Auto-Protezione Protezione Civile</span>
            </h4>
            <ul className="list-disc list-inside space-y-1 text-slate-300 text-xs leading-relaxed">
              <li>Evitare di sostare nei pressi di corsi d&apos;acqua montani, canali e torrenti durante precipitazioni intense.</li>
              <li>Prestare massima cautela alla guida sui viadotti e valichi esposti della SS107 Silana Crotonese in presenza di raffiche di vento o visibilità ridotta.</li>
              <li>Non sostare nei locali seminterrati o a livello stradale in caso di improvvisi ruscellamenti urbani.</li>
              <li>In caso di emergenza, contattare la Sala Operativa Regionale della Protezione Civile Calabria o il Numero Unico di Emergenza 112.</li>
            </ul>
          </div>

          {/* Link Diretto PDF Originale (Nessun iframe/gview HTML) */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-white block">Documento PDF Originale (3 Pagine)</span>
              <span className="text-[11px] text-slate-400 block">
                Accesso diretto al documento ufficiale della Protezione Civile Calabria
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-600/30 transition-all cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Scarica / Apri file PDF Ufficiale</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
              </a>

              <a
                href="https://pc2.protezionecivilecalabria.it/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-200 hover:text-white font-bold text-xs flex items-center gap-1.5 border border-slate-700 transition-all cursor-pointer"
              >
                <span>Portale Protezione Civile</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
