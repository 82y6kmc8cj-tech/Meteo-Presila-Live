import React, { useEffect } from 'react';
import {
  Radio,
  Compass,
  Radar,
  Newspaper,
  FileText,
  Wind,
  Globe,
  GitBranch,
  SunMedium,
  CloudRain,
  LineChart,
  CloudSun,
  BarChart3,
  Calendar,
  FileSpreadsheet,
  ShieldCheck,
  X,
  ChevronRight,
  Sparkles
} from 'lucide-react';

export interface DirectNavMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  correctionsCount?: number;
  isPinAuthenticated?: boolean;
}

interface NavSection {
  title: string;
  items: {
    id: string;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
    isPrimary?: boolean;
    badge?: string;
  }[];
}

export const DirectNavMenu: React.FC<DirectNavMenuProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  correctionsCount = 0,
  isPinAuthenticated = false
}) => {
  // Close menu on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const sections: NavSection[] = [
    {
      title: 'MODULI PRINCIPALI (ACCESSO RAPIDO)',
      items: [
        {
          id: 'live',
          label: 'Stazioni Live',
          description: 'Telemetria in tempo reale Celico (820m) & Casole (650m)',
          icon: Radio,
          accentColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
          isPrimary: true,
          badge: 'LIVE'
        },
        {
          id: 'synoptic-engine',
          label: 'Quadro Sinottico',
          description: 'Dinamica Z500, T850, SLP ed evoluzione presilana',
          icon: Compass,
          accentColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
          isPrimary: true,
          badge: 'MODELLI'
        },
        {
          id: 'radar',
          label: 'Radar Pioggia',
          description: 'Mappe radar riflettività e nowcasting precipitativo',
          icon: Radar,
          accentColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
          isPrimary: true,
          badge: 'DOPPLER'
        },
        {
          id: 'news',
          label: 'Notizie & Analisi',
          description: 'Insight locali Presila e aggiornamenti clima globali',
          icon: Newspaper,
          accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
          isPrimary: true,
          badge: 'FEED'
        }
      ]
    },
    {
      title: 'PREVISIONI & DINAMICA ATMOSFERICA',
      items: [
        {
          id: 'bulletin',
          label: 'Bollettino Presila',
          description: 'Previsioni per domani, tendenza a 3 giorni & sintesi Celico-Casole',
          icon: FileText,
          accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30'
        },
        {
          id: 'wind',
          label: 'Anemologia Vento',
          description: 'Analisi anemologica, brezze di pendio e raffiche',
          icon: Wind,
          accentColor: 'text-teal-400 bg-teal-500/10 border-teal-500/30'
        },
        {
          id: 'spaghetti',
          label: 'Spaghetti Meteo',
          description: 'Ensemble GFS & ECMWF multi-membro per Celico',
          icon: GitBranch,
          accentColor: 'text-blue-400 bg-blue-500/10 border-blue-500/30'
        },
        {
          id: 'rain-nowcast',
          label: 'Nowcasting Pioggia Live',
          description: 'Probabilità e tempistiche pioggia prossime ore',
          icon: CloudRain,
          accentColor: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30'
        }
      ]
    },
    ...(isPinAuthenticated ? [
      {
        title: 'CLIMATOLOGIA & STORICO (1940 - OGGI)',
        items: [
          {
            id: 'era5',
            label: 'Storico Clima ERA5',
            description: 'Reanalisi Copernicus 1940-2026, warming stripes ed estremi',
            icon: Globe,
            accentColor: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
            badge: '1940-2026'
          },
          {
            id: 'climate-analysis',
            label: 'Trend Climatico D3',
            description: 'Grafici interattivi ad alta risoluzione delle anomalie',
            icon: LineChart,
            accentColor: 'text-rose-400 bg-rose-500/10 border-rose-500/30'
          },
          {
            id: 'teleconnections',
            label: 'Teleconnessioni (ENSO, NAO, AO)',
            description: 'Pattern di circolazione su larga scala e correlazioni',
            icon: Globe,
            accentColor: 'text-violet-400 bg-violet-500/10 border-violet-500/30'
          },
          {
            id: 'seasonal',
            label: 'Analisi Stagionale',
            description: 'Comportamento stagionale e scarti termopluviometrici',
            icon: CloudSun,
            accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30'
          },
          {
            id: 'yearly',
            label: 'Grafici Annuali',
            description: 'Andamento anno per anno con medie mensili',
            icon: BarChart3,
            accentColor: 'text-blue-400 bg-blue-500/10 border-blue-500/30'
          },
          {
            id: 'multiyear',
            label: 'Confronto Multianno',
            description: 'Comparazione incrociata tra annate storiche',
            icon: Calendar,
            accentColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30'
          }
        ]
      },
      {
        title: 'ARCHIVIO DATI & STRUMENTI',
        items: [
          {
            id: 'table',
            label: 'Database Storico',
            description: 'Archivio tabellare consultabile e metriche aggregate',
            icon: FileSpreadsheet,
            accentColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
          },
          {
            id: 'corrections',
            label: 'Audit Correzioni',
            description: `Registro certificato (${correctionsCount} rettifiche sanate)`,
            icon: ShieldCheck,
            accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30'
          }
        ]
      }
    ] : [])
  ];

  const handleSelect = (tabId: string) => {
    onSelectTab(tabId);
    if (tabId === 'synoptic-engine' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('synoptic-tab-activated', { detail: { timestamp: Date.now() } }));
    }
    onClose();
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      const mainContainer = document.getElementById('app-content') || document.querySelector('.main-container') || document.querySelector('.tab-content');
      if (mainContainer) mainContainer.scrollTop = 0;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 backdrop-blur-md overflow-y-auto p-4 sm:p-6 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden my-6 sm:my-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header del Menu */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950/60 sticky top-0 z-10 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>Menù Navigazione Moduli</span>
              </h2>
              <p className="text-xs text-neutral-400">
                Accesso diretto con singolo click a tutti i moduli meteorologici
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer border border-neutral-700/60"
            title="Chiudi Menù (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista Sezioni e Moduli */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[calc(85vh-80px)] overflow-y-auto">
          {sections.map((sec, idx) => (
            <div key={idx} className="space-y-2.5">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-400 px-1">
                {sec.title}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                        isActive
                          ? 'bg-neutral-800/90 border-cyan-500/60 ring-1 ring-cyan-500/50 shadow-lg shadow-cyan-950/40'
                          : 'bg-neutral-950/60 border-neutral-800/80 hover:bg-neutral-800/50 hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`p-2.5 rounded-xl border shrink-0 transition-transform group-hover:scale-105 ${item.accentColor}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-bold truncate ${
                                isActive ? 'text-cyan-300' : 'text-neutral-100 group-hover:text-white'
                              }`}
                            >
                              {item.label}
                            </span>
                            {item.badge && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-md bg-neutral-800 text-neutral-300 border border-neutral-700">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-400 truncate mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center pl-1 text-neutral-500 group-hover:text-neutral-300">
                        {isActive ? (
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        ) : (
                          <ChevronRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer del Menu */}
        <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950/60 flex items-center justify-between text-xs text-neutral-400">
          <span>Tocca un modulo per aprirlo immediatamente</span>
          <button
            onClick={onClose}
            className="text-neutral-300 hover:text-white underline cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
