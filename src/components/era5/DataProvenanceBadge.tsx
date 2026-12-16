import React from 'react';
import { DataProvenanceTier } from '../../types';
import { MapPin, Globe, Satellite, Cpu } from 'lucide-react';

interface Props {
  tier: DataProvenanceTier;
  detail?: string;
  size?: 'sm' | 'md' | 'lg';
  showDescription?: boolean;
}

export const DataProvenanceBadge: React.FC<Props> = ({
  tier,
  detail,
  size = 'md',
  showDescription = false
}) => {
  const getTierConfig = () => {
    switch (tier) {
      case 'TIER_A_LOCAL_OBSERVATION':
        return {
          code: 'LIVELLO A',
          label: 'OSSERVAZIONE LOCALE',
          source: 'Stazione Celico (820m) / Casole Bruzio',
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
          dot: 'bg-emerald-500',
          icon: MapPin,
          desc: 'Dati fisici misurati al suolo da stazioni meteorologiche certificate con sensori diretti in situ.'
        };
      case 'TIER_B_ERA5_REANALYSIS':
        return {
          code: 'LIVELLO B',
          label: 'REANALISI ERA5 (0.25°)',
          source: 'Copernicus ECMWF (1940-2026)',
          bg: 'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
          dot: 'bg-blue-500',
          icon: Globe,
          desc: 'Modello fisico assimilato globale ECMWF a risoluzione orizzontale ~28km. Serie continua e coerente.'
        };
      case 'TIER_C_REMOTE_SENSING':
        return {
          code: 'LIVELLO C',
          label: 'OSSERVAZIONE REMOTA',
          source: 'Satelliti EUMETSAT / Radar DPC / SST',
          bg: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
          dot: 'bg-amber-500',
          icon: Satellite,
          desc: 'Rilevamento radiometrico dallo spazio e scansioni riflettività radar atmosferiche.'
        };
      case 'TIER_D_NUMERICAL_FORECAST':
        return {
          code: 'LIVELLO D',
          label: 'MODELLO NUMERICO',
          source: 'Previsioni Numeriche ECMWF IFS/AIFS / GFS',
          bg: 'bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
          dot: 'bg-purple-500',
          icon: Cpu,
          desc: 'Previsioni deterministiche ed ensemble prodotte da modelli numerici operativi.'
        };
    }
  };

  const config = getTierConfig();
  const IconComponent = config.icon;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1.5',
    md: 'text-xs sm:text-sm px-2.5 py-1 gap-2',
    lg: 'text-sm px-3 py-1.5 gap-2.5'
  }[size];

  return (
    <div className="inline-flex flex-col">
      <span
        className={`inline-flex items-center font-medium rounded-md border shadow-xs transition-colors ${config.bg} ${sizeClasses}`}
        title={`${config.code} - ${config.source}`}
      >
        <span className={`w-2 h-2 rounded-full ${config.dot} animate-pulse shrink-0`} />
        <IconComponent className="w-3.5 h-3.5 shrink-0" />
        <span className="font-bold uppercase tracking-wider">{config.code}</span>
        <span className="opacity-40">|</span>
        <span className="font-semibold">{config.label}</span>
        {detail && (
          <>
            <span className="opacity-40">•</span>
            <span className="opacity-90 font-normal truncate max-w-[200px]">{detail}</span>
          </>
        )}
      </span>
      {showDescription && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 pl-1">
          {config.desc}
        </span>
      )}
    </div>
  );
};
