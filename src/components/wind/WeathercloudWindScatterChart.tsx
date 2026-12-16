import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import {
  Compass,
  Clock,
  Sun,
  Moon,
  Wind,
  Layers
} from 'lucide-react';
import { Wind24hHistoryPoint } from '../../services/windAnalysisService';

interface WeathercloudWindScatterChartProps {
  history: Wind24hHistoryPoint[];
  selectedStation?: 'celico' | 'casole' | 'both';
  onSelectStation?: (station: 'celico' | 'casole' | 'both') => void;
  onSelectTimePoint?: (point: Wind24hHistoryPoint | null) => void;
}

const CARDINAL_LEVELS = [
  { deg: 360, label: 'N', name: 'Tramontana', isMajor: true },
  { deg: 315, label: 'NW', name: 'Maestrale', isMajor: false },
  { deg: 270, label: 'W', name: 'Ponente', isMajor: true },
  { deg: 225, label: 'SW', name: 'Libeccio', isMajor: false },
  { deg: 180, label: 'S', name: 'Ostro', isMajor: true },
  { deg: 135, label: 'SE', name: 'Scirocco', isMajor: false },
  { deg: 90, label: 'E', name: 'Levante', isMajor: true },
  { deg: 45, label: 'NE', name: 'Grecale', isMajor: false },
  { deg: 0, label: 'N', name: 'Tramontana', isMajor: true },
];

