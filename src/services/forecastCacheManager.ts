/**
 * GESTORE INVALIDAZIONE CACHE E VALIDITÀ TEMPORALE PREVISIONI PWA
 *
 * Assicura che le previsioni meteo e i bollettini memorizzati nel client (localStorage / cache)
 * non rimangano ancorati a date pregresse (es. giorni precedenti) dopo un cambio di data
 * o quando l'utente riprende la PWA dallo stato di background/sospensione dello smartphone.
 */

export const STORAGE_KEYS_TO_MONITOR = [
  'meteo_presila_tomorrow_forecast_v2',
  'meteo_casole_celico_morning_bulletin',
  'meteo_presila_morning_bulletin_alerts',
  'meteo_bulletin_morning_v1',
  'meteo_bulletin_cache_v2',
  'meteo_casole_daily_report_v1'
];

/**
 * Identifica se l'applicazione sta girando in ambiente di sviluppo locale o preview (es. ais-dev, ais-pre, localhost).
 */
export function isDevOrPreviewEnvironment(): boolean {
  if (typeof window === 'undefined') {
    return process.env.NODE_ENV !== 'production';
  }
  const hostname = window.location.hostname || '';
  return (
    Boolean((import.meta as any).env?.DEV) ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.includes('ais-dev') ||
    hostname.includes('ais-pre') ||
    hostname.includes('preview') ||
    hostname.includes('webcontainer')
  );
}

/**
 * Restituisce la data corrente nel fuso orario 'Europe/Rome' in formato ISO (YYYY-MM-DD).
 * Calcolata rigorosamente con fuso 'Europe/Rome' e non UTC grezzo.
 */
export function getRomeDateISO(date: Date = new Date()): string {
  try {
    return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

/**
 * Restituisce la data di domani nel fuso orario 'Europe/Rome' in formato ISO (YYYY-MM-DD).
 * Isola la data di oggi in Europe/Rome, posiziona a mezzogiorno UTC e aggiunge 24h
 * per garantire immunità totale a fusi locali del browser e passaggi ora legale/solare (DST).
 */
export function getRomeTomorrowDateISO(baseDate: Date = new Date()): string {
  try {
    const todayStr = baseDate.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    const [y, m, d] = todayStr.split('-').map(Number);
    // Mezzogiorno UTC previene qualsiasi slittamento di data indipendentemente dal fuso locale del browser
    const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const tomorrowNoonUtc = new Date(noonUtc.getTime() + 86400000);
    return tomorrowNoonUtc.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  } catch {
    const tomorrow = new Date(baseDate.getTime() + 24 * 3600 * 1000);
    return getRomeDateISO(tomorrow);
  }
}

/**
 * Restituisce la data di ieri nel fuso orario 'Europe/Rome' in formato ISO (YYYY-MM-DD).
 */
export function getRomeYesterdayDateISO(baseDate: Date = new Date()): string {
  try {
    const todayStr = baseDate.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    const [y, m, d] = todayStr.split('-').map(Number);
    const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const yesterdayNoonUtc = new Date(noonUtc.getTime() - 86400000);
    return yesterdayNoonUtc.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  } catch {
    const yesterday = new Date(baseDate.getTime() - 24 * 3600 * 1000);
    return getRomeDateISO(yesterday);
  }
}

/**
 * Verifica e invalida tutte le chiavi in localStorage che contengono dati previsionali
 * o bollettini con data precedente alla data odierna corrente (Europe/Rome).
 * In ambiente di sviluppo o preview, azzera sempre la cache delle previsioni per consentire
 * un testing realtime immediato dei modelli numerici.
 * 
 * Regola: SE data_previsione_salvata < data_odierna_corrente (o se DEV/PREVIEW), invalida e cancella immediatamente.
 */
export function validateAndPurgeStaleForecastCache(): {
  purgedKeys: string[];
  currentRomeDate: string;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { purgedKeys: [], currentRomeDate: getRomeDateISO() };
  }

  const isDev = isDevOrPreviewEnvironment();
  const todayIso = getRomeDateISO();
  const tomorrowIso = getRomeTomorrowDateISO();
  const purgedKeys: string[] = [];

  // 1. Controllo mirato sulle chiavi note di previsione e bollettino
  for (const key of STORAGE_KEYS_TO_MONITOR) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;

      let shouldPurge = false;
      const parsed = JSON.parse(raw);

      // In ambiente dev o preview, azzera sempre la cache delle previsioni e dei bollettini
      if (isDev) {
        shouldPurge = true;
      }
      // Controllo per la Previsione di Domani
      else if (key === 'meteo_presila_tomorrow_forecast_v2') {
        const todayDateIso = parsed.todayDateIso;
        const targetDateIso = parsed.data?.targetDateIso;

        // Se è stata emessa ieri o prima, o il target è oggi o prima, è vecchia!
        if (todayDateIso && todayDateIso < todayIso) {
          shouldPurge = true;
        } else if (targetDateIso && targetDateIso < tomorrowIso) {
          shouldPurge = true;
        }
      }

      // Controllo per il Bollettino del Mattino
      else if (key === 'meteo_casole_celico_morning_bulletin') {
        const issueDateIso = parsed.issueDateIso;
        if (issueDateIso && issueDateIso < todayIso) {
          shouldPurge = true;
        }
      }

      // Controllo per gli avvisi del bollettino
      else if (key === 'meteo_presila_morning_bulletin_alerts') {
        const timestamp = parsed.timestamp;
        if (timestamp) {
          const itemDateIso = getRomeDateISO(new Date(timestamp));
          if (itemDateIso < todayIso) {
            shouldPurge = true;
          }
        }
      }

      // Controllo generico per timestamp o campi data
      else {
        const itemDate = parsed.todayDateIso || parsed.issueDateIso || parsed.date || parsed.recordDate;
        if (itemDate && typeof itemDate === 'string' && itemDate < todayIso) {
          shouldPurge = true;
        } else if (parsed.timestamp && Date.now() - parsed.timestamp > 86400000) {
          shouldPurge = true;
        }
      }

      if (shouldPurge) {
        localStorage.removeItem(key);
        purgedKeys.push(key);
        console.info(`[Cache Invalidation] Rimossa chiave obsoleta da localStorage: "${key}" (data salvata precedente a ${todayIso}).`);
      }
    } catch {
      // Dati corrotti in localStorage: rimuovi preventivamente
      localStorage.removeItem(key);
      purgedKeys.push(key);
    }
  }

  // 2. Scansione euristica su qualsiasi altra chiave previsionale residua
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k) continue;

      if (k.startsWith('meteo_bulletin_') || k.startsWith('meteo_forecast_') || k.startsWith('tomorrow_')) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const p = JSON.parse(raw);
            const d = p.todayDateIso || p.issueDateIso || p.targetDateIso || p.date;
            if (d && typeof d === 'string' && d < todayIso) {
              localStorage.removeItem(k);
              if (!purgedKeys.includes(k)) purgedKeys.push(k);
            }
          }
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }

  return { purgedKeys, currentRomeDate: todayIso };
}

/**
 * Appende parametri di cache-busting univoci (timestamp `_t` e `nocache=1`)
 * a qualsiasi URL di fetch per aggirare le cache intermedie o del Service Worker.
 */
export function appendCacheBuster(urlStr: string): string {
  try {
    const url = new URL(urlStr, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    url.searchParams.set('_t', String(Date.now()));
    url.searchParams.set('nocache', '1');
    return url.toString();
  } catch {
    const separator = urlStr.includes('?') ? '&' : '?';
    return `${urlStr}${separator}_t=${Date.now()}&nocache=1`;
  }
}
