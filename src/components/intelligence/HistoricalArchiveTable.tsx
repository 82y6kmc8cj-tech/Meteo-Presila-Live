import React, { useState, useMemo } from 'react';
import { HistoricalArchiveEntry } from '../../types/intelligenceFeed';
import { Database, Download, Search, Filter, History, Calendar } from 'lucide-react';
import { exportHistoricalArchiveCsv } from '../../services/intelligenceFeedService';

interface HistoricalArchiveTableProps {
  archive: HistoricalArchiveEntry[];
}

export const HistoricalArchiveTable: React.FC<HistoricalArchiveTableProps> = ({ archive }) => {
  const [selectedDate, setSelectedDate] = useState<string>('tutte');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const uniqueDates = useMemo(() => {
    const dates = Array.from(new Set(archive.map((a) => a.date)));
    return dates.sort((a, b) => b.localeCompare(a));
  }, [archive]);

  const filteredEntries = useMemo(() => {
    return archive.filter((entry) => {
      const matchDate = selectedDate === 'tutte' || entry.date === selectedDate;
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        entry.theme.toLowerCase().includes(q) ||
        entry.signal.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        entry.noveltyNote.toLowerCase().includes(q);
      return matchDate && matchQuery;
    });
  }, [archive, selectedDate, searchQuery]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'nuovo':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
            🟢 NUOVO SEGNALE
          </span>
        );
      case 'conferma':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
            🟡 CONFERMA
          </span>
        );
      case 'cambiamento':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap">
            🔴 CAMBIAMENTO
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30 whitespace-nowrap">
            🔵 INVARIATO
          </span>
        );
    }
  };

  return (
    <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl overflow-hidden shadow-xl space-y-0">
      {/* Header bar */}
      <div className="p-4 sm:p-5 border-b border-neutral-800/80 bg-neutral-950/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-neutral-100 text-base flex items-center gap-2">
              Archivio Storico Giornaliero Monitoraggio
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {archive.length} Record Registrati
              </span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Ricostruzione dinamica dell’evoluzione delle previsioni nel tempo (Data, Tema, Segnale, Stato, Fonte, Variazione).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => exportHistoricalArchiveCsv(filteredEntries)}
            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-neutral-700 cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Esporta CSV Database</span>
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="p-3 sm:p-4 bg-neutral-900/60 border-b border-neutral-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-medium text-neutral-400 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-neutral-500" /> Data:
          </span>
          <select
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400"
          >
            <option value="tutte">Tutte le date registrate</option>
            {uniqueDates.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cerca nell'archivio storico..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-neutral-800 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
        </div>
      </div>

      {/* Database table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-neutral-950/80 text-neutral-400 text-[11px] uppercase tracking-wider border-b border-neutral-800 font-semibold">
            <tr>
              <th className="py-3 px-4">Data</th>
              <th className="py-3 px-3">Tema</th>
              <th className="py-3 px-4">Segnale Rilevato</th>
              <th className="py-3 px-3">Stato</th>
              <th className="py-3 px-4">Fonte Ufficiale</th>
              <th className="py-3 px-4">Variazione / Novità Rispetto a Ieri</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/60 font-normal">
            {filteredEntries.map((entry) => (
              <tr key={entry.id} className="hover:bg-neutral-800/40 transition-colors">
                <td className="py-3.5 px-4 font-mono font-semibold text-neutral-200 whitespace-nowrap">
                  {entry.date}
                </td>
                <td className="py-3.5 px-3 font-medium text-neutral-300 whitespace-nowrap">
                  <span className="px-2 py-0.5 rounded bg-neutral-800 border border-neutral-700/60 text-[11px]">
                    {entry.theme}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-neutral-200 font-medium min-w-[220px]">
                  {entry.signal}
                </td>
                <td className="py-3.5 px-3 whitespace-nowrap">
                  {getStatusBadge(entry.status)}
                </td>
                <td className="py-3.5 px-4 text-neutral-300 text-xs min-w-[160px]">
                  {entry.source}
                </td>
                <td className="py-3.5 px-4 text-xs text-neutral-400 min-w-[260px] leading-relaxed">
                  {entry.noveltyNote}
                </td>
              </tr>
            ))}
            {filteredEntries.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-neutral-500">
                  Nessun record trovato per i filtri selezionati.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