export const WeathercloudWindScatterChart: React.FC<WeathercloudWindScatterChartProps> = ({
  history,
  selectedStation: controlledStation = 'celico',
  onSelectStation,
  onSelectTimePoint,
}) => {
  // Stazione attiva interna con sincronizzazione verso l'esterno
  const [internalStation, setInternalStation] = useState<'celico' | 'casole' | 'both'>(controlledStation);

  useEffect(() => {
    if (controlledStation) {
      setInternalStation(controlledStation);
    }
  }, [controlledStation]);

  const handleStationChange = (st: 'celico' | 'casole' | 'both') => {
    setInternalStation(st);
    if (onSelectStation) {
      onSelectStation(st);
    }
  };

  const activeStation = internalStation;

  // Riferimento al Canvas ad altissima definizione Retina (con pieno supporto iPhone iOS)
  const dirCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Indice orario selezionato / touch
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Statistiche rapide sulla direzione attiva
  const directionSummary = useMemo(() => {
    if (!history || history.length === 0) {
      return {
        currentDir: 270,
        currentCompass: 'W',
        breezeType: 'Valle (W/SW)',
        isDayBreeze: true
      };
    }

    const lastPoint = history[history.length - 1];
    const isCasole = activeStation === 'casole';
    const currentDir = isCasole ? lastPoint.casoleDir : lastPoint.celicoDir;
    const currentCompass = isCasole ? lastPoint.casoleCompass : lastPoint.celicoCompass;
    const isValley = currentDir >= 200 && currentDir <= 300;

    return {
      currentDir,
      currentCompass,
      breezeType: isValley ? 'Brezza di Valle (W/SW)' : 'Brezza di Monte (NE/E)',
      isDayBreeze: isValley
    };
  }, [history, activeStation]);

  // Palette grafica ad alto contrasto (WCAG & Retina iPhone)
  const themeColors = useMemo(() => {
    return {
      bg: '#ffffff',
      border: '#cbd5e1',
      gridMajor: '#cbd5e1',
      gridMinor: '#f1f5f9',
      axisLabel: '#475569',
      cardinalLabel: '#0369a1',
      cardinalNorth: '#dc2626',
      solarDayBand: 'rgba(254, 243, 199, 0.45)', // Brezza di valle diurna
      nightBand: 'rgba(241, 245, 249, 0.55)',    // Brezza di monte notturna
      guideLine: '#0284c7',
      boxBorder: '#94a3b8'
    };
  }, []);

  // =========================================================================
  // DISEGNO GRAFICO: DIREZIONE DEL VENTO IN GRADI (0° - 360°) - SCATTER PLOT
  // OTTIMIZZATO PER IPHONE, SAFARI IOS E RETINA DISPLAY
  // =========================================================================
  const drawDirectionChart = useCallback(() => {
    const canvas = dirCanvasRef.current;
    if (!canvas || !history || history.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Gestione Retina Display iPhone (DPR 2 o 3)
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Margini cartesiani responsive ottimizzati per iPhone (< 500px)
    const isMobile = width < 500;
    const padLeft = isMobile ? 38 : 46;  // spazio per etichette gradi 0° - 360°
    const padRight = isMobile ? 44 : 52; // spazio per punti cardinali (N, NE, E...)
    const padTop = isMobile ? 20 : 24;
    const padBottom = isMobile ? 26 : 30; // spazio asse X orario
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (plotW <= 10 || plotH <= 10) {
      ctx.restore();
      return;
    }

    // 1. Sfondo del plot cartesiano chiaro e pulito
    ctx.fillStyle = themeColors.bg;
    ctx.fillRect(padLeft, padTop, plotW, plotH);

    // 2. Fasce diurne solari (☀️ Brezza di Valle) e notturne (🌙 Brezza di Monte)
    const stepW = plotW / Math.max(1, history.length - 1);
    history.forEach((pt, idx) => {
      const d = new Date(pt.timestamp);
      const h = d.getHours();
      const isDay = h >= 8 && h < 19;
      const x = padLeft + (idx / Math.max(1, history.length - 1)) * plotW;

      ctx.fillStyle = isDay ? themeColors.solarDayBand : themeColors.nightBand;
      ctx.fillRect(x - stepW / 2, padTop, stepW, plotH);
    });

    // 3. Linee orizzontali dei livelli cardinali (0° - 360°)
    ctx.lineWidth = 1;
    ctx.textBaseline = 'middle';

    CARDINAL_LEVELS.forEach((level) => {
      const y = padTop + (1 - level.deg / 360) * plotH;

      ctx.beginPath();
      ctx.strokeStyle = level.isMajor ? themeColors.gridMajor : themeColors.gridMinor;
      if (!level.isMajor) {
        ctx.setLineDash([3, 3]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Asse Y Sinistro: Gradi (0°, 45°, 90°... 360°)
      ctx.textAlign = 'right';
      ctx.font = isMobile ? '600 9px -apple-system, sans-serif' : '600 10px -apple-system, sans-serif';
      ctx.fillStyle = themeColors.axisLabel;
      ctx.fillText(`${level.deg}°`, padLeft - (isMobile ? 4 : 6), y);

      // Asse Y Destro: Punti Cardinali (N, NE, E, SE, S, SW, W, NW, N)
      ctx.textAlign = 'left';
      ctx.font = isMobile
        ? (level.isMajor ? '800 11px -apple-system, sans-serif' : '700 9.5px -apple-system, sans-serif')
        : (level.isMajor ? '800 12px -apple-system, sans-serif' : '700 10.5px -apple-system, sans-serif');
      ctx.fillStyle = level.label === 'N' ? themeColors.cardinalNorth : themeColors.cardinalLabel;
      ctx.fillText(level.label, padLeft + plotW + (isMobile ? 6 : 8), y);
    });

    // 4. Asse X con scansione oraria ultime 24 ore (evita sovrapposizioni su iPhone)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = isMobile ? '600 9.5px monospace' : '600 10.5px monospace';
    ctx.fillStyle = themeColors.axisLabel;

    // Su iPhone campionamento ogni 4 ore (00:00, 04:00, 08:00, 12:00, 16:00, 20:00) per garantire leggibilità assoluta
    const labelStep = isMobile ? 4 : 3;
    history.forEach((pt, idx) => {
      const isBoundary = idx === 0 || idx === history.length - 1;
      const isRegular = idx % labelStep === 0;

      if (isRegular || isBoundary) {
        const x = padLeft + (idx / Math.max(1, history.length - 1)) * plotW;

        // Piccola tacca verticale
        ctx.beginPath();
        ctx.strokeStyle = themeColors.gridMajor;
        ctx.moveTo(x, padTop + plotH);
        ctx.lineTo(x, padTop + plotH + (isMobile ? 3 : 4));
        ctx.stroke();

        // Linea guida verticale sottile
        ctx.beginPath();
        ctx.strokeStyle = themeColors.gridMinor;
        ctx.setLineDash([2, 4]);
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label oraria (es. "14:00")
        ctx.fillText(pt.time, x, padTop + plotH + (isMobile ? 4 : 6));
      }
    });

    // 5. Scatter Plot: Punti individuali orari per la direzione del vento
    const showCelico = activeStation === 'celico' || activeStation === 'both';
    const showCasole = activeStation === 'casole' || activeStation === 'both';

    const drawScatterPoints = (
      getDeg: (pt: Wind24hHistoryPoint) => number,
      fillColor: string,
      glowColor: string
    ) => {
      history.forEach((pt, idx) => {
        const deg = getDeg(pt);
        const normDeg = Math.max(0, Math.min(360, deg));
        const x = padLeft + (idx / Math.max(1, history.length - 1)) * plotW;
        const y = padTop + (1 - normDeg / 360) * plotH;

        const isHovered = hoveredIndex === idx;
        const radius = isHovered ? (isMobile ? 5.5 : 6.5) : (isMobile ? 4.2 : 4.6);

        // Alone luminoso / glow
        ctx.beginPath();
        ctx.arc(x, y, radius + 2.5, 0, Math.PI * 2);
        ctx.fillStyle = glowColor;
        ctx.fill();

        // Punto circolare pieno blu/colore stazione
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();

        // Bordo bianco netto per risalto su iPhone Retina
        ctx.lineWidth = isMobile ? 1.5 : 1.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        if (isHovered) {
          ctx.beginPath();
          ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = fillColor;
          ctx.stroke();
        }
      });
    };

    // Stazione Celico (#2610): Blu brillante (#0284c7)
    if (showCelico) {
      drawScatterPoints(
        (pt) => pt.celicoDir,
        '#0284c7',
        'rgba(2, 132, 199, 0.35)'
      );
    }

    // Stazione Casole (#3124): Blu intenso se solo, o smeraldo (#10b981) se confronto
    if (showCasole) {
      const color = activeStation === 'casole' ? '#2563eb' : '#10b981';
      const glow = activeStation === 'casole' ? 'rgba(37, 99, 235, 0.35)' : 'rgba(16, 185, 129, 0.35)';
      drawScatterPoints((pt) => pt.casoleDir, color, glow);
    }

    // 6. Bordo del rettangolo cartesiano
    ctx.lineWidth = 1;
    ctx.strokeStyle = themeColors.boxBorder;
    ctx.strokeRect(padLeft, padTop, plotW, plotH);

    // 7. Linea guida verticale di selezione oraria
    if (hoveredIndex !== null && history[hoveredIndex]) {
      const hx = padLeft + (hoveredIndex / Math.max(1, history.length - 1)) * plotW;
      ctx.beginPath();
      ctx.strokeStyle = themeColors.guideLine;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [history, activeStation, themeColors, hoveredIndex]);

  useEffect(() => {
    drawDirectionChart();
    const handleResize = () => drawDirectionChart();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [drawDirectionChart]);

  // Gestione interazione puntatore / tocco ottimizzata per iPhone (scorrimento verticale naturale garantito)
  const handleInteraction = (clientX: number) => {
    const canvas = dirCanvasRef.current;
    if (!canvas || !history || history.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const isMobile = rect.width < 500;
    const padLeft = isMobile ? 38 : 46;
    const padRight = isMobile ? 44 : 52;
    const plotW = rect.width - padLeft - padRight;

    if (x < padLeft || x > padLeft + plotW) {
      setHoveredIndex(null);
      if (onSelectTimePoint) onSelectTimePoint(null);
      return;
    }

    const ratio = (x - padLeft) / plotW;
    const idx = Math.round(ratio * (history.length - 1));
    const clampedIdx = Math.max(0, Math.min(history.length - 1, idx));
    setHoveredIndex(clampedIdx);
    if (onSelectTimePoint && history[clampedIdx]) {
      onSelectTimePoint(history[clampedIdx]);
    }
  };

  const hoveredPoint = hoveredIndex !== null && history[hoveredIndex] ? history[hoveredIndex] : null;

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 text-slate-800 shadow-xl space-y-4">
      {/* HEADER PULITO: TITOLO & DUAL-STATION TOGGLE (Senza dicitura Stile Weathercloud) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-xl bg-blue-500/10 text-blue-600">
              <Compass className="w-5 h-5" />
            </span>
            <h2 className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight">
              Direzione del Vento (0° &ndash; 360°)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Grafico a dispersione oraria 24h: rotazione delle brezze orografiche tra giorno (Valle W/SW) e notte (Monte NE/E).
          </p>
        </div>

        {/* DUAL-STATION TOGGLE (CELICO 820m vs CASOLE 671m) */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs self-start sm:self-auto shadow-xs">
          <button
            onClick={() => handleStationChange('celico')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeStation === 'celico'
                ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-500'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Stazione Celico Presila (820 m s.l.m.)"
          >
            <span className="w-2 h-2 rounded-full bg-cyan-300" />
            <span>Celico</span>
          </button>

          <button
            onClick={() => handleStationChange('casole')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeStation === 'casole'
                ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-500'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Stazione Casole Bruzio (671 m s.l.m.)"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Casole</span>
          </button>

          <button
            onClick={() => handleStationChange('both')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              activeStation === 'both'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
            title="Confronto simultaneo Celico e Casole"
          >
            <span>Confronto</span>
          </button>
        </div>
      </div>

      {/* REGIME BREZZA ATTUALE */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">Orientamento Attuale:</span>
          <strong className="text-slate-900 font-bold">
            {directionSummary.currentCompass} ({directionSummary.currentDir}°)
          </strong>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
            {directionSummary.isDayBreeze ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>Brezza di Valle Anabatica (W/SW)</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                <span>Brezza di Monte Catabatica (NE/E)</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* GRAFICO A DISPERSIONE SCATTER PLOT (0° - 360°) OTTIMIZZATO PER IPHONE */}
      <div className="relative w-full rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <canvas
          ref={dirCanvasRef}
          style={{ touchAction: 'pan-y' }}
          onPointerMove={(e) => handleInteraction(e.clientX)}
          onPointerLeave={() => {
            setHoveredIndex(null);
            if (onSelectTimePoint) onSelectTimePoint(null);
          }}
          onTouchMove={(e) => {
            if (e.touches && e.touches[0]) {
              handleInteraction(e.touches[0].clientX);
            }
          }}
          onTouchEnd={() => {
            setHoveredIndex(null);
            if (onSelectTimePoint) onSelectTimePoint(null);
          }}
          className="w-full h-80 sm:h-88 md:h-96 block cursor-crosshair select-none"
        />

        {/* Legenda stazioni in sovrimpressione pulita */}
        <div className="absolute top-2.5 right-3 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-2.5 py-1 text-[10px] font-semibold flex items-center gap-2.5 shadow-xs pointer-events-none">
          {activeStation !== 'casole' && (
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" />
              <span className="text-slate-700 font-mono">Celico (820m)</span>
            </div>
          )}
          {activeStation !== 'celico' && (
            <div className="flex items-center gap-1">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  activeStation === 'casole' ? 'bg-[#2563eb]' : 'bg-[#10b981]'
                }`}
              />
              <span className="text-slate-700 font-mono">Casole (671m)</span>
            </div>
          )}
        </div>
      </div>

      {/* POPUP / TOOLTIP INTERATTIVO DI ISPEZIONE ORARIA */}
      {hoveredPoint && (
        <div className="p-3 rounded-xl bg-slate-900 text-white border border-slate-700 shadow-xl space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-800 text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Ore <strong>{hoveredPoint.time}</strong></span>
              <span>&bull;</span>
              <span>
                {parseInt(hoveredPoint.time) >= 8 && parseInt(hoveredPoint.time) < 19 ? (
                  <span className="text-amber-400 font-bold">☀️ Diurno</span>
                ) : (
                  <span className="text-indigo-400 font-bold">🌙 Notturno</span>
                )}
              </span>
            </div>

            <div className="text-[10px] font-mono">
              {hoveredPoint.celicoDir >= 200 && hoveredPoint.celicoDir <= 300 ? (
                <span className="text-amber-300 font-bold">Brezza di Valle (W/SW)</span>
              ) : (
                <span className="text-cyan-300 font-bold">Brezza di Monte (NE/E)</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(activeStation === 'celico' || activeStation === 'both') && (
              <div className="p-2 rounded-lg bg-slate-950 border border-cyan-800/60 font-mono text-xs flex items-center justify-between">
                <span className="text-cyan-300 font-bold">Celico 820m:</span>
                <span>{hoveredPoint.celicoCompass} ({hoveredPoint.celicoDir}°) &bull; {hoveredPoint.celicoSpeed} km/h (R. {hoveredPoint.celicoGust})</span>
              </div>
            )}
            {(activeStation === 'casole' || activeStation === 'both') && (
              <div className="p-2 rounded-lg bg-slate-950 border border-emerald-800/60 font-mono text-xs flex items-center justify-between">
                <span className="text-emerald-300 font-bold">Casole 671m:</span>
                <span>{hoveredPoint.casoleCompass} ({hoveredPoint.casoleDir}°) &bull; {hoveredPoint.casoleSpeed} km/h (R. {hoveredPoint.casoleGust})</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
