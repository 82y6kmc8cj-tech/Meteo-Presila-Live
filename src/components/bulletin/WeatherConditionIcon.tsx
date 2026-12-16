import React from 'react';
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
  Wind
} from 'lucide-react';

export type BulletinTimeSlot = 'morning' | 'afternoon' | 'eveningNight' | 'day' | 'night';

interface WeatherConditionIconProps {
  skyCondition?: string;
  cloudCoverPercent?: number;
  rainProbabilityPercent?: number;
  expectedPrecipMm?: number;
  timeSlot: BulletinTimeSlot;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showBadge?: boolean;
  className?: string;
}

export interface WeatherConditionInfo {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  textColor: string;
  borderColor: string;
  bgColor: string;
  isNightVariant: boolean;
}

/**
 * Risolve la condizione meteorologica specifica ed associa l'icona Lucide corrispondente,
 * rispettando rigorosamente la variante notturna (Moon, CloudMoon) per Sera & Notte
 * e la variante diurna (Sun, CloudSun) per Mattina e Pomeriggio.
 */
export function resolveWeatherConditionInfo(
  skyCondition: string = '',
  cloudCoverPercent?: number,
  rainProbabilityPercent?: number,
  expectedPrecipMm?: number,
  timeSlot: BulletinTimeSlot = 'morning'
): WeatherConditionInfo {
  const text = skyCondition.toLowerCase().trim();
  const isNight = timeSlot === 'eveningNight' || timeSlot === 'night';
  const rainProb = rainProbabilityPercent ?? 0;
  const precip = expectedPrecipMm ?? 0;
  const clouds = cloudCoverPercent ?? 0;

  // 1. Temporali & Fulmini
  if (
    text.includes('tempor') ||
    text.includes('fulmin') ||
    text.includes('elettric') ||
    text.includes('temporalesc')
  ) {
    return {
      icon: CloudLightning,
      label: 'Temporale',
      textColor: 'text-amber-400',
      borderColor: 'border-amber-500/40',
      bgColor: 'bg-amber-500/15',
      isNightVariant: isNight
    };
  }

  // 2. Neve o nevicate
  if (
    text.includes('nev') ||
    text.includes('nevischio') ||
    text.includes('bufera') ||
    text.includes('ghiaccio')
  ) {
    return {
      icon: Snowflake,
      label: 'Neve',
      textColor: 'text-sky-300',
      borderColor: 'border-sky-500/40',
      bgColor: 'bg-sky-500/15',
      isNightVariant: isNight
    };
  }

  // 3. Pioggia, rovesci o pioviggine
  if (
    text.includes('piogg') ||
    text.includes('rovesc') ||
    text.includes('acquerugiol') ||
    text.includes('piovigg') ||
    precip >= 1.0 ||
    (rainProb >= 65 && precip > 0.2)
  ) {
    if (precip > 5 || rainProb >= 80) {
      return {
        icon: CloudRain,
        label: 'Pioggia',
        textColor: 'text-cyan-400',
        borderColor: 'border-cyan-500/40',
        bgColor: 'bg-cyan-500/15',
        isNightVariant: isNight
      };
    }
    return {
      icon: CloudDrizzle,
      label: 'Pioviggine',
      textColor: 'text-cyan-300',
      borderColor: 'border-cyan-500/30',
      bgColor: 'bg-cyan-500/10',
      isNightVariant: isNight
    };
  }

  // 4. Nebbia e foschia densa
  if (
    text.includes('nebb') ||
    text.includes('fosch') ||
    text.includes('caligine')
  ) {
    return {
      icon: CloudFog,
      label: 'Nebbia / Foschia',
      textColor: isNight ? 'text-slate-300' : 'text-slate-200',
      borderColor: 'border-slate-500/40',
      bgColor: 'bg-slate-500/15',
      isNightVariant: isNight
    };
  }

  // 5. Vento forte / Burrasca (se specificato come condizione primaria)
  if (text.includes('burrasca') || text.includes('ventoso') || text.includes('raffiche')) {
    return {
      icon: Wind,
      label: 'Ventoso',
      textColor: 'text-teal-400',
      borderColor: 'border-teal-500/40',
      bgColor: 'bg-teal-500/15',
      isNightVariant: isNight
    };
  }

  // 6. Nuvoloso / Coperto (> 75% nubi o parole chiave esplicite)
  if (
    text.includes('copert') ||
    text.includes('molto nuvolos') ||
    text.includes('nuvolos') ||
    clouds >= 75
  ) {
    return {
      icon: Cloud,
      label: 'Nuvoloso',
      textColor: 'text-neutral-300',
      borderColor: 'border-neutral-600/40',
      bgColor: 'bg-neutral-800/60',
      isNightVariant: isNight
    };
  }

  // 7. Parzialmente nuvoloso / Variabile / Nubi sparse (25% - 75% nubi)
  if (
    text.includes('poco nuvolos') ||
    text.includes('parzialment') ||
    text.includes('variabil') ||
    text.includes('velat') ||
    text.includes('sparse') ||
    text.includes('addensament') ||
    clouds >= 25
  ) {
    if (isNight) {
      return {
        icon: CloudMoon,
        label: 'Poco nuvoloso notturno',
        textColor: 'text-indigo-300',
        borderColor: 'border-indigo-500/40',
        bgColor: 'bg-indigo-950/40',
        isNightVariant: true
      };
    }
    return {
      icon: CloudSun,
      label: 'Poco nuvoloso',
      textColor: 'text-amber-300',
      borderColor: 'border-amber-500/40',
      bgColor: 'bg-amber-500/15',
      isNightVariant: false
    };
  }

  // 8. Sereno / Terso / Soleggiato (< 25% nubi)
  if (isNight) {
    return {
      icon: Moon,
      label: 'Sereno notturno',
      textColor: 'text-indigo-200',
      borderColor: 'border-indigo-500/40',
      bgColor: 'bg-indigo-950/40',
      isNightVariant: true
    };
  }

  return {
    icon: Sun,
    label: 'Soleggiato',
    textColor: 'text-amber-400',
    borderColor: 'border-amber-500/40',
    bgColor: 'bg-amber-500/15',
    isNightVariant: false
  };
}

