import React, { useState } from 'react';
import {
  Globe,
  Compass,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  CloudRain,
  Snowflake,
  SunMedium,
  Wind,
  Layers,
  Thermometer,
  ShieldAlert,
  Sliders,
  Sparkles,
  Info,
  CheckCircle2
} from 'lucide-react';
import {
  TELECONNECTION_INDICES,
  MONTHLY_TELECONNECTION_OUTLOOKS,
  simulateTeleconnectionScenario,
  TeleconnectionIndex,
  MonthlyTeleconnectionOutlook
} from '../data/teleconnectionsData';

export const MonthlyTeleconnectionsView: React.FC = () => {
  const currentMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const defaultMonthKey = MONTHLY_TELECONNECTION_OUTLOOKS.some(o => o.monthKey === currentMonthKey)
    ? currentMonthKey
    : (MONTHLY_TELECONNECTION_OUTLOOKS[0]?.monthKey || '2026-10');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(defaultMonthKey);
  
  // Simulator state
  const [simEnso, setSimEnso] = useState<'EL_NINO' | 'NEUTRAL' | 'LA_NINA'>('EL_NINO');
  const [simAo, setSimAo] = useState<'POSITIVE' | 'NEUTRAL' | 'NEGATIVE'>('POSITIVE');
  const [simNao, setSimNao] = useState<'POSITIVE' | 'NEUTRAL' | 'NEGATIVE'>('POSITIVE');

  const activeOutlook = MONTHLY_TELECONNECTION_OUTLOOKS.find(o => o.monthKey === selectedMonthKey) || MONTHLY_TELECONNECTION_OUTLOOKS[0];
  const simResult = simulateTeleconnectionScenario(simEnso, simAo, simNao);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-neutral-900 border border-neutral-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                <Globe className="w-6 h-6 animate-spin-slow" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2.5">
                  <span>Previsioni Mensili & Teleconnessioni Globali</span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                    EL NIÑO FORTE • AO • NAO • SST
                  </span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Modelli sub-stagionali e climatologia applicata alla Presila Cosentina e a Casole Bruzio (671m s.l.m.)
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-neutral-950/80 border border-neutral-800 text-xs">
              <span className="text-neutral-400 block text-[10px]">Stato ENSO 2026:</span>
              <span className="text-amber-400 font-bold">El Niño Forte (+1.9°C)</span>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-neutral-950/80 border border-neutral-800 text-xs">
              <span className="text-neutral-400 block text-[10px]">Indice AO:</span>
              <span className="text-emerald-400 font-bold">Neutro (+0.35)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Real-Time Teleconnections Global Indices */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Compass className="w-5 h-5 text-indigo-400" />
              <span>Indici Teleconnettivi e Forzanti Planetarie Attuali</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Parametri oceanici e atmosferici che guidano la circolazione sinottica sul Mediterraneo e sul Sud Italia.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TELECONNECTION_INDICES.map((index) => {
            const isNegative = index.phaseType === 'negative' || index.phaseType === 'cold';
            const isPositive = index.phaseType === 'positive' || index.phaseType === 'warm';

            return (
              <div
                key={index.id}
                className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 transition-all space-y-3.5 shadow-lg flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider block">
                        {index.id}
                      </span>
                      <h4 className="text-sm font-bold text-neutral-100">{index.name}</h4>
                    </div>

                    <div className="text-right">
                      <span className={`text-base font-mono font-bold ${
                        isNegative ? 'text-blue-400' : isPositive ? 'text-amber-400' : 'text-neutral-200'
                      }`}>
                        {index.currentValue} {index.unit && <span className="text-xs font-normal text-neutral-400">{index.unit}</span>}
                      </span>
                      <div className="flex items-center justify-end gap-1 text-[11px] text-neutral-400 mt-0.5">
                        {index.trend === 'in salita' && <TrendingUp className="w-3 h-3 text-emerald-400" />}
                        {index.trend === 'in discesa' && <TrendingDown className="w-3 h-3 text-rose-400" />}
                        {index.trend === 'stazionario' && <Minus className="w-3 h-3 text-neutral-400" />}
                        <span className="capitalize">{index.trend}</span>
                      </div>
                    </div>
                  </div>

                  <div className="inline-block px-2.5 py-1 rounded-lg bg-neutral-950 text-xs font-semibold text-neutral-300 border border-neutral-800">
                    Fase: <span className="text-amber-300">{index.phase}</span>
                  </div>

                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {index.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-neutral-800/80 space-y-2 text-xs">
                  <div>
                    <span className="text-[11px] font-bold text-indigo-400 block mb-0.5">
                      Impatto sul Mediterraneo:
                    </span>
                    <p className="text-neutral-400 leading-snug">{index.mediterraneanImpact}</p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-800/60">
                    <span className="text-[11px] font-bold text-emerald-400 block mb-0.5">
                      Effetto a Casole Bruzio (671m):
                    </span>
                    <p className="text-neutral-300 text-[11px] leading-snug">{index.casoleImpact}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Monthly Forecast Outlooks Selector */}
      <div className="p-6 rounded-3xl bg-neutral-900 border border-neutral-800 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              <span>Previsioni Mensili Dettagliate per Casole Bruzio & Sud Italia</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Scenari probabilistici basati sull'interazione tra indici oceanici (ENSO/Niño) e configurazioni di geopotenziale (AO/NAO).
            </p>
          </div>

          {/* Month buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {MONTHLY_TELECONNECTION_OUTLOOKS.map(outlook => (
              <button
                key={outlook.monthKey}
                onClick={() => setSelectedMonthKey(outlook.monthKey)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedMonthKey === outlook.monthKey
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400'
                    : 'bg-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-700'
                }`}
              >
                {outlook.monthName.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Month Detail Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Indicators & Probability */}
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-400 uppercase tracking-wide">
                  {activeOutlook.season}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 font-medium">
                  Affidabilità: {activeOutlook.confidenceLevel}
                </span>
              </div>

              <h4 className="text-lg font-bold text-neutral-100">{activeOutlook.monthName}</h4>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-xs text-neutral-400 mb-1">
                    <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                    <span>Anomalia Termica</span>
                  </div>
                  <span className={`text-xl font-bold font-mono ${
                    activeOutlook.expectedTempAnomaly > 0 ? 'text-amber-400' : 'text-blue-400'
                  }`}>
                    {activeOutlook.expectedTempAnomaly > 0 ? `+${activeOutlook.expectedTempAnomaly}` : activeOutlook.expectedTempAnomaly} °C
                  </span>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">vs media 1991-2020</span>
                </div>

                <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-xs text-neutral-400 mb-1">
                    <CloudRain className="w-3.5 h-3.5 text-blue-400" />
                    <span>Precipitazioni</span>
                  </div>
                  <span className={`text-xl font-bold font-mono ${
                    activeOutlook.expectedPrecipAnomaly > 0 ? 'text-blue-400' : 'text-amber-400'
                  }`}>
                    {activeOutlook.expectedPrecipAnomaly > 0 ? `+${activeOutlook.expectedPrecipAnomaly}%` : `${activeOutlook.expectedPrecipAnomaly}%`}
                  </span>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">vs media mensile</span>
                </div>
              </div>

              {/* Scenario Probability Bar */}
              <div className="pt-2 space-y-2">
                <span className="text-xs font-semibold text-neutral-300 block">
                  Probabilità Scenari Climatologici:
                </span>
                <div className="h-4 rounded-xl overflow-hidden flex bg-neutral-800 shadow-inner">
                  <div
                    style={{ width: `${activeOutlook.scenarioProbabilities.aboveNormal}%` }}
                    className="bg-amber-500 transition-all flex items-center justify-center text-[10px] font-bold text-neutral-950"
                    title={`Sopra la norma (Caldo): ${activeOutlook.scenarioProbabilities.aboveNormal}%`}
                  >
                    {activeOutlook.scenarioProbabilities.aboveNormal}%
                  </div>
                  <div
                    style={{ width: `${activeOutlook.scenarioProbabilities.nearNormal}%` }}
                    className="bg-emerald-500 transition-all flex items-center justify-center text-[10px] font-bold text-neutral-950"
                    title={`In media: ${activeOutlook.scenarioProbabilities.nearNormal}%`}
                  >
                    {activeOutlook.scenarioProbabilities.nearNormal}%
                  </div>
                  <div
                    style={{ width: `${activeOutlook.scenarioProbabilities.belowNormal}%` }}
                    className="bg-blue-600 transition-all flex items-center justify-center text-[10px] font-bold text-white"
                    title={`Sotto la norma (Freddo): ${activeOutlook.scenarioProbabilities.belowNormal}%`}
                  >
                    {activeOutlook.scenarioProbabilities.belowNormal}%
                  </div>
                </div>

                <div className="flex justify-between text-[10px] text-neutral-400 font-medium">
                  <span className="text-amber-400">● Sopra Media (Caldo)</span>
                  <span className="text-emerald-400">● In Media</span>
                  <span className="text-blue-400">● Sotto Media (Freddo)</span>
                </div>
              </div>

              {/* Snow level */}
              {activeOutlook.snowLevelExpected && (
                <div className="p-3 rounded-xl bg-blue-950/40 border border-blue-800/40 flex items-center gap-2.5 text-xs text-blue-300">
                  <Snowflake className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <span className="font-bold text-blue-200">Quota Neve Sila: </span>
                    <span>{activeOutlook.snowLevelExpected}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Synoptic Analysis & Key Drivers */}
          <div className="lg:col-span-2 space-y-4">
            <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wide">
                  Regime Circolatorio Dominante
                </span>
                <h4 className="text-base font-bold text-neutral-100">{activeOutlook.dominantPattern}</h4>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-neutral-400">Fattori Guida (Drivers):</span>
                <div className="flex flex-wrap gap-2">
                  {activeOutlook.keyDrivers.map((driver, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{driver}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                <span className="text-xs font-bold text-neutral-300">Analisi Sinottica su Grande Scala:</span>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {activeOutlook.synopticAnalysis}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <Compass className="w-4 h-4" />
                  <span>Impatto Microclimatico Diretto su Casole Bruzio (671m) & Presila:</span>
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  {activeOutlook.localImpactPresila}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Interactive Teleconnection Simulator ("What-if") */}
      <div className="p-6 rounded-3xl bg-neutral-900 border border-neutral-800 space-y-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-amber-400" />
              <span>Simulatore Interattivo Teleconnessioni per la Calabria</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Modifica i valori di ENSO, AO e NAO per prevedere istantaneamente lo scenario meteo-climatico risultante per Casole Bruzio.
            </p>
          </div>

          <span className="text-[11px] px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
            SIMULATORE CLIMATICO
          </span>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* ENSO control */}
          <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2.5">
            <span className="text-xs font-bold text-neutral-300 block">Stato ENSO (Pacifico):</span>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                onClick={() => setSimEnso('LA_NINA')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simEnso === 'LA_NINA'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                La Niña
              </button>
              <button
                onClick={() => setSimEnso('NEUTRAL')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simEnso === 'NEUTRAL'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Neutrale
              </button>
              <button
                onClick={() => setSimEnso('EL_NINO')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simEnso === 'EL_NINO'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                El Niño
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              {simEnso === 'LA_NINA' ? 'Raffreddamento Pacifico (attuale 2026)' : simEnso === 'EL_NINO' ? 'Riscaldamento anomalo acque equatoriali' : 'Condizioni termiche medie'}
            </p>
          </div>

          {/* AO control */}
          <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2.5">
            <span className="text-xs font-bold text-neutral-300 block">Indice AO (Vortice Polare):</span>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                onClick={() => setSimAo('POSITIVE')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simAo === 'POSITIVE'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Positiva (+)
              </button>
              <button
                onClick={() => setSimAo('NEUTRAL')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simAo === 'NEUTRAL'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Neutra (0)
              </button>
              <button
                onClick={() => setSimAo('NEGATIVE')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simAo === 'NEGATIVE'
                    ? 'bg-cyan-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Negativa (-)
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              {simAo === 'POSITIVE' ? 'Vortice Polare compatto, getto teso' : simAo === 'NEGATIVE' ? 'Vortice Polare debole, scambi meridiani' : 'Circolazione atmosferica media'}
            </p>
          </div>

          {/* NAO control */}
          <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-2.5">
            <span className="text-xs font-bold text-neutral-300 block">Indice NAO (Asse Islanda-Azzorre):</span>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                onClick={() => setSimNao('POSITIVE')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simNao === 'POSITIVE'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Positiva (+)
              </button>
              <button
                onClick={() => setSimNao('NEUTRAL')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simNao === 'NEUTRAL'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Neutra (0)
              </button>
              <button
                onClick={() => setSimNao('NEGATIVE')}
                className={`py-2 px-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
                  simNao === 'NEGATIVE'
                    ? 'bg-cyan-600 text-white shadow-md'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Negativa (-)
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              {simNao === 'POSITIVE' ? 'Alta pressione su Europa meridionale' : simNao === 'NEGATIVE' ? 'Porta atlantica aperta nel Mediterraneo' : 'Gradiente barico atlantico bilanciato'}
            </p>
          </div>
        </div>

        {/* Simulation Output Card */}
        <div className="p-5 rounded-2xl bg-neutral-950 border border-amber-500/30 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wide">
            <Sparkles className="w-4 h-4" />
            <span>Scenario Climatologico Risultante per Casole Bruzio:</span>
          </div>

          <h4 className="text-lg font-bold text-neutral-100">{simResult.patternTitle}</h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
              <span className="text-neutral-400 block mb-1 font-medium">Temperature:</span>
              <span className="font-bold text-neutral-200">{simResult.temperatureTendency}</span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
              <span className="text-neutral-400 block mb-1 font-medium">Precipitazioni:</span>
              <span className="font-bold text-neutral-200">{simResult.precipitationTendency}</span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
              <span className="text-neutral-400 block mb-1 font-medium">Probabilità Neve Sila:</span>
              <span className="font-bold text-cyan-300">{simResult.snowChancesSila}</span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800">
              <span className="text-neutral-400 block mb-1 font-medium">Venti Dominanti:</span>
              <span className="font-bold text-neutral-200">{simResult.prevailingWinds}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-neutral-900/90 border border-neutral-800 text-xs text-neutral-300 space-y-2">
            <p><strong>Descrizione per Casole Bruzio:</strong> {simResult.casoleSummary}</p>
            <p className="text-amber-400/90"><strong>Attenzione meteorologica:</strong> {simResult.calabriaRisk}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
