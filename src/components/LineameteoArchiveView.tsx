import React, { useState, useEffect, useMemo } from 'react';
import {
  Thermometer,
  CloudRain,
  Wind,
  Compass,
  Gauge,
  Sun,
  Calendar,
  ExternalLink,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Shield,
  Layers,
  FileSpreadsheet,
  Info,
  CheckCircle2,
  Mountain
} from 'lucide-react';
import {
  CELICO_LINEAMETEO_STATION,
  CELICO_CLIMATIC_NORMALS,
  CELICO_LINEAMETEO_MONTHS,
  CELICO_YEARLY_SUMMARIES,
  LineameteoMonthRecord
} from '../data/lineameteoCelicoData';
import { fetchLineameteoData, LineameteoApiResponse } from '../services/lineameteoService';

export const LineameteoArchiveView: React.FC = () => {
  const [data, setData] = useState<LineameteoApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [viewMode, setViewMode] = useState<'table' | 'normals' | 'technical'>('table');

  const loadData = async (force = false) => {
    setLoading(true);
    try {
      const res = await fetchLineameteoData(force);
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const station = data?.stationInfo || CELICO_LINEAMETEO_STATION;
  const live = data?.liveTelemetry;
  const normals = data?.climaticNormals || CELICO_CLIMATIC_NORMALS;
  const allMonths = data?.monthlyRecords || CELICO_LINEAMETEO_MONTHS;
  const yearlySummaries = data?.yearlySummaries || CELICO_YEARLY_SUMMARIES;

  // Filter months for selected year
  const filteredMonths = useMemo(() => {
    return allMonths
      .filter((m) => m.year === selectedYear)
      .sort((a, b) => a.month - b.month);
  }, [allMonths, selectedYear]);

  // Available years in dataset
  const availableYears = useMemo(() => {
    const years = Array.from(new Set<number>(allMonths.map((m) => Number(m.year)))).sort((a, b) => b - a);
    return years.length > 0 ? years : [2026, 2025, 2024, 2023, 2022, 2021, 2020];
  }, [allMonths]);

  // Export current table to CSV
  const exportYearToCSV = () => {
    const headers = [
      'Anno',
      'Mese',
      'Temp Media (°C)',
      'Minima Assoluta (°C)',
      'Media Minime (°C)',
      'Media Massime (°C)',
      'Massima Assoluta (°C)',
      'Vento Medio (Km/h)',
      'Raffica Max (Km/h)',
      'Pioggia (mm)'
    ];

    const rows = filteredMonths.map((m) => [
      m.year,
      m.month,
      m.avgTemp,
      m.minMin,
      m.medMin,
      m.medMax,
      m.maxMax,
      m.windMed,
      m.windGust,
      m.rain
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `lineameteo_celico_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getMonthName = (m: number) => {
    const names = [
      'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
      'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
    ];
    return names[m - 1] || `Mese ${m}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Station Profile */}
      <div className="bg-gradient-to-r from-neutral-900 via-neutral-900 to-blue-950/40 border border-blue-500/30 rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Rete Monitoraggio Ufficiale
              </span>
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Rating Rete 100.0%
              </span>
              <span className="px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold flex items-center gap-1">
                <Mountain className="w-3.5 h-3.5" />
                820 m s.l.m.
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold text-neutral-100 tracking-tight flex items-center gap-3">
              Archivio Climatico & Stazione Celico (CS)
            </h2>
            <p className="text-sm text-neutral-300 max-w-3xl leading-relaxed">
              Dati climatologici ufficiali estratti dall&apos;archivio storico decennale della stazione di{' '}
              <strong className="text-white">Celico (820m s.l.m.)</strong>. Monitoraggio climatico della Presila Cosentina con schermatura solare Davis passiva.
            </p>
          </div>

          {/* External Links & Refresh */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => loadData(true)}
              disabled={loading}
              style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
              className="px-3.5 py-2 min-w-[120px] min-h-[36px] rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-opacity duration-200 cursor-pointer border border-neutral-700 active:scale-95 disabled:opacity-50"
              title="Ricarica telemetria ufficiale"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin text-blue-400' : ''}`} />
              <span>Aggiorna Live</span>
            </button>

            <a
              href="https://www.lineameteo.it/stazioni.php?id=2610"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/40 text-blue-200 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Scheda Ufficiale Esterna
            </a>
          </div>
        </div>

        {/* Live Telemetry Snapshot Bar */}
        {live && (
          <div className="mt-6 pt-5 border-t border-neutral-800/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                <Thermometer className="w-3 h-3 text-rose-400" /> Temp Attuale
              </span>
              <span className="text-xl font-bold font-mono text-neutral-100 mt-1">
                {live.temp.toFixed(1)}°C
              </span>
              <span className="text-[10px] text-blue-400 mt-0.5">
                {live.tempChangeYesterday}
              </span>
            </div>

            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium">Estremi Oggi</span>
              <div className="flex items-center gap-2 mt-1 font-mono font-bold text-sm">
                <span className="text-rose-400">▲ {live.maxTemp.toFixed(1)}°</span>
                <span className="text-cyan-400">▼ {live.minTemp.toFixed(1)}°</span>
              </div>
              <span className="text-[10px] text-neutral-400 mt-0.5">Windchill: {live.windChill}°C</span>
            </div>

            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                <Wind className="w-3 h-3 text-teal-400" /> Vento & Raffica
              </span>
              <span className="text-base font-bold font-mono text-neutral-100 mt-1">
                {live.windSpeed.toFixed(1)} <span className="text-xs font-normal text-neutral-400">km/h</span>
              </span>
              <span className="text-[10px] text-neutral-400 mt-0.5 truncate">
                Raffica: {live.windGust} km/h ({live.windDirection})
              </span>
            </div>

            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                <CloudRain className="w-3 h-3 text-cyan-400" /> Pioggia Odierna
              </span>
              <span className="text-xl font-bold font-mono text-cyan-300 mt-1">
                {live.rainToday.toFixed(1)} <span className="text-xs font-normal text-neutral-400">mm</span>
              </span>
              <span className="text-[10px] text-neutral-400 mt-0.5">
                Rate: {live.rainRate.toFixed(1)} mm/h
              </span>
            </div>

            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                <Gauge className="w-3 h-3 text-amber-400" /> Pressione
              </span>
              <span className="text-base font-bold font-mono text-neutral-100 mt-1">
                {live.pressure.toFixed(1)} <span className="text-xs font-normal text-neutral-400">hPa</span>
              </span>
              <span className="text-[10px] text-emerald-400 mt-0.5 truncate">
                {live.pressureTrend}
              </span>
            </div>

            <div className="bg-neutral-950/60 p-3 rounded-xl border border-neutral-800 flex flex-col">
              <span className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                <Sun className="w-3 h-3 text-yellow-400" /> Radiazione / UV
              </span>
              <span className="text-base font-bold font-mono text-neutral-100 mt-1">
                {live.solarRadiation} <span className="text-xs font-normal text-neutral-400">W/m²</span>
              </span>
              <span className="text-[10px] text-yellow-400 mt-0.5">
                Indice UV: {live.uvIndex} • UR: {live.humidity}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs for Lineameteo Archive View */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('table')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'table'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Archivio Mensile Annuale
          </button>

          <button
            onClick={() => setViewMode('normals')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'normals'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Medie Climatiche & Estremi
          </button>

          <button
            onClick={() => setViewMode('technical')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'technical'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            Scheda Tecnica Stazione
          </button>
        </div>

        {viewMode === 'table' && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-400 font-medium">Anno:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-100 font-medium focus:outline-none focus:border-blue-500"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <button
              onClick={exportYearToCSV}
              className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium flex items-center gap-1.5 border border-neutral-700 transition-colors"
              title="Esporta in CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              Esporta CSV
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: Yearly Month Table */}
      {viewMode === 'table' && (
        <div className="space-y-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-lg">
            <div className="p-4 sm:p-5 border-b border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                  Dati Mensili Stazione Celico - Anno {selectedYear}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Valori medi, estremi termici e precipitazioni cumulate per ciascun mese
                </p>
              </div>

              {/* Year Summary Badge */}
              {yearlySummaries.find((s) => s.year === selectedYear) && (
                <div className="flex items-center gap-3 bg-neutral-950 px-3.5 py-2 rounded-xl border border-neutral-800 text-xs font-mono">
                  <span>
                    Pioggia Tot:{' '}
                    <strong className="text-cyan-400">
                      {yearlySummaries.find((s) => s.year === selectedYear)?.totalRain.toFixed(1)} mm
                    </strong>
                  </span>
                  <span className="text-neutral-700">|</span>
                  <span>
                    Temp Media:{' '}
                    <strong className="text-amber-400">
                      {yearlySummaries.find((s) => s.year === selectedYear)?.avgTemp.toFixed(1)}°C
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-950/80 border-b border-neutral-800 text-neutral-400 font-semibold uppercase tracking-wider">
                    <th className="p-3">Mese</th>
                    <th className="p-3 text-right">Temp Media</th>
                    <th className="p-3 text-right">Anomalia vs Normale</th>
                    <th className="p-3 text-right">Minima Assoluta</th>
                    <th className="p-3 text-right">Media Minime</th>
                    <th className="p-3 text-right">Media Massime</th>
                    <th className="p-3 text-right">Massima Assoluta</th>
                    <th className="p-3 text-right">Vento Medio</th>
                    <th className="p-3 text-right">Raffica Max</th>
                    <th className="p-3 text-right">Pioggia (mm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60 font-mono">
                  {filteredMonths.map((m) => {
                    const norm = normals.find((n) => n.month === m.month);
                    const anomaly = norm ? Number((m.avgTemp - norm.avgTemp).toFixed(1)) : 0;
                    const isPositive = anomaly >= 0;

                    return (
                      <tr key={m.month} className="hover:bg-neutral-800/40 transition-colors">
                        <td className="p-3 font-sans font-bold text-neutral-200">
                          {getMonthName(m.month)}
                        </td>
                        <td className="p-3 text-right font-bold text-neutral-100">
                          {m.avgTemp.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                              isPositive
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            }`}
                          >
                            {isPositive ? '+' : ''}
                            {anomaly}°C
                          </span>
                        </td>
                        <td className="p-3 text-right text-cyan-300">
                          {m.minMin.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right text-neutral-300">
                          {m.medMin.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right text-neutral-300">
                          {m.medMax.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right text-rose-400 font-bold">
                          {m.maxMax.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right text-neutral-300">
                          {m.windMed.toFixed(1)} km/h
                        </td>
                        <td className="p-3 text-right text-amber-300">
                          {m.windGust.toFixed(1)} km/h
                        </td>
                        <td className="p-3 text-right font-bold text-cyan-400">
                          {m.rain.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: Climatic Normals */}
      {viewMode === 'normals' && (
        <div className="space-y-6">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-lg p-5">
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              Medie Climatiche Mensili ed Estremi Assoluti (Celico 820m)
            </h3>
            <p className="text-xs text-neutral-400 mt-1 mb-4">
              Calcolate dall&apos;archivio storico ufficiale decennale. Costituiscono il riferimento climatologico per la Presila Cosentina.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-950/80 border-b border-neutral-800 text-neutral-400 font-semibold uppercase tracking-wider">
                    <th className="p-3">Mese</th>
                    <th className="p-3 text-right">Temp Media</th>
                    <th className="p-3 text-right">Media Minime</th>
                    <th className="p-3 text-right">Media Massime</th>
                    <th className="p-3 text-right">Minima Assoluta Storica</th>
                    <th className="p-3 text-right">Massima Assoluta Storica</th>
                    <th className="p-3 text-right">Precipitazione Media</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60 font-mono">
                  {normals.map((norm) => (
                    <tr key={norm.month} className="hover:bg-neutral-800/40 transition-colors">
                      <td className="p-3 font-sans font-bold text-neutral-200">{norm.monthName}</td>
                      <td className="p-3 text-right font-bold text-amber-300">
                        {norm.avgTemp.toFixed(1)}°C
                      </td>
                      <td className="p-3 text-right text-blue-300">{norm.avgMin.toFixed(1)}°C</td>
                      <td className="p-3 text-right text-rose-300">{norm.avgMax.toFixed(1)}°C</td>
                      <td className="p-3 text-right text-cyan-400 font-bold">
                        {norm.absMin.toFixed(1)}°C
                      </td>
                      <td className="p-3 text-right text-red-400 font-bold">
                        {norm.absMax.toFixed(1)}°C
                      </td>
                      <td className="p-3 text-right font-bold text-cyan-300">
                        {norm.avgRain.toFixed(1)} mm
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Annual Overview Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
              <span className="text-xs text-neutral-400 font-medium">Record Freddo Assoluto</span>
              <div className="text-2xl font-bold font-mono text-cyan-400 mt-2">-7.5°C</div>
              <p className="text-xs text-neutral-500 mt-1">Registrato a Gennaio durante ondata gelida siberiana</p>
            </div>
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
              <span className="text-xs text-neutral-400 font-medium">Record Caldo Assoluto</span>
              <div className="text-2xl font-bold font-mono text-red-400 mt-2">+36.7°C</div>
              <p className="text-xs text-neutral-500 mt-1">Registrato ad Agosto durante risalita sub-tropicale</p>
            </div>
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
              <span className="text-xs text-neutral-400 font-medium">Picco Pioggia Storico & Media</span>
              <div className="text-2xl font-bold font-mono text-blue-400 mt-2">367.7 mm</div>
              <p className="text-xs text-neutral-400 mt-1">Record mensile: Febbraio 2026 (Media clima Feb: 159.7 mm)</p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: Technical Details */}
      {viewMode === 'technical' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-400" />
              Caratteristiche Tecniche Stazione Celico (820 m)
            </h3>
            <div className="space-y-3 text-xs divide-y divide-neutral-800">
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Modello Stazione:</span>
                <span className="font-semibold text-neutral-200">{station.model}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Schermo Solare:</span>
                <span className="font-semibold text-neutral-200">{station.solarShield}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Installazione:</span>
                <span className="font-semibold text-neutral-200">{station.installationType}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Ubicazione:</span>
                <span className="font-semibold text-neutral-200">{station.locationType}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Altitudine:</span>
                <span className="font-semibold text-amber-400">{station.elevation} m s.l.m.</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Coordinate GPS:</span>
                <span className="font-mono text-neutral-300">
                  {station.latitude.toFixed(6)}, {station.longitude.toFixed(6)}
                </span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Rating Anno Rete:</span>
                <span className="font-bold text-emerald-400">{station.ratingYear}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-400">Rating Mese:</span>
                <span className="font-bold text-emerald-400">{station.ratingMonth}</span>
              </div>
            </div>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              <Mountain className="w-4 h-4 text-emerald-400" />
              Inquadramento Geografico & Microclimatico
            </h3>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Celico sorge a <strong>820 metri di altitudine</strong> sui primi rilievi della dorsale montuosa della Sila Grande (Presila Cosentina), dominando la valle del fiume Crati e la conca di Cosenza.
            </p>
            <div className="space-y-2 text-xs text-neutral-400">
              <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800">
                <strong className="text-neutral-200 block mb-1">Effetto Stau Presilano:</strong>
                Le perturbazioni atlantiche e tirreniche risalgono dal mar Tirreno e dalla foce del Crati, provocando un intenso sollevamento orografico che genera frequenti precipitazioni abbondanti (specie tra autunno e inizio primavera).
              </div>
              <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800">
                <strong className="text-neutral-200 block mb-1">Inversione Termica Notturna:</strong>
                Nelle notti serene e stabili invernali, il fondovalle di Cosenza (240m) accumula aria fredda stagnante, mentre Celico a 820m beneficia spesso di aria più asciutta e temperata al di sopra dello strato di inversione.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
