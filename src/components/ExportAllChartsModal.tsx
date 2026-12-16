import React, { useState } from 'react';
import {
  Download,
  FolderArchive,
  X,
  FileImage,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  Sparkles,
  BarChart3,
  Calendar,
  CloudSun
} from 'lucide-react';
import { downloadAllChartsAsZip, downloadChartAsPng, downloadChartAsSvg } from '../utils/chartExport';

interface ExportAllChartsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchTab?: (tab: string) => void;
}

interface ChartItemMeta {
  id: string;
  name: string;
  title: string;
  tab: 'yearly' | 'multiyear' | 'seasonal';
  tabName: string;
  category: string;
}

export const ALL_CHARTS_REGISTRY: ChartItemMeta[] = [
  // Grafici Annuali
  {
    id: 'chart-yearly-temperature',
    name: '01_Casole_Bruzio_Andamento_Temperature_Annuale',
    title: 'Andamento Temperature Annuali (Max, Media, Min)',
    tab: 'yearly',
    tabName: 'Grafici Annuali',
    category: 'Termico'
  },
  {
    id: 'chart-yearly-precipitation',
    name: '02_Casole_Bruzio_Precipitazioni_e_Accumulo_Annuale',
    title: 'Precipitazioni Giornaliere e Accumulo Cumulativo Annuo',
    tab: 'yearly',
    tabName: 'Grafici Annuali',
    category: 'Pluviometrico'
  },
  {
    id: 'chart-yearly-climogram',
    name: '03_Casole_Bruzio_Climogramma_Walter_Lieth',
    title: 'Climogramma Mensile Walter-Lieth (Termo-Pluviometrico)',
    tab: 'yearly',
    tabName: 'Grafici Annuali',
    category: 'Climatico'
  },

  // Confronto Multianno
  {
    id: 'chart-multiyear-curve',
    name: '04_Casole_Bruzio_Confronto_Curva_Multianno_2021_2026',
    title: 'Sovrapposizione Curva Multianno (2021-2026)',
    tab: 'multiyear',
    tabName: 'Confronto Multianno',
    category: 'Comparativo'
  },
  {
    id: 'chart-multiyear-avg-temp',
    name: '05_Casole_Bruzio_Confronto_T_Media_Annuale',
    title: 'Confronto Bar Chart Temperature Medie Annuali',
    tab: 'multiyear',
    tabName: 'Confronto Multianno',
    category: 'Termico'
  },
  {
    id: 'chart-multiyear-rain',
    name: '06_Casole_Bruzio_Confronto_Precipitazioni_Annue',
    title: 'Confronto Bar Chart Precipitazioni Totali Annue',
    tab: 'multiyear',
    tabName: 'Confronto Multianno',
    category: 'Pluviometrico'
  },

  // Analisi Stagionale
  {
    id: 'chart-seasonal-temp-trend',
    name: '07_Casole_Bruzio_Trend_Temperature_Stagionali',
    title: 'Trend Temperature per Stagione Meteorologica (2021-2026)',
    tab: 'seasonal',
    tabName: 'Analisi Stagionale',
    category: 'Stagionale'
  },
  {
    id: 'chart-seasonal-rain-trend',
    name: '08_Casole_Bruzio_Precipitazioni_Stagionali_2021_2026',
    title: 'Precipitazioni per Stagione Meteorologica (Inverno, Primavera, Estate, Autunno)',
    tab: 'seasonal',
    tabName: 'Analisi Stagionale',
    category: 'Stagionale'
  },
  {
    id: 'chart-seasonal-climatology-temp',
    name: '09_Casole_Bruzio_Profilo_Climatologico_Termico',
    title: 'Profilo Climatologico Medio: Temperature Stagionali',
    tab: 'seasonal',
    tabName: 'Analisi Stagionale',
    category: 'Climatologico'
  },
  {
    id: 'chart-seasonal-climatology-rain',
    name: '10_Casole_Bruzio_Profilo_Climatologico_Pioggia',
    title: 'Profilo Climatologico Medio: Apporto Idrico e Giorni di Pioggia',
    tab: 'seasonal',
    tabName: 'Analisi Stagionale',
    category: 'Climatologico'
  }
];

