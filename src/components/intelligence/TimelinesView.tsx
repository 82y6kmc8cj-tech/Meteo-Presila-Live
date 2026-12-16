import React, { useState } from 'react';
import { TimelineMilestone } from '../../types/intelligenceFeed';
import { Clock, Calendar, ArrowRight, ShieldCheck, Sparkles, MapPin } from 'lucide-react';

interface TimelinesViewProps {
  dailyTimeline: TimelineMilestone[];
  seasonalTimeline: TimelineMilestone[];
}

export const TimelinesView: React.FC<TimelinesViewProps> = ({
  dailyTimeline,
  seasonalTimeline
}) => {
  const [activeMode, setActiveMode] = useState<'daily' | 'seasonal'>('daily');

  const milestones = activeMode === 'daily' ? dailyTimeline : seasonalTimeline;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'nuovo':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            🟢 NUOVO
          </span>
        );
      case 'conferma':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
            🟡 CONFERMA
          </span>
        );
      case 'cambiamento':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            🔴 CAMBIAMENTO
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
            🔵 INVARIATO
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Switcher Header */}
      <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-neutral-100 text-base">
              Linee Temporali Evolutive &amp; Segnali di Tendenza
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Confronto sequenziale a breve/medio raggio vs proiezione macro-stagionale (Autunno-Inverno).
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center p-1 bg-neutral-950 rounded-xl border border-neutral-800 self-start sm:self-auto">
          <button
            onClick={() => setActiveMode('daily')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeMode === 'daily'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Timeline Giornaliera (23–28 Sett)</span>
          </button>
          <button
            onClick={() => setActiveMode('seasonal')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeMode === 'seasonal'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Timeline Stagionale (Autunno–Inverno)</span>
          </button>
        </div>
      </div>

      {/* Timeline Steps Card Sequence */}
      <div className="relative pl-6 sm:pl-8 border-l-2 border-neutral-800 ml-4 sm:ml-6 space-y-6 py-2">
        {milestones.map((m, idx) => (
          <div key={m.id} className="relative group">
            {/* Step dot */}
            <div className="absolute -left-[31px] sm:-left-[39px] top-1.5 w-6 h-6 rounded-full bg-neutral-950 border-2 border-blue-500 group-hover:border-amber-400 flex items-center justify-center text-[10px] font-bold text-neutral-300 transition-colors shadow-md">
              {idx + 1}
            </div>

            {/* Content card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-700 transition-all shadow-md space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-amber-400 text-sm">
                    {m.dateLabel}
                  </span>
                  <span className="text-xs text-neutral-400 font-medium">({m.timeframe})</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700">
                    {m.classification}
                  </span>
                  {getStatusBadge(m.status)}
                  <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-800/80 text-neutral-400 border border-neutral-700/60 font-medium">
                    Affidabilità: {m.confidence}
                  </span>
                </div>
              </div>

              <h4 className="font-bold text-neutral-100 text-base">{m.title}</h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
                  <span className="font-semibold text-blue-400 text-[11px] block uppercase tracking-wider">
                    Quadro Sinottico Generale:
                  </span>
                  <p className="text-neutral-300 leading-relaxed">{m.synopticSituation}</p>
                </div>

                <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
                  <span className="font-semibold text-amber-400 text-[11px] block uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Ricadute Presila &amp; Celico:
                  </span>
                  <p className="text-neutral-300 leading-relaxed">{m.presilaImpact}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
