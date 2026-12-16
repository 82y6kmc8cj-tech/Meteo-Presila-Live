import React from 'react';
import {
  FORECAST_VERIFICATION_ARCHIVE,
  ENSEMBLE_UNCERTAINTY_METRICS,
  SYNOPTIC_DETECTED_EVENTS
} from '../../data/synoptic/synopticEngineData';
import {
  CheckCircle,
  AlertTriangle,
  Scale,
  Activity,
  Layers,
  Sparkles,
  ShieldCheck,
  TrendingDown,
  Calendar
} from 'lucide-react';

export const ForecastVerificationTable: React.FC = () => {
  return (
    <div className="space-y-8">
      {/* 1. Header / Scientific Principles for Verification */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-md bg-purple-600/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-bold">
                FORECAST VERIFICATION FRAMEWORK
              </span>
              <span className="text-xs text-slate-400 font-medium">Requisiti Scientifici 15, 17, 18, 19</span>
            </div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-purple-400" />
              Verifica Statistica delle Previsioni Numeriche: Modello vs Realtà
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Valutazione rigorosa retrospettiva delle corse previsionali archiviate (ECMWF IFS 0.1°, GFS 0.25°) confrontate con la Reanalisi ECMWF ERA5 e i dati misurati in situ a Celico (820m) e Casole Bruzio (671m).
            </p>
          </div>
        </div>

        {/* Rigor disclaimer separating error sources */}
        <div className="p-3.5 rounded-lg bg-slate-950 border border-purple-900/50 text-xs text-slate-300 leading-relaxed grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <strong className="text-purple-400 block mb-0.5">1. Errore del Modello:</strong>
            Scostamento numerico intrinseco nelle equazioni primitive della fluidodinamica atmosferica.
          </div>
          <div>
            <strong className="text-blue-400 block mb-0.5">2. Discrepanza di Quota (Δh):</strong>
            Differenza tra quota reale stazione (Celico 820m) e quota orografica media cella (520m: -0.68°C adiabatici).
          </div>
          <div>
            <strong className="text-emerald-400 block mb-0.5">3. Risoluzione Spaziale:</strong>
            Incapacità delle griglie a 9-28 km di risolvere i canalizzamenti del vento nella Valle del Crati.
          </div>
          <div>
            <strong className="text-amber-400 block mb-0.5">4. Reale Microclima Presilano:</strong>
            Stau orografico locale sui versanti della Sila e brezze catabatiche notturne di pendio.
          </div>
        </div>
      </div>

      {/* 2. Numerical Forecast Verification Archive Table (Section 17) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-md">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-400" />
            Matrice di Verifica Previsione vs Realtà (Lead Time 24h - 48h)
          </span>
          <span className="text-[11px] text-slate-400 font-mono">Metriche: MAE, Bias, Errore Spaziale</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="py-2.5 px-3">Modello / Corsa</th>
                <th className="py-2.5 px-3">Lead Time</th>
                <th className="py-2.5 px-3">Variabile</th>
                <th className="py-2.5 px-3">Valore Previsto</th>
                <th className="py-2.5 px-3">Reanalisi ERA5</th>
                <th className="py-2.5 px-3">Stazione Reale</th>
                <th className="py-2.5 px-3">MAE (|Err|)</th>
                <th className="py-2.5 px-3">Mean Bias</th>
                <th className="py-2.5 px-3">Errore Posizione / Tempo</th>
                <th className="py-2.5 px-3">Valutazione Fisica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-medium">
              {FORECAST_VERIFICATION_ARCHIVE.map(v => (
                <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-3 font-bold text-slate-100 whitespace-nowrap">{v.forecastModel}</td>
                  <td className="py-3 px-3 font-mono text-purple-400 font-bold">{v.leadTimeHours}h</td>
                  <td className="py-3 px-3 text-slate-200 font-semibold">{v.variable}</td>
                  <td className="py-3 px-3 font-mono text-blue-400">{v.forecastValue}</td>
                  <td className="py-3 px-3 font-mono text-emerald-400">{v.reanalysisEra5Value}</td>
                  <td className="py-3 px-3 font-mono text-amber-300">
                    {v.stationCelicoValue !== undefined ? `${v.stationCelicoValue} (Celico)` : '—'}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-100">{v.errorMae}</td>
                  <td className="py-3 px-3 font-mono">
                    <span className={v.errorBias > 0 ? 'text-rose-400' : 'text-blue-400'}>
                      {v.errorBias > 0 ? `+${v.errorBias}` : v.errorBias}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {v.positionalErrorKm ? `Δx: ${v.positionalErrorKm} km` : '—'}{' '}
                    {v.temporalLagHours ? `| Δt: ${v.temporalLagHours}h` : ''}
                  </td>
                  <td className="py-3 px-3 text-slate-300 max-w-[260px] text-[11.5px] leading-relaxed">
                    {v.evaluationNotes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Ensemble Spread & Quantitative Uncertainty Classification (Section 19) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-800">
          <div>
            <h4 className="font-bold text-base text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-400" />
              Analisi Ensemble & Quantificazione Rigorosa dell'Incertezza (ECMWF EPS / GFS GEFS)
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Classificazione dell'incertezza basata esclusivamente sulla deviazione standard empirica tra i membri dell'ensemble.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-800 text-emerald-300 font-bold">
              Bassa (σ &lt; 25 gpm)
            </span>
            <span className="px-2 py-1 rounded bg-amber-950/60 border border-amber-800 text-amber-300 font-bold">
              Media (σ 25-50 gpm)
            </span>
            <span className="px-2 py-1 rounded bg-rose-950/60 border border-rose-800 text-rose-300 font-bold">
              Alta (σ &gt; 50 gpm)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {ENSEMBLE_UNCERTAINTY_METRICS.map((ens, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-slate-300">{ens.variable}</span>
                  <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-indigo-900/60 text-indigo-300 border border-indigo-700">
                    +{ens.leadTimeHours}h
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono mb-3">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Media EPS</span>
                    <strong className="text-slate-200">{ens.ensembleMean}</strong>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Spread (σ)</span>
                    <strong className="text-purple-400">±{ens.ensembleSpreadStdDev}</strong>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 mb-2 font-mono">
                  Intervallo P10-P90: [{ens.percentile10}, {ens.percentile90}]
                </div>

                <p className="text-xs text-slate-300 leading-relaxed bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  {ens.physicalCause}
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-800">
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold block text-center ${
                    ens.uncertaintyClassification === 'Bassa Incertezza'
                      ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800'
                      : ens.uncertaintyClassification === 'Media Incertezza'
                      ? 'bg-amber-950/70 text-amber-300 border border-amber-800'
                      : 'bg-rose-950/70 text-rose-300 border border-rose-800'
                  }`}
                >
                  {ens.uncertaintyClassification}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Event Detection Catalog (Section 14) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-md">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <span className="font-bold text-xs text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              Catalogo Rilevamento Automatico Eventi Sinottici Rilevanti (Event Detection)
            </span>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Identificazione oggettiva basata su soglie fisiche quantitative (Z-score, durate, accumuli, gradienti termici).
            </p>
          </div>
          <span className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs">
            {SYNOPTIC_DETECTED_EVENTS.length} Eventi Classificati
          </span>
        </div>

        <div className="p-4 space-y-3">
          {SYNOPTIC_DETECTED_EVENTS.map(evt => (
            <div key={evt.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded font-mono font-bold text-xs bg-amber-600/20 text-amber-400 border border-amber-500/30">
                    {evt.eventType}
                  </span>
                  <span className="text-xs text-slate-400">
                    Periodo: <strong className="text-slate-200">{evt.startDate}</strong> al <strong className="text-slate-200">{evt.endDate}</strong> ({evt.durationHours}h)
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-bold font-mono ${
                    evt.intensityTier === 'Eccezionale / Storica'
                      ? 'bg-rose-950 text-rose-300 border border-rose-800'
                      : 'bg-purple-950 text-purple-300 border border-purple-800'
                  }`}
                >
                  Intensità: {evt.intensityTier}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block mb-0.5">Criterio Quantitativo Oggettivo:</span>
                  <p className="text-slate-200 font-mono text-[11px] bg-slate-900 p-2 rounded border border-slate-800">
                    {evt.intensityCriterion}
                  </p>
                  <span className="text-slate-400 font-semibold block mt-2 mb-0.5">Struttura Sinottica Forzante:</span>
                  <p className="text-slate-300">{evt.drivingSynopticStructure}</p>
                </div>
                <div>
                  <span className="text-emerald-400 font-semibold block mb-0.5">Impatto Regionale Calabria:</span>
                  <p className="text-slate-300">{evt.observedImpactCalabria}</p>
                  <span className="text-amber-400 font-semibold block mt-2 mb-0.5">Risposta In-Situ Celico & Casole Bruzio:</span>
                  <p className="text-slate-200 font-medium bg-slate-900 p-2 rounded border border-slate-800">
                    {evt.observedImpactCelicoCasole}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
