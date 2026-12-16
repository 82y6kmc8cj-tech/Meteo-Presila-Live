import {
  IntelligenceFeedPayload,
  IntelligenceItem,
  FeedTheme,
  FeedClassification,
  SignalStatus,
  TimeHorizon
} from '../types/intelligenceFeed';
import { generateDynamicIntelligenceFeed } from './dynamicIntelligenceFeedGenerator';

const LOCAL_STORAGE_FEED_KEY = 'presila_meteo_intelligence_feed_v3';
const LOCAL_STORAGE_LAST_SCAN_KEY = 'presila_meteo_last_scan_time_v3';

export async function fetchIntelligenceFeed(
  forceFresh = false,
  liveCelico?: any,
  liveCasole?: any,
  openMeteoLive?: any
): Promise<IntelligenceFeedPayload> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const cacheKey = `${LOCAL_STORAGE_FEED_KEY}_${todayIso}`;

  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('presila_meteo_intelligence_feed') && (forceFresh || !k.endsWith(todayIso))) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }

  if (!forceFresh) {
    try {
      const lastScanTimeStr = localStorage.getItem(LOCAL_STORAGE_LAST_SCAN_KEY);
      const lastScanTime = lastScanTimeStr ? Number(lastScanTimeStr) : 0;
      const isRecent = (Date.now() - lastScanTime) < 60000;

      if (isRecent) {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.scanMetadata && parsed.scanMetadata.lastScanTimestamp?.startsWith(todayIso) && Array.isArray(parsed.items)) {
            return parsed;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetch('/api/intelligence-feed/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' },
      body: JSON.stringify({
        scanTimestamp: new Date().toISOString(),
        force: forceFresh,
        liveCelico,
        liveCasole,
        openMeteoLive
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.scanMetadata && Array.isArray(data.items)) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
          localStorage.setItem(LOCAL_STORAGE_LAST_SCAN_KEY, Date.now().toString());
        } catch {
          // ignore
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('Endpoint /api/intelligence-feed/scan non raggiungibile, tentativo con GET:', err);
    try {
      const url = `/api/intelligence-feed?_t=${Date.now()}&timestamp=${Date.now()}${forceFresh ? '&force=true' : ''}`;
      const resGet = await fetch(url, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
      });
      if (resGet.ok) {
        const data = await resGet.json();
        if (data && data.scanMetadata && Array.isArray(data.items)) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(data));
            localStorage.setItem(LOCAL_STORAGE_LAST_SCAN_KEY, Date.now().toString());
          } catch {
            // ignore
          }
          return data;
        }
      }
    } catch {
      // ignore
    }
  }

  const dynamicPayload = generateDynamicIntelligenceFeed({
    baseDate: new Date(),
    liveCelico,
    liveCasole,
    openMeteoLive
  });

  try {
    localStorage.setItem(cacheKey, JSON.stringify(dynamicPayload));
    localStorage.setItem(LOCAL_STORAGE_LAST_SCAN_KEY, Date.now().toString());
  } catch {
    // ignore
  }

  return dynamicPayload;
}

export async function executeDailyWebIntelligenceScan(
  liveCelico?: any,
  liveCasole?: any,
  openMeteoLive?: any
): Promise<IntelligenceFeedPayload> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const cacheKey = `${LOCAL_STORAGE_FEED_KEY}_${todayIso}`;

  try {
    const res = await fetch('/api/intelligence-feed/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' },
      body: JSON.stringify({
        scanTimestamp: new Date().toISOString(),
        force: true,
        liveCelico,
        liveCasole,
        openMeteoLive
      })
    });
    if (res.ok) {
      const freshData = await res.json();
      if (freshData && freshData.scanMetadata && Array.isArray(freshData.items)) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(freshData));
          localStorage.setItem(LOCAL_STORAGE_LAST_SCAN_KEY, Date.now().toString());
        } catch {
          // ignore
        }
        return freshData;
      }
    }
  } catch (err) {
    console.warn('Scansione server non disponibile, fallback su generazione locale real-time:', err);
  }

  const updatedPayload = generateDynamicIntelligenceFeed({
    baseDate: new Date(),
    liveCelico,
    liveCasole,
    openMeteoLive
  });

  try {
    localStorage.setItem(cacheKey, JSON.stringify(updatedPayload));
    localStorage.setItem(LOCAL_STORAGE_LAST_SCAN_KEY, Date.now().toString());
  } catch {
    // ignore
  }

  return updatedPayload;
}

export function filterFeedByTheme(items: IntelligenceItem[], theme: FeedTheme | 'tutti'): IntelligenceItem[] {
  if (theme === 'tutti') return items;
  return items.filter(item => item.theme === theme);
}

export function filterFeedByClassification(
  items: IntelligenceItem[],
  classification: FeedClassification | 'tutte'
): IntelligenceItem[] {
  if (classification === 'tutte') return items;
  return items.filter(item => item.classification === classification);
}

export function filterFeedByStatus(items: IntelligenceItem[], status: SignalStatus | 'tutti'): IntelligenceItem[] {
  if (status === 'tutti') return items;
  return items.filter(item => item.signalStatus === status);
}

export function searchIntelligenceFeed(items: IntelligenceItem[], query: string): IntelligenceItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    item =>
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      item.tags.some(t => t.toLowerCase().includes(q))
  );
}

export function formatDailyFeedForSharing(feed: IntelligenceFeedPayload): string {
  const p = feed.presilaSynthesis;
  let text = `🌦️ METEO PRESILA LIVE - INTELLIGENCE REPORT\n`;
  text += `📅 ${p.date}\n\n`;
  text += `🎯 QUADRO STRATEGICO:\n`;
  if (p.fourQuestions) {
    text += `1. ULTIME 24H: ${p.fourQuestions.last24Hours}\n`;
    text += `2. COSA È CAMBIATO: ${p.fourQuestions.whatChangedVsYesterday}\n`;
    text += `3. ATMOSFERA CALABRIA: ${p.fourQuestions.atmosphereCalabriaPresila}\n`;
    text += `4. FOCUS CLIMATICO: ${p.fourQuestions.seasonalSignals}\n`;
  }
  text += `\n📊 DIAGNOSI PRESILA (Celico 820m & Casole 671m):\n${p.cascade.presilaAndCelico}\n`;
  text += `\nConsulta il feed in tempo reale su Meteo Presila Live!`;
  return text;
}

export function exportHistoricalArchiveCsv(entries: any[]): void {
  if (!entries || entries.length === 0) return;
  const headers = ['Data', 'Tema', 'Segnale', 'Stato Segnale', 'Fonte Primaria', 'Note Variazione'];
  const rows = entries.map(e => [
    `"${e.date || ''}"`,
    `"${(e.theme || '').replace(/"/g, '""')}"`,
    `"${(e.signal || '').replace(/"/g, '""')}"`,
    `"${(e.status || '').replace(/"/g, '""')}"`,
    `"${(e.source || '').replace(/"/g, '""')}"`,
    `"${(e.noveltyNote || '').replace(/"/g, '""')}"`
  ]);
  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `intelligence_archive_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