export const WeatherConditionIcon: React.FC<WeatherConditionIconProps> = ({
  skyCondition = '',
  cloudCoverPercent,
  rainProbabilityPercent,
  expectedPrecipMm,
  timeSlot,
  size = 'md',
  showBadge = false,
  className = ''
}) => {
  const info = resolveWeatherConditionInfo(
    skyCondition,
    cloudCoverPercent,
    rainProbabilityPercent,
    expectedPrecipMm,
    timeSlot
  );

  const IconComponent = info.icon;

  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-7 h-7',
    xl: 'w-9 h-9'
  }[size];

  if (showBadge) {
    return (
      <span
        className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border text-xs font-semibold ${info.bgColor} ${info.borderColor} ${info.textColor} ${className}`}
        title={`${info.label} (${timeSlot === 'eveningNight' || timeSlot === 'night' ? 'Fascia Notturna' : 'Fascia Diurna'})`}
      >
        <IconComponent className={`${sizeClasses} shrink-0`} />
        <span className="truncate">{info.label}</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center p-1.5 sm:p-2 rounded-xl border shadow-sm ${info.bgColor} ${info.borderColor} ${info.textColor} ${className}`}
      title={`${info.label} · ${timeSlot === 'eveningNight' ? 'Sera & Notte' : timeSlot === 'afternoon' ? 'Pomeriggio' : 'Mattina'}`}
      aria-label={info.label}
    >
      <IconComponent className={`${sizeClasses} shrink-0`} />
    </div>
  );
};
