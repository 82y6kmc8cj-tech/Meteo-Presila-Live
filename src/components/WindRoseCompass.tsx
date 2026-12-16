import React, { useMemo } from 'react';
import { Wind, Compass, ThermometerSnowflake, Activity, Navigation, ArrowUp } from 'lucide-react';
import { PwsObservationData, PwsHistoryPoint } from '../types';

interface WindRoseCompassProps {
  currentData: PwsObservationData;
  historyData?: PwsHistoryPoint[];
  className?: string;
  showDetails?: boolean;
}

export function getWindCompassInfo(degrees: number): { compass: string; name: string } {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized >= 348.75 || normalized < 11.25) return { compass: 'N', name: 'Tramontana' };
  if (normalized >= 11.25 && normalized < 33.75) return { compass: 'NNE', name: 'Tramontana-Grecale' };
  if (normalized >= 33.75 && normalized < 56.25) return { compass: 'NE', name: 'Grecale' };
  if (normalized >= 56.25 && normalized < 78.75) return { compass: 'ENE', name: 'Grecale-Levante' };
  if (normalized >= 78.75 && normalized < 101.25) return { compass: 'E', name: 'Levante' };
  if (normalized >= 101.25 && normalized < 123.75) return { compass: 'ESE', name: 'Levante-Scirocco' };
  if (normalized >= 123.75 && normalized < 146.25) return { compass: 'SE', name: 'Scirocco' };
  if (normalized >= 146.25 && normalized < 168.75) return { compass: 'SSE', name: 'Scirocco-Ostro' };
  if (normalized >= 168.75 && normalized < 191.25) return { compass: 'S', name: 'Ostro (Mezzogiorno)' };
  if (normalized >= 191.25 && normalized < 213.75) return { compass: 'SSW', name: 'Ostro-Libeccio' };
  if (normalized >= 213.75 && normalized < 236.25) return { compass: 'SW', name: 'Libeccio' };
  if (normalized >= 236.25 && normalized < 258.75) return { compass: 'WSW', name: 'Libeccio-Ponente' };
  if (normalized >= 258.75 && normalized < 281.25) return { compass: 'W', name: 'Ponente' };
  if (normalized >= 281.25 && normalized < 303.75) return { compass: 'WNW', name: 'Ponente-Maestrale' };
  if (normalized >= 303.75 && normalized < 326.25) return { compass: 'NW', name: 'Maestrale' };
  if (normalized >= 326.25 && normalized < 348.75) return { compass: 'NNW', name: 'Maestrale-Tramontana' };
  return { compass: 'N', name: 'Tramontana' };
}

// Calculate vector average wind direction
export function calculateVectorAverageWindDirection(
  points: { winddir?: number; windSpeed?: number }[],
  fallbackDeg: number
): { deg: number; compass: string; name: string } {
  const validPoints = points.filter(p => typeof p.winddir === 'number' && !isNaN(p.winddir));
  if (validPoints.length === 0) {
    const fallback = getWindCompassInfo(fallbackDeg);
    return { deg: Math.round(fallbackDeg), ...fallback };
  }

  let sumSin = 0;
  let sumCos = 0;
  let totalWeight = 0;

  for (const p of validPoints) {
    const deg = p.winddir!;
    const weight = Math.max(0.2, p.windSpeed ?? 1.0);
    const rad = (deg * Math.PI) / 180;
    sumSin += weight * Math.sin(rad);
    sumCos += weight * Math.cos(rad);
    totalWeight += weight;
  }

  if (totalWeight === 0 || (Math.abs(sumSin) < 0.0001 && Math.abs(sumCos) < 0.0001)) {
    const fallback = getWindCompassInfo(fallbackDeg);
    return { deg: Math.round(fallbackDeg), ...fallback };
  }

  let avgRad = Math.atan2(sumSin, sumCos);
  let avgDeg = (avgRad * 180) / Math.PI;
  if (avgDeg < 0) avgDeg += 360;
  avgDeg = Math.round(avgDeg);

  const info = getWindCompassInfo(avgDeg);
  return { deg: avgDeg, ...info };
}

