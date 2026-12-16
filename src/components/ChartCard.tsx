import React, { useState } from 'react';
import { Download, Image as ImageIcon, Check, Loader2 } from 'lucide-react';
import { downloadChartAsPng, downloadChartAsSvg } from '../utils/chartExport';

interface ChartCardProps {
  id: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  filename?: string;
  extraControls?: React.ReactNode;
  children: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  id,
  title,
  subtitle,
  icon,
  filename,
  extraControls,
  children
}) => {
  const [downloading, setDownloading] = useState<'png' | 'svg' | null>(null);
  const [success, setSuccess] = useState<'png' | 'svg' | null>(null);

  const baseFilename = filename || title.replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleDownloadPng = async () => {
    try {
      setDownloading('png');
      await downloadChartAsPng(id, `${baseFilename}.png`);
      setSuccess('png');
      setTimeout(() => setSuccess(null), 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadSvg = async () => {
    try {
      setDownloading('svg');
      await downloadChartAsSvg(id, `${baseFilename}.svg`);
      setSuccess('svg');
      setTimeout(() => setSuccess(null), 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div
      id={id}
      className="p-4 sm:p-5 rounded-xl bg-neutral-900/70 border border-neutral-800 shadow-sm transition-all relative group"
    >
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-neutral-200 flex items-center gap-2">
            {icon}
            <span>{title}</span>
          </h3>
          {subtitle && (
            <p className="text-xs text-neutral-400 mt-0.5 max-w-3xl">
              {subtitle}
            </p>
          )}
        </div>

        {/* Action buttons (excluded from image export via 'no-export' class) */}
        <div className="no-export flex items-center gap-2 shrink-0">
          {extraControls}

          <div className="flex items-center gap-1 bg-neutral-950/80 border border-neutral-800 rounded-lg p-0.5 text-xs">
            <button
              onClick={handleDownloadPng}
              disabled={downloading !== null}
              title="Scarica questo grafico come immagine PNG ad alta risoluzione"
              className="px-2.5 py-1 rounded-md text-neutral-300 hover:text-white hover:bg-neutral-800/80 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {downloading === 'png' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
              ) : success === 'png' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
              )}
              <span className="text-[11px] font-medium">PNG</span>
            </button>

            <button
              onClick={handleDownloadSvg}
              disabled={downloading !== null}
              title="Scarica questo grafico in formato vettoriale SVG scalabile"
              className="px-2 py-1 rounded-md text-neutral-300 hover:text-white hover:bg-neutral-800/80 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {downloading === 'svg' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : success === 'svg' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Download className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="text-[11px] font-medium">SVG</span>
            </button>
          </div>
        </div>
      </div>

      {/* Chart body */}
      <div>{children}</div>
    </div>
  );
};
