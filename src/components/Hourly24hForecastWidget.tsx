import React, { useMemo } from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  CloudMoon,
  Cloud,
  CloudRain,
  CloudDrizzle,
  CloudLightning,
  Snowflake,
  CloudFog,
  Clock,
  Wind,
  Droplets,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import {
  Station24hForecast,
  HourlyForecastSlot
} from '../services/hourly24hForecastService';

interface Hourly24hForecastWidgetProps {
  forecast: Station24hForecast | null;
  isLoading?: boolean;
  stationKey: 'CELICO' | 'CASOLE';
}

/**
 * Renderizza l'icona meteorologica corretta per lo slot orario
 */
function renderSlotWeatherIcon(
  iconType: HourlyForecastSlot['iconType'],
  className: string = 'w-6 h-6'
) {
  switch (iconType) {
    case 'clear':
      return <Sun className={`${className} text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]`} />;
    case 'clearNight':
      return <Moon className={`${className} text-indigo-300 drop-shadow-[0_0_8px_rgba(165,180,252,0.4)]`} />;
    case 'partlyCloudy':
      return <CloudSun className={`${className} text-amber-300`} />;
    case 'partlyCloudyNight':
      return <CloudMoon className={`${className} text-indigo-300`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-300`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-400`} />;
    case 'rain':
      return <CloudRain className={`${className} text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.4)]`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-purple-400 drop-shadow-[0_0_10px_rgba(168,85,247,0.5)] animate-pulse`} />;
    case 'snow':
      return <Snowflake className={`${className} text-blue-200 drop-shadow-[0_0_8px_rgba(191,219,254,0.6)]`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-400`} />;
    default:
      return <CloudSun className={`${className} text-neutral-300`} />;
  }
}

export const Hourly24hForecastWidget: React.FC<Hourly24hForecastWidgetProps> = ({
  forecast,
  isLoading = false,
  stationKey
}) => {
  const isCelico = stationKey === 'CELICO';
  const themeBorder = isCelico ? 'border-cyan-500/20' : 'border-emerald-500/20';
  const themeAccent = isCelico ? 'text-cyan-400' : 'text-emerald-400';
  const themeGlow = isCelico ? 'bg-cyan-500/10' : 'bg-emerald-500/10';
  const themeBadge = isCelico
    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

  if (isLoading || !forecast) {
    return (
      <div className={`bg-slate-900/60 backdrop-blur-2xl border ${themeBorder} rounded-3xl p-4 sm:p-5 shadow-2xl relative overflow-hidden animate-pulse`}>
        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
          <div className="h-4 w-32 bg-slate-800 rounded" />
          <div className="h-4 w-20 bg-slate-800 rounded" />
        </div>
        <div className="h-4 w-3/4 bg-slate-800 rounded mb-4" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2 min-w-[55px]">
              <div className="h-3 w-8 bg-slate-800 rounded" />
              <div className="h-6 w-6 bg-slate-800 rounded-full" />
              <div className="h-4 w-6 bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const { summaryText, slots, maxGustKmh } = forecast;

  return (
    <div className={`bg-slate-900/60 backdrop-blur-2xl border ${themeBorder} hover:border-white/20 transition-all duration-300 rounded-3xl p-4 sm:p-5 shadow-2xl relative overflow-hidden group`}>
      {/* Sfondo sfumato d'atmosfera */}
      <div className={`absolute top-0 right-0 w-48 h-48 ${themeGlow} rounded-full blur-3xl pointer-events-none -mr-12 -mt-12`} />

      {/* Intestazione del Riquadro 24h stile Apple Meteo */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          <Clock className={`w-4 h-4 ${themeAccent} shrink-0`} />
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
            <span>Previsione 24 Ore</span>
            <span className="text-neutral-500">·</span>
            <span className="text-neutral-400 font-normal capitalize">
              {forecast.stationName} ({forecast.elevation}m)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${themeBadge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isCelico ? 'bg-cyan-400' : 'bg-emerald-400'} animate-pulse`} />
            <span>Nowcasting assimilato</span>
          </span>
        </div>
      </div>

      {/* Livello 1: Sintesi Testuale Dinamica (max 2 righe) */}
      <div className="mb-3.5">
        <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-normal min-h-[36px] flex items-center">
          {summaryText}
        </p>
      </div>

      {/* Livello 2: Striscia Oraria Orizzontale Scorrevole (Stile Apple Meteo - Esattamente le prossime 24h) */}
      <div className="relative">
        <div className="overflow-x-auto pb-2 pt-1 flex items-stretch gap-2.5 sm:gap-3 scrollbar-none touch-pan-x scroll-smooth select-none">
          {slots.map((slot, index) => {
            const isNowSlot = slot.isNow;
            const hasRainProb = slot.rainProb >= 20;

            return (
              <div
                key={index}
                className={`flex flex-col items-center justify-between min-w-[56px] sm:min-w-[60px] py-2.5 px-1.5 rounded-2xl transition-all duration-200 shrink-0 ${
                  isNowSlot
                    ? isCelico
                      ? 'bg-cyan-500/15 border border-cyan-500/40 shadow-md shadow-cyan-500/10'
                      : 'bg-emerald-500/15 border border-emerald-500/40 shadow-md shadow-emerald-500/10'
                    : 'bg-white/5 hover:bg-white/10 border border-white/5'
                }`}
                title={`${slot.isNow ? 'Adesso (Dato reale)' : `Ore ${slot.timeLabel}:00`}: ${slot.conditionLabel} • Temp: ${slot.temp.toFixed(1)}°C • Pioggia: ${slot.rainProb}% (${slot.rainMm} mm) • Vento: ${slot.windSpeed} km/h (Raffica ${slot.windGust} km/h)`}
              >
                {/* Orario in alto */}
                <span
                  className={`text-xs font-mono font-bold tracking-tight mb-2 ${
                    isNowSlot
                      ? themeAccent
                      : 'text-neutral-300'
                  }`}
                >
                  {slot.timeLabel}
                </span>

                {/* Icona meteo al centro con % probabilità pioggia in azzurro se >= 20% */}
                <div className="flex flex-col items-center justify-center my-1 min-h-[46px]">
                  {renderSlotWeatherIcon(slot.iconType, 'w-6 h-6 sm:w-7 sm:h-7')}

                  {/* Percentuale probabilità pioggia */}
                  {hasRainProb ? (
                    <span className="text-[10px] font-bold text-sky-400 mt-1 font-mono tracking-tight leading-none drop-shadow-xs">
                      {slot.rainProb}%
                    </span>
                  ) : (
                    <span className="h-[10px] mt-1 block" />
                  )}
                </div>

                {/* Temperatura prevista in °C in basso */}
                <span className="text-sm sm:text-base font-bold text-white tracking-tight mt-1 font-mono">
                  {Math.round(slot.temp)}°
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
