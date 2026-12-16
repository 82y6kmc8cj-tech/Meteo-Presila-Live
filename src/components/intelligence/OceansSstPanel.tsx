import React from 'react';
import { OceanSstItem } from '../../types/intelligenceFeed';
import { Waves, Thermometer, ShieldAlert, Compass, Eye, CalendarCheck } from 'lucide-react';

interface OceansSstPanelProps {
  metrics: OceanSstItem[];
}

export const OceansSstPanel: React.FC<OceansSstPanelProps> = ({ metrics }) => {
  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case 'Severa':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
      case 'Marcata':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
      case 'Moderata':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      default:
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner: Rigorous distinction between Observation vs Forecast */}
      <div className="p-4 rounded-2xl bg-neutral-900 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <Waves className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-neutral-100 text-sm flex items-center gap-2">
              Monitoraggio Termico Marino &amp; Marine Heatwaves
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Mediterraneo &amp; Atlantico
              </span>
            </h4>
            <p className="text-neutral-400 mt-0.5">
              Rigorosa separazione metodologica tra <span className="text-cyan-300 font-semibold uppercase">OSSERVAZIONE SATELLITARE</span> e <span className="text-purple-300 font-semibold uppercase">PREVISIONE STAGIONALE</span>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <span className="px-2.5 py-1 rounded bg-neutral-800 text-neutral-300 border border-neutral-700 font-mono text-[11px]">
            Clima Benchmark: 1991–2020 (Copernicus CMEMS)
          </span>
        </div>
      </div>

      {/* Grid of Basins */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-700 transition-all flex flex-col justify-between shadow-lg relative overflow-hidden"
          >
            <div className="space-y-3">
              {/* Nature & Heatwave Risk Header */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 border ${
                    item.nature === 'OSSERVAZIONE'
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                  }`}
                >
                  {item.nature === 'OSSERVAZIONE' ? <Eye className="w-3 h-3" /> : <CalendarCheck className="w-3 h-3" />}
                  {item.nature}
                </span>

                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getRiskBadge(
                    item.marineHeatwaveRisk
                  )}`}
                >
                  Onda di Calore: {item.marineHeatwaveRisk}
                </span>
              </div>

              {/* Basin Name */}
              <h4 className="font-bold text-neutral-100 text-base leading-snug">
                {item.basin}
              </h4>

              {/* Temperature & Anomaly Metrics */}
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
                <div>
                  <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                    <span>Temperatura SST</span>
                  </div>
                  <div className="text-xl font-extrabold text-neutral-100 font-mono mt-0.5">
                    {item.currentTempC.toFixed(1)}°C
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-neutral-400">Anomalia Climatica</div>
                  <div
                    className={`text-xl font-extrabold font-mono mt-0.5 ${
                      item.anomalyC > 0 ? 'text-rose-400' : 'text-blue-400'
                    }`}
                  >
                    {item.anomalyC > 0 ? `+${item.anomalyC.toFixed(1)}` : item.anomalyC.toFixed(1)}°C
                  </div>
                </div>
              </div>

              {/* Trend note */}
              <div className="text-xs text-neutral-300 bg-neutral-800/50 p-2.5 rounded-lg border border-neutral-700/50">
                <span className="font-semibold text-neutral-400 block text-[10px] uppercase tracking-wide">
                  Trend Ultime 24h:
                </span>
                {item.anomalyTrend}
              </div>

              {/* Why Matters for Calabria */}
              <div className="text-xs text-neutral-300 space-y-1">
                <span className="font-semibold text-amber-400/90 text-[11px] flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" />
                  Perché interessa Calabria e Presila:
                </span>
                <p className="text-neutral-400 leading-relaxed text-[11px]">
                  {item.whyMattersForCalabria}
                </p>
              </div>
            </div>

            {/* Footer Source and Status */}
            <div className="mt-4 pt-3 border-t border-neutral-800/80 flex items-center justify-between text-[10px] text-neutral-400">
              <span className="truncate max-w-[170px]" title={item.source}>
                {item.source}
              </span>
              <span className="font-mono text-neutral-500">{item.lastUpdated}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
