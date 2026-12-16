import React from 'react';
import { Radio, Compass, Radar, Newspaper, Menu } from 'lucide-react';

export interface BottomNavProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onOpenMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenMenu
}) => {
  const navItems = [
    {
      id: 'live',
      label: 'Stazioni Live',
      shortLabel: 'Live',
      icon: Radio,
      activeColor: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30 shadow-emerald-950/40',
      activeText: 'text-emerald-400 font-bold'
    },
    {
      id: 'synoptic-engine',
      label: 'Quadro Sinottico',
      shortLabel: 'Sinottico',
      icon: Compass,
      activeColor: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30 shadow-indigo-950/40',
      activeText: 'text-indigo-400 font-bold'
    },
    {
      id: 'radar',
      label: 'Radar Pioggia',
      shortLabel: 'Radar',
      icon: Radar,
      activeColor: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30 shadow-cyan-950/40',
      activeText: 'text-cyan-400 font-bold'
    },
    {
      id: 'news',
      label: 'Notizie & Analisi',
      shortLabel: 'Notizie',
      icon: Newspaper,
      activeColor: 'text-amber-400 bg-amber-500/15 border-amber-500/30 shadow-amber-950/40',
      activeText: 'text-amber-400 font-bold'
    }
  ];

  const handleSelect = (id: string) => {
    onSelectTab(id);
    if (id === 'synoptic-engine' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('synoptic-tab-activated', { detail: { timestamp: Date.now() } }));
    }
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
    <nav
      aria-label="Navigazione rapida inferiore"
      className="fixed bottom-0 inset-x-0 z-40 bg-neutral-950/90 backdrop-blur-2xl border-t border-neutral-800 shadow-[0_-8px_30px_rgba(0,0,0,0.6)] px-2 py-1.5"
    >
      <div className="max-w-xl mx-auto flex items-center justify-around gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all cursor-pointer relative ${
                isActive
                  ? 'text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/40'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl transition-all ${
                  isActive
                    ? `${item.activeColor} border shadow-md scale-105`
                    : 'bg-transparent'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>

              <span
                className={`text-[10px] tracking-tight mt-0.5 whitespace-nowrap transition-colors ${
                  isActive ? item.activeText : 'text-neutral-400'
                }`}
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>

              {isActive && (
                <span className="absolute bottom-0 w-8 h-0.5 rounded-full bg-cyan-400" />
              )}
            </button>
          );
        })}

        {/* 5° Pulsante: Menù a tendina / Hamburger (☰) per accedere a tutti i restanti moduli */}
        <button
          onClick={onOpenMenu}
          className="flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl text-neutral-400 hover:text-white hover:bg-neutral-800/40 transition-all cursor-pointer relative group"
          title="Tutti i moduli dell'applicazione (☰)"
        >
          <div className="p-1.5 rounded-xl bg-neutral-800/80 group-hover:bg-neutral-700/80 border border-neutral-700/60 transition-transform group-hover:scale-105">
            <Menu className="w-5 h-5 text-amber-400" />
          </div>

          <span className="text-[10px] tracking-tight text-neutral-300 group-hover:text-white mt-0.5 whitespace-nowrap font-medium">
            Altro ☰
          </span>
        </button>
      </div>
    </nav>
  );
};