export const WindRoseCompass: React.FC<WindRoseCompassProps> = ({
  currentData,
  historyData = [],
  className = '',
  showDetails = true
}) => {
  // Current values
  const currentDir = currentData.winddir ?? 0;
  const currentSpeed = currentData.windSpeed ?? 0;
  const currentGust = currentData.windGust ?? 0;
  const currentTemp = currentData.temp ?? 20;
  const currentInfo = useMemo(() => getWindCompassInfo(currentDir), [currentDir]);

  // Compute average wind speed over history (or current if empty)
  const avgWindSpeed = useMemo(() => {
    if (!historyData || historyData.length === 0) return currentSpeed;
    const speeds = historyData.map(h => h.windSpeed).filter(s => typeof s === 'number' && !isNaN(s));
    if (speeds.length === 0) return currentSpeed;
    const sum = speeds.reduce((a, b) => a + b, 0);
    return sum / speeds.length;
  }, [historyData, currentSpeed]);

  // Compute average wind direction over history
  const avgWindDirInfo = useMemo(() => {
    return calculateVectorAverageWindDirection(historyData, currentDir);
  }, [historyData, currentDir]);

  // Compute Wind Chill
  const effectiveWindChill = useMemo(() => {
    if (currentData.windChill != null) {
      return currentData.windChill;
    }
    // Standard Wind Chill formula
    if (currentTemp <= 10.0 && currentSpeed > 4.8) {
      const vPow = Math.pow(currentSpeed, 0.16);
      return 13.12 + 0.6215 * currentTemp - 11.37 * vPow + 0.3965 * currentTemp * vPow;
    }
    return currentTemp;
  }, [currentData.windChill, currentTemp, currentSpeed]);

  // Delta Wind Chill vs Temp
  const windChillDelta = currentTemp - effectiveWindChill;

  // Cardinal points metadata
  const cardinals = [
    { label: 'N', sub: 'Tramontana', angle: 0, x: 150, y: 32, bold: true, color: 'text-rose-400' },
    { label: 'NE', sub: 'Grecale', angle: 45, x: 233, y: 67, bold: false, color: 'text-amber-400' },
    { label: 'E', sub: 'Levante', angle: 90, x: 268, y: 150, bold: true, color: 'text-neutral-200' },
    { label: 'SE', sub: 'Scirocco', angle: 135, x: 233, y: 233, bold: false, color: 'text-rose-400' },
    { label: 'S', sub: 'Ostro', angle: 180, x: 150, y: 268, bold: true, color: 'text-neutral-200' },
    { label: 'SW', sub: 'Libeccio', angle: 225, x: 67, y: 233, bold: false, color: 'text-cyan-400' },
    { label: 'W', sub: 'Ponente', angle: 270, x: 32, y: 150, bold: true, color: 'text-neutral-200' },
    { label: 'NW', sub: 'Maestrale', angle: 315, x: 67, y: 67, bold: false, color: 'text-blue-400' },
  ];

  return (
    <div
      id="wind-rose-compass-container"
      className={`p-5 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-xl relative overflow-hidden flex flex-col justify-between ${className}`}
    >
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400">
            <Compass className="w-5 h-5 animate-[spin_12s_linear_infinite]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <span>Rosa dei Venti & Anemometro Live</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-bold border border-teal-500/30">
                Stazione Casole Bruzio (671m)
              </span>
            </h3>
            <p className="text-xs text-neutral-400">
              Direzione istantanea, vettore medio, velocità media e raffreddamento da vento (Wind Chill)
            </p>
          </div>
        </div>

        {/* Live Legend */}
        <div className="flex items-center gap-3 text-xs shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-sm shadow-amber-400/50"></span>
            <span className="text-neutral-300 font-medium">Attuale ({currentDir}°)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400/50"></span>
            <span className="text-neutral-300 font-medium">Media ({avgWindDirInfo.deg}°)</span>
          </div>
        </div>
      </div>

      {/* Main Grid: SVG Compass + KPI Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center my-3">
        
        {/* Left: Interactive SVG Wind Rose */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative select-none">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
            
            {/* SVG Compass Dial */}
            <svg
              viewBox="0 0 300 300"
              className="w-full h-full drop-shadow-md"
            >
              <defs>
                {/* Dial gradients */}
                <radialGradient id="compassBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#171717" />
                  <stop offset="70%" stopColor="#0f0f0f" />
                  <stop offset="100%" stopColor="#0a0a0a" />
                </radialGradient>
                <linearGradient id="currentNeedleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                <linearGradient id="avgNeedleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
              </defs>

              {/* Dial Background circle */}
              <circle cx="150" cy="150" r="138" fill="url(#compassBg)" stroke="#262626" strokeWidth="2" />
              <circle cx="150" cy="150" r="110" fill="none" stroke="#262626" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx="150" cy="150" r="80" fill="none" stroke="#262626" strokeWidth="1" opacity="0.6" />

              {/* Degree tick marks every 30 degrees */}
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = i * 15;
                const isMain = angle % 45 === 0;
                const r1 = 138;
                const r2 = isMain ? 122 : 129;
                const rad = (angle * Math.PI) / 180;
                const x1 = 150 + r1 * Math.sin(rad);
                const y1 = 150 - r1 * Math.cos(rad);
                const x2 = 150 + r2 * Math.sin(rad);
                const y2 = 150 - r2 * Math.cos(rad);
                return (
                  <line
                    key={angle}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isMain ? '#525252' : '#333333'}
                    strokeWidth={isMain ? 2 : 1}
                  />
                );
              })}

              {/* 8 Wind Rose Traditional Petals */}
              <g opacity="0.12">
                <polygon points="150,150 145,85 150,45" fill="#f59e0b" />
                <polygon points="150,150 155,85 150,45" fill="#d97706" />
                <polygon points="150,150 145,215 150,255" fill="#ffffff" />
                <polygon points="150,150 155,215 150,255" fill="#a3a3a3" />
                <polygon points="150,150 85,145 45,150" fill="#ffffff" />
                <polygon points="150,150 85,155 45,150" fill="#a3a3a3" />
                <polygon points="150,150 215,145 255,150" fill="#ffffff" />
                <polygon points="150,150 215,155 255,150" fill="#a3a3a3" />
              </g>

              {/* Cardinal Labels */}
              {cardinals.map((c) => (
                <text
                  key={c.label}
                  x={c.x}
                  y={c.y + 4}
                  textAnchor="middle"
                  fill={c.angle === 0 ? '#f43f5e' : '#e5e5e5'}
                  fontSize={c.bold ? '13' : '10'}
                  fontWeight={c.bold ? 'bold' : 'normal'}
                  fontFamily="monospace"
                >
                  {c.label}
                </text>
              ))}

              {/* 1. Direzione Media Needle (Cyan / Light Blue Arrow) */}
              <g
                transform={`rotate(${avgWindDirInfo.deg} 150 150)`}
                className="transition-transform duration-700 ease-out"
                opacity="0.85"
              >
                {/* Tail */}
                <line x1="150" y1="150" x2="150" y2="185" stroke="#0284c7" strokeWidth="2.5" strokeDasharray="3 2" />
                {/* Pointer Arrow */}
                <polygon
                  points="150,55 143,145 157,145"
                  fill="url(#avgNeedleGrad)"
                  stroke="#38bdf8"
                  strokeWidth="1"
                />
                <circle cx="150" cy="55" r="3.5" fill="#38bdf8" />
              </g>

              {/* 2. Direzione Attuale Needle (Amber / Gold Main Needle) */}
              <g
                transform={`rotate(${currentDir} 150 150)`}
                className="transition-transform duration-500 ease-out"
              >
                {/* Tail pointer */}
                <polygon points="150,150 146,180 154,180" fill="#78350f" opacity="0.7" />
                {/* Main sharp Arrow */}
                <polygon
                  points="150,42 142,150 158,150"
                  fill="url(#currentNeedleGrad)"
                  stroke="#fbbf24"
                  strokeWidth="1.5"
                />
                {/* Arrow head bright accent */}
                <polygon points="150,38 145,55 155,55" fill="#fef08a" />
              </g>

              {/* Center Hub */}
              <circle cx="150" cy="150" r="22" fill="#171717" stroke="#404040" strokeWidth="2" />
              <circle cx="150" cy="150" r="14" fill="#0a0a0a" stroke="#fbbf24" strokeWidth="1.5" />
              <circle cx="150" cy="150" r="4" fill="#fbbf24" />
            </svg>

            {/* Quick overlay badges on compass */}
            <div className="absolute bottom-2 text-center pointer-events-none">
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-neutral-950/90 text-amber-400 border border-neutral-800 font-bold shadow-sm">
                {currentDir}° • {currentInfo.compass}
              </span>
            </div>
          </div>
        </div>

        {/* Right: 4 Dedicated Key Indicators (Direzione Attuale, Direzione Media, Vento Medio, Wind Chill) */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          
          {/* Card 1: Direzione Attuale */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-neutral-950/90 to-amber-950/20 border border-neutral-800 hover:border-amber-500/40 transition-all space-y-1.5">
            <div className="flex items-center justify-between text-neutral-400 text-xs">
              <span className="font-bold text-amber-400 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5" style={{ transform: `rotate(${currentDir}deg)` }} />
                Direzione Attuale
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold">
                Istantanea
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-neutral-100 font-mono tracking-tight">
                {currentDir}°
              </span>
              <span className="text-sm font-bold text-amber-400">
                {currentInfo.compass}
              </span>
            </div>
            <div className="text-xs text-neutral-300 font-medium">
              Vento da: <strong className="text-white">{currentInfo.name}</strong>
            </div>
            <div className="text-[11px] text-neutral-500 flex justify-between pt-1 border-t border-neutral-800/60">
              <span>Raffica attuale:</span>
              <span className="text-rose-400 font-semibold font-mono">{currentGust.toFixed(1)} km/h</span>
            </div>
          </div>

          {/* Card 2: Direzione Media */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-neutral-950/90 to-cyan-950/20 border border-neutral-800 hover:border-cyan-500/40 transition-all space-y-1.5">
            <div className="flex items-center justify-between text-neutral-400 text-xs">
              <span className="font-bold text-cyan-400 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" style={{ transform: `rotate(${avgWindDirInfo.deg}deg)` }} />
                Direzione Media
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-bold">
                Vettoriale
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-neutral-100 font-mono tracking-tight">
                {avgWindDirInfo.deg}°
              </span>
              <span className="text-sm font-bold text-cyan-400">
                {avgWindDirInfo.compass}
              </span>
            </div>
            <div className="text-xs text-neutral-300 font-medium truncate">
              Settore prevalente: <strong className="text-white">{avgWindDirInfo.name}</strong>
            </div>
            <div className="text-[11px] text-neutral-500 flex justify-between pt-1 border-t border-neutral-800/60">
              <span>Campioni telemetria:</span>
              <span className="text-cyan-300 font-semibold font-mono">{historyData.length || 1} rilevazioni</span>
            </div>
          </div>

          {/* Card 3: Vento Medio */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-neutral-950/90 to-blue-950/20 border border-neutral-800 hover:border-blue-500/40 transition-all space-y-1.5">
            <div className="flex items-center justify-between text-neutral-400 text-xs">
              <span className="font-bold text-blue-400 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5" />
                Vento Medio
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-bold">
                km / h
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-neutral-100 font-mono tracking-tight">
                {avgWindSpeed.toFixed(1)}
              </span>
              <span className="text-sm font-bold text-blue-400">
                km/h
              </span>
            </div>
            <div className="text-xs text-neutral-300 font-medium">
              Velocità istantanea: <strong className="text-white font-mono">{currentSpeed.toFixed(1)} km/h</strong>
            </div>
            <div className="text-[11px] text-neutral-500 flex justify-between pt-1 border-t border-neutral-800/60">
              <span>Intensità Beaufort:</span>
              <span className="text-blue-300 font-medium">
                {avgWindSpeed < 1 ? 'Calma (F0)' : avgWindSpeed < 6 ? 'Bava di vento (F1)' : avgWindSpeed < 12 ? 'Brezza leggera (F2)' : avgWindSpeed < 20 ? 'Brezza tesa (F3)' : avgWindSpeed < 29 ? 'Vento moderato (F4)' : 'Vento teso (F5+)'}
              </span>
            </div>
          </div>

          {/* Card 4: Wind Chill (Raffreddamento da Vento) */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-neutral-950/90 to-indigo-950/20 border border-neutral-800 hover:border-indigo-500/40 transition-all space-y-1.5">
            <div className="flex items-center justify-between text-neutral-400 text-xs">
              <span className="font-bold text-indigo-400 flex items-center gap-1.5">
                <ThermometerSnowflake className="w-3.5 h-3.5" />
                Wind Chill
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold">
                Percepita
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-neutral-100 font-mono tracking-tight">
                {effectiveWindChill.toFixed(1)}
              </span>
              <span className="text-sm font-bold text-indigo-400">
                °C
              </span>
            </div>
            <div className="text-xs text-neutral-300 font-medium">
              Temperatura reale dell&apos;aria: <strong className="text-white font-mono">{currentTemp.toFixed(1)} °C</strong>
            </div>
            <div className="text-[11px] text-neutral-500 flex justify-between pt-1 border-t border-neutral-800/60">
              <span>Effetto termico vento:</span>
              <span className={windChillDelta > 0.5 ? 'text-indigo-300 font-semibold' : 'text-neutral-400'}>
                {windChillDelta > 0.5 ? `-${windChillDelta.toFixed(1)} °C percepiti` : 'Neutro (vento debole)'}
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* Footer / Context info */}
      {showDetails && (
        <div className="pt-3 border-t border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>
              Orografia Casole Bruzio: esposizione Nord-Est verso il massiccio silano e Ovest verso la Valle del Crati.
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-neutral-500">
            <span>Risoluzione: 1° angolare</span>
            <span>•</span>
            <span className="text-teal-400 font-mono">Sensore anemometrico a coppe & banderuola</span>
          </div>
        </div>
      )}
    </div>
  );
};
