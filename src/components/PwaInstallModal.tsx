import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Monitor,
  Share2,
  PlusSquare,
  CheckCircle2,
  X,
  Download,
  ShieldCheck,
  Zap,
  HardDrive,
  Copy,
  Check,
  ExternalLink,
  QrCode
} from 'lucide-react';

interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({ isOpen, onClose }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [showQr, setShowQr] = useState<boolean>(false);

  // Official permanent URL for the applet
  const appUrl = typeof window !== 'undefined' && window.location.origin.includes('run.app')
    ? window.location.origin
    : 'https://ais-pre-xpitl5kvoxynexbkng7hgf-234067746637.europe-west2.run.app';

  useEffect(() => {
    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // Detect if already installed as standalone PWA
    const isApp = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
    setIsStandalone(isApp);

    // Capture standard PWA install prompt (Chrome, Edge, Android, PC)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(appUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = appUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  if (!isOpen) return null;

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(appUrl)}&bgcolor=17-17-17&color=255-255-255&margin=1`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-amber-500 p-0.5 flex items-center justify-center shrink-0 shadow-lg">
            <img src="/icon-192.png" alt="Meteo Casole" className="w-full h-full rounded-2xl object-cover" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
              <span>Link & Installazione App Meteo Casole</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                PWA Nativa
              </span>
            </h3>
            <p className="text-xs text-neutral-400">
              Disponibile per iPhone 17 (iOS) e PC Desktop (Windows/Mac)
            </p>
          </div>
        </div>

        {/* Direct Link Box with 1-Click Copy */}
        <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-400 font-medium flex items-center gap-1.5">
              <span>🔗 Link Diretto dell'Applicazione:</span>
            </span>
            <button
              onClick={() => setShowQr(!showQr)}
              className="text-amber-400 hover:text-amber-300 flex items-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{showQr ? 'Nascondi QR Code' : 'Inquadra QR Code'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-mono text-neutral-200 select-all truncate">
              {appUrl}
            </div>
            <button
              onClick={handleCopyLink}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-500/20'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiato!' : 'Copia'}</span>
            </button>

            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Apri in nuova scheda"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* QR Code expansion */}
          {showQr && (
            <div className="pt-3 pb-1 border-t border-neutral-800 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-700 inline-block shadow-md">
                <img
                  src={qrCodeUrl}
                  alt="QR Code Meteo Casole"
                  className="w-36 h-36 rounded-lg object-contain"
                />
              </div>
              <div className="text-xs text-neutral-300 space-y-1 max-w-xs">
                <p className="font-bold text-neutral-100">📱 Inquadra con il tuo iPhone 17</p>
                <p className="text-neutral-400">
                  Punta la fotocamera del tuo telefono sul codice: comparirà la notifica per aprire l'app direttamente in <strong>Safari</strong>.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Benefits list */}
        <div className="grid grid-cols-2 gap-2.5 text-xs text-neutral-300">
          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Apertura a tutto schermo, rapida</span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Salvataggio locale automatico</span>
          </div>
        </div>

        {isStandalone ? (
          <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold">Applicazione già installata!</p>
              <p className="text-emerald-400/80">Stai già visualizzando l'applicazione a tutto schermo sul tuo dispositivo.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* iOS / iPhone 17 Step-by-Step Instructions */}
            <div className="space-y-3 bg-neutral-950/90 p-4 sm:p-5 rounded-2xl border border-neutral-800">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wide">
                <Smartphone className="w-4 h-4" />
                <span>Come installare su iPhone 17 (Safari)</span>
              </div>

              <ol className="space-y-2.5 text-xs text-neutral-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Apri il link in <strong>Safari</strong> (inquadrando il QR Code sopra o incollando il link).
                  </span>
                </li>

                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Tocca il pulsante <strong>Condividi</strong>{' '}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-800 text-blue-400 mx-1 border border-neutral-700">
                      <Share2 className="w-3.5 h-3.5 mr-1 inline" /> Condividi
                    </span>{' '}
                    (in basso al centro dello schermo di Safari).
                  </span>
                </li>

                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Scorri verso il basso e tocca{' '}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-800 text-amber-300 mx-1 border border-neutral-700 font-semibold">
                      <PlusSquare className="w-3.5 h-3.5 mr-1 inline" /> Aggiungi alla schermata Home
                    </span>.
                  </span>
                </li>

                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    4
                  </span>
                  <span>
                    Tocca <strong>"Aggiungi"</strong>: l'icona ufficiale di <strong>Meteo Casole</strong> apparirà sulla tua Home!
                  </span>
                </li>
              </ol>
            </div>

            {/* PC / Desktop Instructions */}
            <div className="space-y-3 bg-neutral-950/90 p-4 sm:p-5 rounded-2xl border border-neutral-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wide">
                  <Monitor className="w-4 h-4" />
                  <span>Installazione su PC Desktop (Windows / Mac)</span>
                </div>
              </div>

              <p className="text-xs text-neutral-300 leading-relaxed">
                Su computer (Chrome o Edge) clicca sull'icona col monitor <strong>⊕</strong> nella barra degli indirizzi in alto a destra, oppure usa il pulsante qui sotto:
              </p>

              {deferredPrompt ? (
                <button
                  onClick={handleInstallClick}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-98"
                >
                  <Download className="w-4 h-4" />
                  <span>Installa Adesso sul Computer (1 Clic)</span>
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-400 flex items-center gap-2">
                  <span className="text-amber-400 font-bold">💡</span>
                  <span>
                    Puoi aggiungere il link ai preferiti o creare il collegamento desktop direttamente da Chrome/Edge (Menu ⋮ &gt; Trasmetti, salva e condividi &gt; Installa pagina come app).
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-2 flex items-center justify-between text-xs text-neutral-500 border-t border-neutral-800/60">
          <span>Stazione Casole Bruzio (671m s.l.m.)</span>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
