/**
 * OPEN-METEO HIGH-RESOLUTION NWP CLIENT PER IL BOLLETTINO PRESILESANO
 * Coordinate target Presila Cosentina: Celico (820 m) & Casole Bruzio (671 m)
 * Latitudine 39.30°N, Longitudine 16.35°E
 *
 * Catena di prioritizzazione ad alta risoluzione orografica:
 * 1. `icon_d2` (2.2 km DWD - griglia orografica ad altissima risoluzione)
 * 2. `best_match` (Risolutore orografico Open-Meteo locale ad alta risoluzione 1.3 - 2.5 km)
 * 3. `icon_eu` (7 km DWD - copertura specifica per il bacino del Mediterraneo e la Calabria)
 * 4. `ecmwf_ifs` (9 km ECMWF IFS Centro Europeo)
 *
 * In caso di indisponibilità temporanea o di copertura parziale di ICON-D2 sulla finestra
 * oraria richiesta, la funzione effettua un fallback trasparente automatico.
 */

import {
  getRomeDateISO,
  getRomeTomorrowDateISO,
  isDevOrPreviewEnvironment
} from './forecastCacheManager';

export interface HighResModelInfo {
  id: string;
  label: string;
  resolution: string;
  meshKm: number;
  description: string;
}

export const PRESILA_HIGH_RES_CHAIN: HighResModelInfo[] = [
  {
    id: 'icon_d2',
    label: 'ICON-D2 (2.2 km)',
    resolution: '2.2 km',
    meshKm: 2.2,
    description: 'Modello ad altissima risoluzione orografica DWD (2.2 km)'
  },
  {
    id: 'best_match',
    label: 'Best Match (Alta Risoluzione)',
    resolution: '1.3 - 2.5 km',
    meshKm: 2.0,
    description: 'Risolutore Open-Meteo per la griglia orografica locale a più alta risoluzione'
  },
  {
    id: 'icon_eu',
    label: 'ICON-EU (7 km)',
    resolution: '7 km',
    meshKm: 7.0,
    description: 'Modello ad alta risoluzione DWD (7 km) per l\'Europa mediterranea e la Calabria'
  },
  {
    id: 'ecmwf_ifs',
    label: 'ECMWF IFS (9 km)',
    resolution: '9 km',
    meshKm: 9.0,
    description: 'Modello numerico del Centro Europeo (9 km) per la dinamica sinottica'
  }
];

export interface HighResFetchOptions {
  latitude: number;
  longitude: number;
  daily?: string;
  hourly?: string;
  current?: string;
  past_days?: number;
  forecast_days?: number;
  timezone?: string;
  signal?: AbortSignal;
  extraParams?: Record<string, string | number>;
}

export interface HighResFetchResponse<T = any> {
  data: T;
  modelUsed: string;
  modelLabel: string;
  modelResolution: string;
  isFallback: boolean;
  attemptedModels: string[];
}

/**
 * Normalizza le proprietà degli oggetti daily / hourly qualora Open-Meteo
 * aggiunga suffissi specifici del modello (es. temperature_2m_max_icon_eu -> temperature_2m_max).
 */
function normalizeResponseKeys(data: any, modelId: string): any {
  if (!data || typeof data !== 'object') return data;

  const normalizeSection = (section: any) => {
    if (!section || typeof section !== 'object') return;
    const suffix = `_${modelId}`;
    for (const [key, val] of Object.entries(section)) {
      if (key.endsWith(suffix)) {
        const cleanKey = key.slice(0, -suffix.length);
        if (section[cleanKey] === undefined) {
          section[cleanKey] = val;
        }
      }
    }
  };

  normalizeSection(data.daily);
  normalizeSection(data.hourly);
  normalizeSection(data.current);

  return data;
}

/**
 * Esegue la chiamata API Open-Meteo con prioritizzazione per modelli ad alta risoluzione (ICON-D2 / AROME / Best Match)
 * ed effettua il fallback trasparente su ICON-EU / ECMWF in caso di errore o assenza dati.
 */
