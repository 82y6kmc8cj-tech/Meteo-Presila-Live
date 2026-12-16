import React, { useState } from 'react';
import { IntelligenceItem } from '../../types/intelligenceFeed';
import {
  Compass,
  ArrowRight,
  ShieldCheck,
  Calendar,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  MapPin,
  TrendingUp,
  AlertTriangle,
  FileText,
  Clock
} from 'lucide-react';

interface IntelligenceItemCardProps {
  item: IntelligenceItem;
  onOpenDetails?: (item: IntelligenceItem) => void;
}

export const IntelligenceItemCard: React.FC<IntelligenceItemCardProps> = ({ item, onOpenDetails }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusBadge = () => {
    switch (item.signalStatus) {
      case 'nuovo':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            🟢 NUOVO SEGNALE
          </span>
        );
      case 'conferma':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
            🟡 CONFERMA
          </span>
        );
      case 'cambiamento':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            🔴 CAMBIAMENTO
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
            🔵 INVARIATO
          </span>
        );
    }
  };

  const getClassificationBadge = () => {
    switch (item.classification) {
      case 'OSSERVAZIONE':
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
      case 'PREVISIONE':
        return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
      case 'SEGNALE':
        return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
      case 'INTERPRETAZIONE':
        return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
      case 'IPOTESI':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      default:
        return 'bg-neutral-800 text-neutral-300 border-neutral-700';
    }
  };

  const getTimeHorizonBadge = () => {
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-800 text-neutral-300 border border-neutral-700">
        {item.timeHorizonLabel}
      </span>
    );
  };

  return (
    <div
      className={`p-5 rounded-2xl bg-neutral-900/90 border transition-all duration-200 flex flex-col justify-between shadow-lg relative ${
        item.isHighlightToday
          ? 'border-neutral-700/90 hover:border-amber-500/50 shadow-amber-950/10'
          : 'border-neutral-800 hover:border-neutral-700'
      }`}
    >
      {/* Top Header metadata */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${getClassificationBadge()}`}
            >
              {item.classification}
            </span>
            {getStatusBadge()}
            {getTimeHorizonBadge()}
          </div>

          <div className="text-[11px] text-neutral-400 flex items-center gap-1 font-mono">
            <Clock className="w-3 h-3 text-neutral-500" />
            <span>{item.publishedDate}, {item.publishedAtTime}</span>
          </div>
        </div>

        {/* Title */}
        <h3 className="font-bold text-neutral-100 text-base sm:text-lg leading-snug hover:text-amber-300 transition-colors">
          {item.title}
        </h3>

        {/* Structured 4-Point Intelligence Cards */}
        <div className="space-y-2.5 pt-1 text-xs">
          {/* 1. Cosa è successo */}
          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
            <div className="text-[11px] font-bold text-neutral-300 flex items-center gap-1.5 uppercase tracking-wide mb-1">
              <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              Cosa è successo nelle ultime 24 ore:
            </div>
            <p className="text-neutral-300 leading-relaxed">{item.whatHappened}</p>
          </div>

          {/* 2. Cosa è cambiato rispetto a ieri (Crucial requirement!) */}
          <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30">
            <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 uppercase tracking-wide mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              Cosa è cambiato rispetto a ieri:
            </div>
            <p className="text-neutral-200 leading-relaxed font-medium">{item.whatChangedVsYesterday}</p>
          </div>

          {/* 3. Perché interessa la Calabria e Presila */}
          <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
            <div className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5 uppercase tracking-wide mb-1">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              Perché interessa la Calabria e la Presila:
            </div>
            <p className="text-neutral-300 leading-relaxed">{item.whyMattersForCalabriaAndPresila}</p>
          </div>

          {/* 4. Focus Celico (#2610, 820m) & Casole (671m) */}
          <div className="p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex items-start gap-2">
            <MapPin className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wide block">
                Focus Microclimatico Celico (820 m) / Casole:
              </span>
              <p className="text-neutral-200 text-xs leading-relaxed mt-0.5">
                {item.microclimaticImpactCelico}
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible Full Content Details */}
        {isExpanded && (
          <div className="mt-3 pt-3 border-t border-neutral-800/80 space-y-3 text-xs animate-fadeIn">
            <div className="p-3 rounded-xl bg-neutral-950/90 border border-neutral-800 text-neutral-300 leading-relaxed">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1.5">
                Approfondimento Tecnico &amp; Dinamica Fisica:
              </span>
              {item.content}
            </div>

            {item.keyDataMetrics && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {item.keyDataMetrics.observedParam && (
                  <div className="p-2 rounded-lg bg-neutral-800/60 border border-neutral-700/60 text-neutral-300">
                    <span className="text-neutral-400 font-medium block">Dati Rilevati:</span>
                    {item.keyDataMetrics.observedParam}
                  </div>
                )}
                {item.keyDataMetrics.modelConsensus && (
                  <div className="p-2 rounded-lg bg-neutral-800/60 border border-neutral-700/60 text-neutral-300">
                    <span className="text-neutral-400 font-medium block">Consenso Modelli:</span>
                    {item.keyDataMetrics.modelConsensus}
                  </div>
                )}
                {item.keyDataMetrics.anomalyDelta && (
                  <div className="p-2 rounded-lg bg-neutral-800/60 border border-neutral-700/60 text-neutral-300">
                    <span className="text-neutral-400 font-medium block">Anomalia:</span>
                    {item.keyDataMetrics.anomalyDelta}
                  </div>
                )}
                {item.keyDataMetrics.warningNote && (
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200">
                    <span className="text-amber-400 font-medium block">Nota Operativa:</span>
                    {item.keyDataMetrics.warningNote}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Info & Source Attribution */}
      <div className="mt-4 pt-3.5 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            Fonte #{item.source.priorityRank}: {item.source.name}
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
              item.confidenceLevel === 'Alta'
                ? 'bg-emerald-500/15 text-emerald-300'
                : item.confidenceLevel === 'Media'
                ? 'bg-amber-500/15 text-amber-300'
                : 'bg-neutral-800 text-neutral-400'
            }`}
          >
            Affidabilità {item.confidenceLevel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {item.source.url && (
            <a
              href={item.source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-neutral-400 hover:text-white p-1 rounded transition-colors"
              title="Apri fonte ufficiale"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-neutral-300 hover:text-amber-300 font-semibold flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700/80 transition-colors cursor-pointer border border-neutral-700"
          >
            <span>{isExpanded ? 'Comprimi' : 'Dettagli'}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
