import React from 'react';
import { WeatherAlert } from '../types';
import { CloudLightning, CloudRain, Flame, Snowflake, AlertTriangle, X, ChevronRight, Bell } from 'lucide-react';

interface WeatherAlertBannerProps {
  alerts: WeatherAlert[];
  onOpenAlertsModal: () => void;
  onDismissAlert?: (id: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const WeatherAlertBanner: React.FC<WeatherAlertBannerProps> = ({
  alerts,
  onOpenAlertsModal,
  onDismissAlert,
  onNavigateTab
}) => {
  if (!alerts || alerts.length === 0) return null;

  // Show top priority alert
  const primaryAlert = alerts[0];

  const getAlertStyle = (type: WeatherAlert['type'], severity: WeatherAlert['severity']) => {
    switch (type) {
      case 'TEMPORALE':
        return {
          bg: 'bg-gradient-to-r from-purple-950/80 via-neutral-900 to-amber-950/40',
          border: 'border-purple-500/50',
          badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
          textAccent: 'text-purple-300',
          icon: <CloudLightning className="w-5 h-5 text-amber-400 shrink-0 animate-pulse" />
        };
      case 'MALTEMPO':
        return {
          bg: 'bg-gradient-to-r from-blue-950/80 via-neutral-900 to-cyan-950/40',
          border: 'border-blue-500/50',
          badgeBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
          textAccent: 'text-blue-300',
          icon: <CloudRain className="w-5 h-5 text-blue-400 shrink-0" />
        };
      case 'CALDO':
        return {
          bg: 'bg-gradient-to-r from-rose-950/80 via-neutral-900 to-amber-950/40',
          border: 'border-rose-500/50',
          badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          textAccent: 'text-rose-300',
          icon: <Flame className="w-5 h-5 text-rose-400 shrink-0 animate-pulse" />
        };
      case 'FREDDO':
        return {
          bg: 'bg-gradient-to-r from-cyan-950/80 via-neutral-900 to-blue-950/40',
          border: 'border-cyan-500/50',
          badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
          textAccent: 'text-cyan-300',
          icon: <Snowflake className="w-5 h-5 text-cyan-300 shrink-0" />
        };
      default:
        return {
          bg: 'bg-neutral-900',
          border: 'border-amber-500/40',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          textAccent: 'text-amber-300',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
        };
    }
  };

  const style = getAlertStyle(primaryAlert.type, primaryAlert.severity);

  return (
    <div
      id="weather-alert-banner"
      className={`p-4 rounded-2xl ${style.bg} border ${style.border} shadow-lg shadow-black/40 relative overflow-hidden transition-all duration-300 animate-in fade-in slide-in-from-top-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800">
            {style.icon}
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${style.badgeBg}`}>
                {primaryAlert.severity === 'ESTREMA' ? 'Allerta Estrema' : 'Allerta Attiva'}
              </span>
              <h4 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                {primaryAlert.title}
              </h4>
              <span className="text-[11px] text-neutral-400 font-mono">
                {primaryAlert.timestamp}
              </span>
            </div>
            <p className="text-xs text-neutral-300 line-clamp-1 sm:line-clamp-none">
              {primaryAlert.shortDescription}
              <span className="text-neutral-400 ml-1.5 hidden md:inline">
                ({primaryAlert.metricTrigger})
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          {(primaryAlert.type === 'TEMPORALE' || primaryAlert.type === 'MALTEMPO') && onNavigateTab && (
            <button
              onClick={() => onNavigateTab('radar')}
              className="px-3 py-1.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 border border-neutral-700 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Vedi Radar</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onOpenAlertsModal}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Centro Notifiche ({alerts.length})</span>
          </button>

          {onDismissAlert && (
            <button
              onClick={() => onDismissAlert(primaryAlert.id)}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/80 transition-colors cursor-pointer"
              title="Nascondi avviso"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