export const ExportAllChartsModal: React.FC<ExportAllChartsModalProps> = ({
  isOpen,
  onClose,
  onSwitchTab
}) => {
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; title: string } | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadAllZip = async () => {
    setIsExportingZip(true);
    setExportError(null);
    setExportSuccess(false);

    try {
      // Find all chart elements currently available or registered
      const availableCharts = ALL_CHARTS_REGISTRY.map(c => ({
        id: c.id,
        name: c.name,
        title: c.title
      }));

      await downloadAllChartsAsZip(
        availableCharts,
        'Grafici_Meteo_Casole_Bruzio_2021_2026.zip',
        (current, total, title) => {
          setProgress({ current, total, title });
        }
      );

      setExportSuccess(true);
      setTimeout(() => {
        setIsExportingZip(false);
        setProgress(null);
      }, 1500);
    } catch (err: any) {
      console.error('Errore export ZIP:', err);
      setExportError(err?.message || 'Errore durante la generazione dell archivio ZIP.');
      setIsExportingZip(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                Esporta e Scarica Tutti i Grafici
                <span className="text-xs font-mono font-normal px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  {ALL_CHARTS_REGISTRY.length} Grafici
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Stazione Casole Bruzio (2021 - 2026) • Formati PNG ad alta definizione (2x) o vettoriali SVG
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white p-2 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Main Action Banner: ZIP Download */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-blue-950/40 to-indigo-950/30 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-blue-300">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Archivio Completo ZIP (1-Click)</span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed max-w-md">
                Scarica tutti i grafici elaborati della stazione (temperature annuali, precipitazioni, climogrammi Walter-Lieth, confronto multianno e analisi stagionale) in un unico file compresso.
              </p>
            </div>

            <button
              onClick={handleDownloadAllZip}
              disabled={isExportingZip}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition-all cursor-pointer shrink-0"
            >
              {isExportingZip ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Generazione in corso...</span>
                </>
              ) : exportSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>File ZIP Scaricato!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Scarica Tutti in ZIP</span>
                </>
              )}
            </button>
          </div>

          {/* Progress Indicator if active */}
          {progress && (
            <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-neutral-300">
                <span className="font-semibold text-blue-400">
                  Cattura grafici ad alta risoluzione: {progress.current} di {progress.total}
                </span>
                <span className="font-mono text-neutral-400">
                  {Math.round((progress.current / progress.total) * 100)}%
                </span>
              </div>
              <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-blue-500 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              <div className="text-[11px] text-neutral-400 truncate">
                Elaborazione: <strong className="text-neutral-200">{progress.title}</strong>
              </div>
            </div>
          )}

          {exportError && (
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          {/* List of individual charts with direct download */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                Elenco Singoli Grafici Disponibili ({ALL_CHARTS_REGISTRY.length})
              </h3>
              <span className="text-[11px] text-neutral-500">Puoi anche scaricarli singolarmente</span>
            </div>

            <div className="divide-y divide-neutral-800/80 rounded-xl bg-neutral-950/60 border border-neutral-800 overflow-hidden text-xs">
              {ALL_CHARTS_REGISTRY.map((chart) => (
                <div
                  key={chart.id}
                  className="p-3 flex items-center justify-between gap-3 hover:bg-neutral-800/30 transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-200 truncate">{chart.title}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 shrink-0 font-medium">
                        {chart.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
                      <span>Sezione:</span>
                      <button
                        onClick={() => {
                          if (onSwitchTab) onSwitchTab(chart.tab);
                          onClose();
                        }}
                        className="text-blue-400 hover:underline cursor-pointer"
                      >
                        {chart.tabName}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => downloadChartAsPng(chart.id, chart.name)}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      title="Scarica immagine PNG ad alta risoluzione"
                    >
                      <FileImage className="w-3 h-3 text-blue-400" />
                      <span>PNG</span>
                    </button>
                    <button
                      onClick={() => downloadChartAsSvg(chart.id, chart.name)}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      title="Scarica file vettoriale SVG"
                    >
                      <Download className="w-3 h-3 text-neutral-400" />
                      <span>SVG</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-neutral-800 bg-neutral-950/40 flex items-center justify-between text-xs text-neutral-400">
          <span>Tutti i grafici includono filtri anti-interferenza visiva e sfondo calibrato #171717</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