export async function fetchOpenMeteoHighRes(
  options: HighResFetchOptions
): Promise<HighResFetchResponse> {
  const attemptedModels: string[] = [];
  let lastError: Error | null = null;

  // 1. FORZATURA ORARIO E DATA LOCALE ITALIANA (Europe/Rome)
  const todayRome = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const tomorrowRome = getRomeTomorrowDateISO();
  const isDev = isDevOrPreviewEnvironment();

  for (let i = 0; i < PRESILA_HIGH_RES_CHAIN.length; i++) {
    const model = PRESILA_HIGH_RES_CHAIN[i];
    attemptedModels.push(model.id);

    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      // Coordinate identiche tra Dev e Prod
      url.searchParams.set('latitude', options.latitude.toFixed(4));
      url.searchParams.set('longitude', options.longitude.toFixed(4));
      url.searchParams.set('timezone', options.timezone || 'Europe/Rome');
      url.searchParams.set('models', model.id);

      if (options.daily) url.searchParams.set('daily', options.daily);
      if (options.hourly) url.searchParams.set('hourly', options.hourly);
      if (options.current) url.searchParams.set('current', options.current);
      if (options.past_days != null) url.searchParams.set('past_days', String(options.past_days));
      if (options.forecast_days != null) url.searchParams.set('forecast_days', String(options.forecast_days));

      // Iniezione parametri di cache invalidation per evitare risposte stantie memorizzate in cache
      url.searchParams.set('_t', String(Date.now()));
      url.searchParams.set('nocache', String(Date.now()));
      if (isDev) {
        url.searchParams.set('_dev', '1');
      }

      if (options.extraParams) {
        for (const [k, v] of Object.entries(options.extraParams)) {
          url.searchParams.set(k, String(v));
        }
      }

      const res = await fetch(url.toString(), {
        signal: options.signal,
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });

      if (res.ok) {
        const rawJson = await res.json();
        const normalized = normalizeResponseKeys(rawJson, model.id);

        const isFallback = i > 0;
        if (isFallback) {
          console.info(
            `[Presila High-Res NWP] Fallback orografico trasparente eseguito su ${model.label} (tentati in precedenza: ${attemptedModels.slice(0, i).join(', ')})`
          );
        }

        // 3. LOG DI LOGGING PER DIAGNOSTICA IN CONSOLE
        console.log(
          `%c[Open-Meteo High-Res NWP] %cData Oggi: ${todayRome} | Target Domani: ${tomorrowRome} | Modello: ${model.label} (${model.id}) | Res: ${model.resolution} | Coords: [${options.latitude.toFixed(4)}, ${options.longitude.toFixed(4)}] | Env: ${isDev ? 'DEV/PREVIEW (cache no-store)' : 'PROD'} | Status: ${res.status} OK`,
          'color: #0284c7; font-weight: bold;',
          'color: #e2e8f0;'
        );

        return {
          data: normalized,
          modelUsed: model.id,
          modelLabel: model.label,
          modelResolution: model.resolution,
          isFallback,
          attemptedModels
        };
      } else {
        const errJson = await res.json().catch(() => ({}));
        console.warn(`[Presila High-Res NWP] Modello ${model.id} non disponibile (HTTP ${res.status}: ${errJson.reason || 'No data'}). Passaggio al modello successivo...`);
      }
    } catch (err: any) {
      if (err.name === 'AbortError') throw err;
      lastError = err;
      console.warn(`[Presila High-Res NWP] Errore di connessione per modello ${model.id}:`, err?.message || err);
    }
  }

  // Ultima risorsa di sicurezza: chiamata standard senza parametro models
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', options.latitude.toFixed(4));
    url.searchParams.set('longitude', options.longitude.toFixed(4));
    url.searchParams.set('timezone', options.timezone || 'Europe/Rome');
    if (options.daily) url.searchParams.set('daily', options.daily);
    if (options.hourly) url.searchParams.set('hourly', options.hourly);
    if (options.current) url.searchParams.set('current', options.current);
    if (options.past_days != null) url.searchParams.set('past_days', String(options.past_days));
    if (options.forecast_days != null) url.searchParams.set('forecast_days', String(options.forecast_days));
    url.searchParams.set('_t', String(Date.now()));
    url.searchParams.set('nocache', String(Date.now()));
    if (isDev) {
      url.searchParams.set('_dev', '1');
    }

    const res = await fetch(url.toString(), {
      signal: options.signal,
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      }
    });
    if (res.ok) {
      const data = await res.json();

      console.log(
        `%c[Open-Meteo Fallback Standard] %cData Oggi: ${todayRome} | Target Domani: ${tomorrowRome} | Modello: Open-Meteo Standard Fallback | Coords: [${options.latitude.toFixed(4)}, ${options.longitude.toFixed(4)}] | Env: ${isDev ? 'DEV/PREVIEW' : 'PROD'}`,
        'color: #f59e0b; font-weight: bold;',
        'color: #e2e8f0;'
      );

      return {
        data,
        modelUsed: 'standard_auto',
        modelLabel: 'Open-Meteo Standard Fallback',
        modelResolution: '7-11 km',
        isFallback: true,
        attemptedModels
      };
    }
  } catch (err: any) {
    lastError = err;
  }

  throw new Error(`Impossibile recuperare i dati previsionali dai modelli ad alta risoluzione (${attemptedModels.join(', ')}): ${lastError?.message || 'Errore di rete'}`);
}
