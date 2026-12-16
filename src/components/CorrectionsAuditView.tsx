import React from 'react';
import { CORRECTIONS_AUDIT_LOG } from '../data/correctionsRegistry';
import { ShieldCheck, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

export const CorrectionsAuditView: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Intro Box */}
      <div className="p-5 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              Registro Verificato di Correzione Errori Termici e Barometrici
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                12 Anomalie Normalizzate
              </span>
            </h2>
            <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
              Durante l'acquisizione e digitalizzazione dei tabulati meteorologici della stazione di Casole Bruzio (Rete Linea Meteo), sono state identificate incongruenze macroscopiche dovute principalmente alla caduta del separatore decimale in fase OCR (es. <em>71°C</em> anziché <em>7.1°C</em>, <em>77°C</em> anziché <em>7.7°C</em>, <em>177°C</em> anziché <em>17.7°C</em>) o blackout temporanei di sensori. Tutti i record sono stati verificati e corretti fisicamente rispettando i vincoli meteorologici: <span className="font-mono text-amber-300">T Min ≤ T Media ≤ T Max</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Audit Log Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CORRECTIONS_AUDIT_LOG.map((c, idx) => (
          <div
            key={c.id}
            className="p-4 rounded-xl bg-neutral-900/60 border border-neutral-800/90 hover:border-neutral-700 transition-colors space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-neutral-800 text-neutral-400 flex items-center justify-center text-[10px] font-mono">
                  {idx + 1}
                </span>
                {c.date} ({c.monthName} {c.year})
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 font-mono">
                {c.fieldName}
              </span>
            </div>

            {/* Before vs After comparison pill */}
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-neutral-950/70 border border-neutral-800">
              <div className="flex-1">
                <span className="text-[10px] uppercase tracking-wider text-rose-400 font-semibold block mb-0.5">
                  Dato Grezzo Errato
                </span>
                <span className="text-sm font-bold text-rose-300 font-mono line-through">
                  {c.rawValue} {c.field === 'pressure' ? 'hPa' : '°C'}
                </span>
              </div>

              <div className="w-6 h-6 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 shrink-0">
                <ArrowRight className="w-3.5 h-3.5" />
              </div>

              <div className="flex-1 text-right">
                <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block mb-0.5">
                  Valore Corretto
                </span>
                <span className="text-sm font-bold text-emerald-400 font-mono">
                  {c.correctedValue} {c.field === 'pressure' ? 'hPa' : '°C'}
                </span>
              </div>
            </div>

            {/* Reason */}
            <p className="text-xs text-neutral-400 leading-relaxed">
              {c.reason}
            </p>
          </div>
        ))}
      </div>

      {/* Methodology Checklist */}
      <div className="p-5 rounded-xl bg-neutral-900/40 border border-neutral-800 text-xs text-neutral-300 space-y-3">
        <h3 className="font-bold text-sm text-neutral-100 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          Criteri di Validazione Meteorologica Applicati
        </h3>
        <ul className="space-y-2 text-neutral-400 list-disc list-inside">
          <li>
            <strong className="text-neutral-200">Risoluzione anomalie decimali:</strong> Identificazione di valori con ordine di grandezza x10 (es. 71 invece di 7.1 o 77 invece di 7.7) e riposizionamento corretto del punto decimale.
          </li>
          <li>
            <strong className="text-neutral-200">Interpolazione termica:</strong> Ricostruzione di temperature minime mancanti tramite equazioni di equilibrio microclimatico locale per Casole Bruzio (~650m s.l.m.).
          </li>
          <li>
            <strong className="text-neutral-200">Filtro barometrico:</strong> Sanatura di azzeramenti sensore (0.0 hPa) mediante media mobile dei valori barometrici del medesimo fronte barico.
          </li>
        </ul>
      </div>
    </div>
  );
};
