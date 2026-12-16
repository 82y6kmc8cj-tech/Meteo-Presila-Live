import React, { useState, useMemo } from 'react';
import { WeatherRecord } from '../types';
import { Search, Filter, ShieldCheck, ChevronLeft, ChevronRight, FileSpreadsheet, Download } from 'lucide-react';
import { exportToExcel, exportToCSV } from '../utils/exportExcel';

interface DataTableProps {
  records: WeatherRecord[];
}

export const DataTable: React.FC<DataTableProps> = ({ records }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [specialFilter, setSpecialFilter] = useState<'all' | 'corrected' | 'frost' | 'hot' | 'rainy' | 'heavyRain'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const months = [
    { value: '1', label: 'Gennaio' },
    { value: '2', label: 'Febbraio' },
    { value: '3', label: 'Marzo' },
    { value: '4', label: 'Aprile' },
    { value: '5', label: 'Maggio' },
    { value: '6', label: 'Giugno' },
    { value: '7', label: 'Luglio' },
    { value: '8', label: 'Agosto' },
    { value: '9', label: 'Settembre' },
    { value: '10', label: 'Ottobre' },
    { value: '11', label: 'Novembre' },
    { value: '12', label: 'Dicembre' }
  ];

  // Filtering
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      // Search term
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesDate = r.date.includes(term);
        const matchesMonth = r.monthName.toLowerCase().includes(term);
        const matchesNote = (r.correctionNote || '').toLowerCase().includes(term);
        if (!matchesDate && !matchesMonth && !matchesNote) return false;
      }

      // Year filter
      if (selectedYear !== 'all' && r.year !== Number(selectedYear)) {
        return false;
      }

      // Month filter
      if (selectedMonth !== 'all' && r.month !== Number(selectedMonth)) {
        return false;
      }

      // Special conditions
      if (specialFilter === 'corrected' && !r.isCorrected) return false;
      if (specialFilter === 'frost' && r.tMin >= 0) return false;
      if (specialFilter === 'hot' && r.tMax < 30) return false;
      if (specialFilter === 'rainy' && r.rain < 1.0) return false;
      if (specialFilter === 'heavyRain' && r.rain < 20.0) return false;

      return true;
    });
  }, [records, searchTerm, selectedYear, selectedMonth, specialFilter]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Reset page when filter changes
  const handleFilterChange = (setter: (v: any) => void, val: any) => {
    setter(val);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="p-4 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cerca per data (es. 2023-07-24, Luglio)..."
              value={searchTerm}
              onChange={e => handleFilterChange(setSearchTerm, e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-neutral-200 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Quick export of filtered records */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportToExcel(filteredRecords, `Casole_Bruzio_Filtrato_${filteredRecords.length}_righe.xlsx`)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-600/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Esporta Vista ({filteredRecords.length}) in Excel</span>
            </button>
            <button
              onClick={() => exportToCSV(filteredRecords, `Casole_Bruzio_Filtrato_${filteredRecords.length}_righe.csv`, true)}
              className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-800/80 text-xs">
          <div className="flex items-center gap-1.5 text-neutral-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtra:</span>
          </div>

          {/* Year select */}
          <select
            value={selectedYear}
            onChange={e => handleFilterChange(setSelectedYear, e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tutti gli Anni (2021-2026)</option>
            <option value="2021">Anno 2021</option>
            <option value="2022">Anno 2022</option>
            <option value="2023">Anno 2023</option>
            <option value="2024">Anno 2024</option>
            <option value="2025">Anno 2025</option>
            <option value="2026">Anno 2026</option>
          </select>

          {/* Month select */}
          <select
            value={selectedMonth}
            onChange={e => handleFilterChange(setSelectedMonth, e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tutti i Mesi</option>
            {months.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>

          {/* Condition select */}
          <select
            value={specialFilter}
            onChange={e => handleFilterChange(setSpecialFilter, e.target.value as any)}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tutte le Condizioni</option>
            <option value="corrected">Solo Errori Corretti</option>
            <option value="frost">Giorni di Gelo (T Min &lt; 0°C)</option>
            <option value="hot">Giorni Caldi (T Max ≥ 30°C)</option>
            <option value="rainy">Giorni con Pioggia (≥ 1 mm)</option>
            <option value="heavyRain">Pioggia Intensa (≥ 20 mm)</option>
          </select>

          <span className="text-neutral-500 ml-auto font-mono">
            {filteredRecords.length} di {records.length} giorni
          </span>
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-neutral-900 border-b border-neutral-800 text-neutral-400 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3 text-right">T Media</th>
                <th className="py-2.5 px-3 text-right">T Min</th>
                <th className="py-2.5 px-3 text-right">T Max</th>
                <th className="py-2.5 px-3 text-right">Escursione</th>
                <th className="py-2.5 px-3 text-right">Pressione</th>
                <th className="py-2.5 px-3 text-right">Vento</th>
                <th className="py-2.5 px-3 text-right">Raffica</th>
                <th className="py-2.5 px-3 text-right">Pioggia</th>
                <th className="py-2.5 px-3 text-center">Stato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-mono">
              {paginatedRecords.map(r => (
                <tr
                  key={r.date}
                  className={`hover:bg-neutral-800/40 transition-colors ${
                    r.isCorrected ? 'bg-amber-950/20' : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-sans font-medium text-neutral-200">
                    <div className="flex items-center gap-2">
                      <span>{r.date}</span>
                      <span className="text-[10px] text-neutral-400 font-normal">
                        ({r.monthName.substring(0, 3)})
                      </span>
                    </div>
                  </td>

                  {/* T Media */}
                  <td className="py-2.5 px-3 text-right">
                    {r.tMedia !== null && r.tMedia !== undefined ? (
                      <div>
                        <span className="text-amber-400 font-semibold">{r.tMedia.toFixed(1)}°C</span>
                        {r.tMediaMethod && (
                          <span className="block text-[9px] text-slate-400 font-mono tracking-tighter" title={r.tMediaMethodDescription || (r.tMediaMethod === 'lineameteo_official' ? 'Dato ufficiale' : 'Media 24h reali')}>
                            {r.tMediaMethod === 'lineameteo_official' ? 'Ufficiale' : '24h Reali'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500 font-mono text-xs font-semibold">N/D</span>
                    )}
                    {r.isCorrected && r.rawRecord?.tMedia !== undefined && (
                      <span className="block text-[10px] text-rose-400 line-through">
                        raw: {r.rawRecord.tMedia}°
                      </span>
                    )}
                  </td>

                  {/* T Min */}
                  <td className="py-2.5 px-3 text-right">
                    <span className={r.tMin < 0 ? 'text-sky-400 font-bold' : 'text-cyan-400'}>
                      {r.tMin}°C
                    </span>
                    {r.rawRecord?.tMin !== undefined && (
                      <span className="block text-[10px] text-rose-400 line-through">
                        raw: {r.rawRecord.tMin}°
                      </span>
                    )}
                  </td>

                  {/* T Max */}
                  <td className="py-2.5 px-3 text-right">
                    <span className={r.tMax >= 35 ? 'text-rose-400 font-bold' : r.tMax >= 30 ? 'text-amber-500 font-semibold' : 'text-neutral-300'}>
                      {r.tMax}°C
                    </span>
                  </td>

                  {/* Escursione */}
                  <td className="py-2.5 px-3 text-right text-neutral-400">
                    {r.thermalRange}°C
                  </td>

                  {/* Pressione */}
                  <td className="py-2.5 px-3 text-right text-neutral-300">
                    {r.pressure} hPa
                  </td>

                  {/* Vento */}
                  <td className="py-2.5 px-3 text-right text-neutral-400">
                    {r.wind} km/h
                  </td>

                  {/* Raffica */}
                  <td className="py-2.5 px-3 text-right text-neutral-400">
                    {r.windGust} km/h
                  </td>

                  {/* Pioggia */}
                  <td className="py-2.5 px-3 text-right">
                    <span className={r.rain >= 20 ? 'text-blue-300 font-bold' : r.rain > 0 ? 'text-blue-400 font-semibold' : 'text-neutral-500'}>
                      {r.rain} mm
                    </span>
                  </td>

                  {/* Stato Correzione */}
                  <td className="py-2.5 px-3 text-center font-sans">
                    {r.isCorrected ? (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        title={r.correctionNote}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        Corretto
                      </span>
                    ) : (
                      <span className="text-[10px] text-neutral-400">Ok</span>
                    )}
                  </td>
                </tr>
              ))}
              {paginatedRecords.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-neutral-400 font-sans">
                    Nessun dato corrispondente ai filtri selezionati.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-neutral-900 border-t border-neutral-800 text-xs">
          <div className="flex items-center gap-2 text-neutral-400">
            <span>Righe per pagina:</span>
            <select
              value={pageSize}
              onChange={e => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-neutral-300"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-neutral-400 font-mono">
              Pagina {currentPage} di {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
