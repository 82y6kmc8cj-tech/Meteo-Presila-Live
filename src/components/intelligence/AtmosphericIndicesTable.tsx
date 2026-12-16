import React from 'react';
import { AtmosphericIndexItem } from '../../types/intelligenceFeed';
import { Activity, ShieldCheck, AlertCircle, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface AtmosphericIndicesTableProps {
  indices: AtmosphericIndexItem[];
}

export const AtmosphericIndicesTable: React.FC<AtmosphericIndicesTableProps> = ({ indices }) => {
  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'In ascesa':
        return <TrendingUp className="w-4 h-4 text-emerald-400" />;
      case 'In discesa':
        return <TrendingDown className="w-4 h-4 text-rose-400" />;
      case 'Stabile':
        return <Minus className="w-4 h-4 text-cyan-400" />;
      case 'Neutro':
        return <Minus className="w-4 h-4 text-amber-400" />;
      default:
        return <span className="text-[10px] text-neutral-500">—</span>;
    }
  };

  const getStatusBadge = (status: string, isUpdated: boolean) => {
    if (!isUpdated) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-neutral-800 text-neutral-400 border border-neutral-700">
          Nessun nuovo dato
        </span>
      );
    }
    switch (status) {
      case 'nuovo':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            🟢 NUOVO SEGNALE
          </span>
        );
      case 'conferma':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
            🟡 CONFERMA
          </span>
        );
      case 'cambiamento':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            🔴 CAMBIAMENTO
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-blue-500/15 text-blue-300 border border-blue-500/30">
            🔵 INVARIATO
          </span>
        );
    }
  };

  return (
    <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="p-4 sm:p-5 border-b border-neutral-800/80 bg-neutral-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-neutral-100 text-base flex items-center gap-2">
              Indici Atmosferici &amp; Teleconnessioni Globali
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                Monitoraggio Quotidiano
              </span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Valutazione rigorosa di NAO, AO, ENSO (Niño 3.4), IOD, QBO, MJO, EA, EA/WR e WeMOI con indicazione del dato aggiornato o non disponibile.
            </p>
          </div>
        </div>
        <div className="text-xs text-neutral-400 bg-neutral-800/60 px-3 py-1.5 rounded-lg border border-neutral-700/60 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Non tutti gli indici hanno lo stesso peso: ponderati per impatto Presila</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-neutral-950/80 text-neutral-400 text-[11px] uppercase tracking-wider border-b border-neutral-800 font-semibold">
            <tr>
              <th className="py-3 px-4">Indice</th>
              <th className="py-3 px-3">Valore Attuale</th>
              <th className="py-3 px-3">Trend</th>
              <th className="py-3 px-3">Previsione / Evoluzione</th>
              <th className="py-3 px-4">Significato Potenziale per Sud &amp; Presila</th>
              <th className="py-3 px-3">Affidabilità</th>
              <th className="py-3 px-4">Stato Segnale &amp; Fonte</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/60 font-normal">
            {indices.map((idx) => (
              <tr key={idx.id} className="hover:bg-neutral-800/40 transition-colors">
                <td className="py-3.5 px-4 font-medium text-neutral-100 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-400 text-sm tracking-wide">{idx.code}</span>
                    <span className="text-xs text-neutral-400 hidden lg:inline">({idx.name})</span>
                  </div>
                  <div className="text-[10px] text-neutral-500 font-mono mt-0.5">
                    Priorità: <span className="text-neutral-300 font-semibold">{idx.weightPriority}</span>
                  </div>
                </td>

                <td className="py-3.5 px-3 font-semibold text-neutral-200 whitespace-nowrap font-mono">
                  <span className="text-sm px-2 py-1 rounded bg-neutral-800/80 border border-neutral-700/60">
                    {idx.currentValue}
                  </span>
                  {idx.unit && <span className="text-[11px] text-neutral-400 ml-1.5">{idx.unit}</span>}
                </td>

                <td className="py-3.5 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-xs text-neutral-300">
                    {getTrendIcon(idx.trend)}
                    <span>{idx.trend}</span>
                  </div>
                </td>

                <td className="py-3.5 px-3 text-xs text-neutral-300 min-w-[180px]">
                  {idx.forecastTrend}
                </td>

                <td className="py-3.5 px-4 text-xs text-neutral-300 min-w-[240px] leading-relaxed">
                  {idx.potentialMeaning}
                </td>

                <td className="py-3.5 px-3 whitespace-nowrap">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                      idx.confidence === 'Alta'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : idx.confidence === 'Media'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        : 'bg-neutral-700/40 text-neutral-400 border border-neutral-600/40'
                    }`}
                  >
                    {idx.confidence}
                  </span>
                </td>

                <td className="py-3.5 px-4 min-w-[190px]">
                  <div className="space-y-1">
                    <div>{getStatusBadge(idx.status, idx.isUpdatedToday)}</div>
                    <div className="text-[11px] text-neutral-400 truncate max-w-[200px]" title={idx.source}>
                      {idx.source}
                    </div>
                    <div className="text-[10px] text-neutral-500 font-mono">
                      {idx.lastUpdatedDate}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
