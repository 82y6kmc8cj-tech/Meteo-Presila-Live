/**
 * Servizio per il recupero e la gestione dei Bollettini di Criticità della Protezione Civile Calabria
 * Focus territoriale Presila Cosentina:
 *  - Sotto-zona "Cala 1": Alto Tirreno e Bacino del Fiume Crati / Presila
 *  - Sotto-zona "Cala 2": Sila e Presila Greca/Cosentina (Celico 820m, Casole Bruzio 671m)
 */

import { addToNotificationHistory } from './notificationService';
import { fetchTextWithCorsFallback } from './corsProxyService';

export type ProtezioneCivileLevel = 'VERDE' | 'GIALLO' | 'ARANCIONE' | 'ROSSO';

export interface ProtezioneCivileZoneDetail {
  code: string;
  name: string;
  todayLevel: ProtezioneCivileLevel;
  tomorrowLevel: ProtezioneCivileLevel;
  maxLevel: ProtezioneCivileLevel;
}

export interface ProtezioneCivileAlertData {
  level: ProtezioneCivileLevel;
  severityCode: number; // 0 = Verde, 1 = Giallo, 2 = Arancione, 3 = Rosso
  colorHex: string; // '#10B981', '#EAB308', '#F97316', '#EF4444'
  riskType: string;
  validity: string;
  targetTimeframe: 'oggi' | 'domani' | 'oggi_e_domani';
  isCritical: boolean;
  targetZones: {
    cala1: ProtezioneCivileZoneDetail;
    cala2: ProtezioneCivileZoneDetail;
  };
  bulletinNumber: string;
  regionalSerial: string;
  documentDate: string;
  documentDateFormatted: string;
  pdfUrl: string;
  officialPageUrl: string;
  source: string;
  cachedAt: number;
  isUnavailable?: boolean;
  estimatedByModel?: boolean;
  modelMetricsSummary?: string;
}

export const DPC_STORAGE_ALERT_STATE_KEY = 'meteo_presila_dpc_alert_state_v1';
export const DPC_STORAGE_DISMISSED_BANNER_KEY = 'meteo_presila_dpc_dismissed_banner_v1';

export const UNAVAILABLE_DPC_ALERT: ProtezioneCivileAlertData = {
  level: 'VERDE',
  severityCode: -1,
  colorHex: '#64748B',
  riskType: 'Stato allerta non disponibile',
  validity: 'Feed ufficiale e modelli numerici temporaneamente non raggiungibili',
  targetTimeframe: 'oggi',
  isCritical: false,
  targetZones: {
    cala1: {
      code: 'Cala 1',
      name: 'Bacino Crati / Presila Cosentina',
      todayLevel: 'VERDE',
      tomorrowLevel: 'VERDE',
      maxLevel: 'VERDE'
    },
    cala2: {
      code: 'Cala 2',
      name: 'Sila e Presila Greca',
      todayLevel: 'VERDE',
      tomorrowLevel: 'VERDE',
      maxLevel: 'VERDE'
    }
  },
  bulletinNumber: 'Stato allerta non disponibile',
  regionalSerial: '',
  documentDate: new Date().toISOString(),
  documentDateFormatted: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  pdfUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
  officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
  source: 'Protezione Civile Calabria / ARPACAL (non raggiungibile)',
  cachedAt: Date.now(),
  isUnavailable: true,
  estimatedByModel: false
};

export const DEFAULT_DPC_ALERT: ProtezioneCivileAlertData = UNAVAILABLE_DPC_ALERT;

let inMemoryDpcCache: { data: ProtezioneCivileAlertData; time: number } | null = null;

/**
 * Verifica se l'allerta è scaduta temporalmente allo scoccare della mezzanotte (00:00:00).
 * Se l'ora corrente supera le 00:00 del nuovo giorno e la previsione valida per oggi è "VERDE",
 * ripristina immediatamente lo stato VERDE (nessuna criticità) e pulisce lo stato salvato in localStorage.
 */
export function sanitizeDpcAlertForCurrentTime(alertData: ProtezioneCivileAlertData): ProtezioneCivileAlertData {
  if (!alertData) return DEFAULT_DPC_ALERT;

  let todayRomeStr = '';
  try {
    todayRomeStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    todayRomeStr = new Date().toISOString().slice(0, 10);
  }

  const docDateStr = (alertData.documentDate || '').slice(0, 10);

  // Se siamo oltre la mezzanotte del giorno di emissione del bollettino
  if (docDateStr && todayRomeStr > docDateStr) {
    const tomorrowLevel = (alertData.targetZones?.cala1?.tomorrowLevel === 'VERDE' && alertData.targetZones?.cala2?.tomorrowLevel === 'VERDE')
      ? 'VERDE'
      : (alertData.targetZones?.cala1?.tomorrowLevel || alertData.targetZones?.cala2?.tomorrowLevel || 'VERDE');

    if (tomorrowLevel === 'VERDE') {
      // Pulisce immediatamente l'allerta critica memorizzata in localStorage
      resetDpcNotificationState();

      return {
        ...alertData,
        level: 'VERDE',
        severityCode: 0,
        colorHex: '#10B981',
        riskType: 'Assenza di fenomeni significativi prevedibili',
        validity: 'Nessuna criticità prevista',
        targetTimeframe: 'oggi',
        isCritical: false,
        targetZones: {
          cala1: {
            ...alertData.targetZones.cala1,
            todayLevel: 'VERDE',
            maxLevel: alertData.targetZones.cala1.tomorrowLevel
          },
          cala2: {
            ...alertData.targetZones.cala2,
            todayLevel: 'VERDE',
            maxLevel: alertData.targetZones.cala2.tomorrowLevel
          }
        }
      };
    }
  }

  return alertData;
}

function parseLevelStr(raw: any): ProtezioneCivileLevel {
  const s = String(raw || '').toLowerCase();
  if (s.includes('red') || s.includes('rosso') || s === '3') return 'ROSSO';
  if (s.includes('orange') || s.includes('arancione') || s === '2') return 'ARANCIONE';
  if (s.includes('yellow') || s.includes('giallo') || s === '1') return 'GIALLO';
  return 'VERDE';
}

function parseMauPayloadToAlertData(mauData: any, sourceLabel: string): ProtezioneCivileAlertData {
  const severities: Record<ProtezioneCivileLevel, number> = { VERDE: 0, GIALLO: 1, ARANCIONE: 2, ROSSO: 3 };
  const colors: Record<ProtezioneCivileLevel, string> = { VERDE: '#10B981', GIALLO: '#EAB308', ARANCIONE: '#F97316', ROSSO: '#EF4444' };
  const maxLvl = (a: ProtezioneCivileLevel, b: ProtezioneCivileLevel): ProtezioneCivileLevel =>
    severities[a] >= severities[b] ? a : b;

  const todayZones = mauData?.today?.hydrogeologicalCriticality?.zones || {};
  const tomorrowZones = mauData?.tomorrow?.hydrogeologicalCriticality?.zones || {};

  const c1Today = maxLvl(parseLevelStr(todayZones.cala1?.thunderstormAlertLevel), parseLevelStr(todayZones.cala1?.hydraulicAlertLevel));
  const c2Today = maxLvl(parseLevelStr(todayZones.cala2?.thunderstormAlertLevel), parseLevelStr(todayZones.cala2?.hydraulicAlertLevel));
  const c1Tom = maxLvl(parseLevelStr(tomorrowZones.cala1?.thunderstormAlertLevel), parseLevelStr(tomorrowZones.cala1?.hydraulicAlertLevel));
  const c2Tom = maxLvl(parseLevelStr(tomorrowZones.cala2?.thunderstormAlertLevel), parseLevelStr(tomorrowZones.cala2?.hydraulicAlertLevel));

  const c1Max = maxLvl(c1Today, c1Tom);
  const c2Max = maxLvl(c2Today, c2Tom);
  const globalMax = maxLvl(c1Max, c2Max);

  const todayMax = maxLvl(c1Today, c2Today);
  const tomMax = maxLvl(c1Tom, c2Tom);
  const targetTimeframe: 'oggi' | 'domani' | 'oggi_e_domani' =
    severities[todayMax] > 0 && severities[tomMax] > 0
      ? 'oggi_e_domani'
      : severities[tomMax] > 0
      ? 'domani'
      : 'oggi';

  const docDate = mauData?.documentData?.date || new Date().toISOString();
  const docDateObj = new Date(docDate);
  const docDateFormatted = !isNaN(docDateObj.getTime())
    ? docDateObj.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const riskLabel =
    globalMax === 'ROSSO'
      ? 'Rischio Idrogeologico ed Idraulico Elevato'
      : globalMax === 'ARANCIONE'
      ? 'Rischio Idrogeologico Moderato / Temporali Diffusi'
      : globalMax === 'GIALLO'
      ? 'Allerta Gialla · Rischio Idrogeologico / Temporali'
      : 'Nessuna criticità prevista nel bollettino ufficiale';

  const validity =
    globalMax === 'VERDE'
      ? `Bollettino ufficiale valido (${docDateFormatted})`
      : targetTimeframe === 'oggi_e_domani'
      ? `Criticità attiva oggi e domani (${docDateFormatted})`
      : targetTimeframe === 'domani'
      ? `Criticità prevista per la giornata di domani`
      : `Criticità attiva per la giornata odierna (${docDateFormatted})`;

  return {
    level: globalMax,
    severityCode: severities[globalMax],
    colorHex: colors[globalMax],
    riskType: riskLabel,
    validity,
    targetTimeframe,
    isCritical: severities[globalMax] > 0,
    targetZones: {
      cala1: {
        code: 'Cala 1',
        name: 'Bacino Crati / Presila Cosentina',
        todayLevel: c1Today,
        tomorrowLevel: c1Tom,
        maxLevel: c1Max
      },
      cala2: {
        code: 'Cala 2',
        name: 'Sila e Presila Greca',
        todayLevel: c2Today,
        tomorrowLevel: c2Tom,
        maxLevel: c2Max
      }
    },
    bulletinNumber: mauData?.documentData?.number || 'Bollettino Giornaliero',
    regionalSerial: mauData?.documentData?.regionalSerial || 'CFD-DPC',
    documentDate: docDate,
    documentDateFormatted: docDateFormatted,
    pdfUrl: 'https://pc2.protezionecivilecalabria.it/api/alerts/last-mau/attachment',
    officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
    source: sourceLabel,
    cachedAt: Date.now(),
    isUnavailable: false,
    estimatedByModel: false
  };
}

async function fetchOfficialDpcViaCors(): Promise<ProtezioneCivileAlertData | null> {
  // 1. Endpoint API ufficiale Protezione Civile Calabria via CORS proxy (AllOrigins Raw prioritario)
  try {
    const rawText = await fetchTextWithCorsFallback('https://pc2.protezionecivilecalabria.it/api/alerts/last-mau', 5500);
    if (rawText && rawText.trim().startsWith('{')) {
      const json = JSON.parse(rawText);
      if (json && (json.today || json.tomorrow || json.documentData)) {
        return parseMauPayloadToAlertData(json, 'Centro Funzionale Multirischi - Protezione Civile Calabria');
      }
    }
  } catch (err: any) {
    console.warn('[DPC Client CORS] pc2 last-mau non raggiungibile:', err?.message || err);
  }

  // 2. Fallback storico ws_last_mau.php (Protezione Civile / ARPACAL Calabria) via CORS proxy
  try {
    const wsText = await fetchTextWithCorsFallback('https://www.protezionecivilecalabria.it/bollettino-meteo/ws/ws_last_mau.php', 5500);
    if (wsText && wsText.trim().startsWith('{')) {
      const wsData = JSON.parse(wsText);
      const numToLvl = (n: number) =>
        n === 3 ? 'MAU:AlertLevel:Red' : n === 2 ? 'MAU:AlertLevel:Orange' : n === 1 ? 'MAU:AlertLevel:Yellow' : 'MAU:AlertLevel:Green';
      const normalized = {
        documentData: {
          date: wsData.documentDate || new Date().toISOString(),
          number: 'Bollettino ARPACAL / DPC',
          regionalSerial: 'CFD-DPC'
        },
        today: {
          hydrogeologicalCriticality: {
            zones: {
              cala1: { thunderstormAlertLevel: numToLvl(Number(wsData.oggi?.area1 ?? 0)), hydraulicAlertLevel: numToLvl(Number(wsData.oggi?.area1 ?? 0)) },
              cala2: { thunderstormAlertLevel: numToLvl(Number(wsData.oggi?.area2 ?? 0)), hydraulicAlertLevel: numToLvl(Number(wsData.oggi?.area2 ?? 0)) }
            }
          }
        },
        tomorrow: {
          hydrogeologicalCriticality: {
            zones: {
              cala1: { thunderstormAlertLevel: numToLvl(Number(wsData.domani?.area1 ?? 0)), hydraulicAlertLevel: numToLvl(Number(wsData.domani?.area1 ?? 0)) },
              cala2: { thunderstormAlertLevel: numToLvl(Number(wsData.domani?.area2 ?? 0)), hydraulicAlertLevel: numToLvl(Number(wsData.domani?.area2 ?? 0)) }
            }
          }
        }
      };
      return parseMauPayloadToAlertData(normalized, 'ARPACAL / Protezione Civile Calabria (ws_last_mau)');
    }
  } catch (err: any) {
    console.warn('[DPC Client CORS] ws_last_mau.php non raggiungibile:', err?.message || err);
  }

  return null;
}

/**
 * Fallback locale automatico basato sulle soglie reali di Open-Meteo (senza header Cache-Control):
 * - precipitation_sum >= 10 mm
 * - precipitation_probability_max >= 60%
 * - wind_gusts_10m_max >= 50 km/h
 */
async function estimateAlertFromOpenMeteo(): Promise<ProtezioneCivileAlertData | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=39.31&longitude=16.33&daily=precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,weather_code&forecast_days=2&timezone=Europe%2FRome&_t=${Date.now()}`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6500)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const d = json?.daily;
    if (!d || !Array.isArray(d.time) || d.time.length === 0) return null;

    const todayRain = Number(d.precipitation_sum?.[0] ?? 0);
    const todayProb = Number(d.precipitation_probability_max?.[0] ?? 0);
    const todayGust = Number(d.wind_gusts_10m_max?.[0] ?? 0);

    const tomRain = Number(d.precipitation_sum?.[1] ?? 0);
    const tomProb = Number(d.precipitation_probability_max?.[1] ?? 0);
    const tomGust = Number(d.wind_gusts_10m_max?.[1] ?? 0);

    const todayTriggered = todayRain >= 10 || todayProb >= 60 || todayGust >= 50;
    const tomTriggered = tomRain >= 10 || tomProb >= 60 || tomGust >= 50;
    const isYellow = todayTriggered || tomTriggered;

    const reasons: string[] = [];
    const maxRain = Math.max(todayRain, tomRain);
    const maxProb = Math.max(todayProb, tomProb);
    const maxGust = Math.max(todayGust, tomGust);

    if (maxRain >= 10) reasons.push(`pioggia cumulata fino a ${maxRain.toFixed(1)} mm`);
    if (maxProb >= 60) reasons.push(`probabilità precipitazioni ${Math.round(maxProb)}%`);
    if (maxGust >= 50) reasons.push(`raffiche fino a ${Math.round(maxGust)} km/h`);

    const metricsSummary = `Modello Presila — Oggi: ${todayRain.toFixed(1)} mm (${Math.round(todayProb)}%), raffiche ${Math.round(todayGust)} km/h · Domani: ${tomRain.toFixed(1)} mm (${Math.round(tomProb)}%), raffiche ${Math.round(tomGust)} km/h`;

    const todayLevel: ProtezioneCivileLevel = todayTriggered ? 'GIALLO' : 'VERDE';
    const tomLevel: ProtezioneCivileLevel = tomTriggered ? 'GIALLO' : 'VERDE';
    const targetTimeframe: 'oggi' | 'domani' | 'oggi_e_domani' =
      todayTriggered && tomTriggered ? 'oggi_e_domani' : tomTriggered ? 'domani' : 'oggi';

    return {
      level: isYellow ? 'GIALLO' : 'VERDE',
      severityCode: isYellow ? 1 : 0,
      colorHex: isYellow ? '#EAB308' : '#10B981',
      riskType: isYellow
        ? `Allerta Gialla stimata da modello (${reasons.join(' · ')})`
        : `Nessuna criticità stimata da modello (max ${maxRain.toFixed(1)} mm, ${Math.round(maxProb)}%, raffiche ${Math.round(maxGust)} km/h)`,
      validity: isYellow
        ? (targetTimeframe === 'oggi_e_domani' ? 'Soglie superate oggi e domani' : targetTimeframe === 'domani' ? 'Soglie superate per domani' : 'Soglie superate per oggi')
        : 'Parametri Open-Meteo entro le soglie ordinarie',
      targetTimeframe,
      isCritical: isYellow,
      targetZones: {
        cala1: {
          code: 'Cala 1',
          name: 'Bacino Crati / Presila Cosentina',
          todayLevel,
          tomorrowLevel: tomLevel,
          maxLevel: isYellow ? 'GIALLO' : 'VERDE'
        },
        cala2: {
          code: 'Cala 2',
          name: 'Sila e Presila Greca',
          todayLevel,
          tomorrowLevel: tomLevel,
          maxLevel: isYellow ? 'GIALLO' : 'VERDE'
        }
      },
      bulletinNumber: isYellow ? 'Allerta Gialla stimata da modello' : 'Stima Locale Open-Meteo',
      regionalSerial: 'OM-LOCAL',
      documentDate: new Date().toISOString(),
      documentDateFormatted: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      pdfUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
      officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
      source: 'Stima locale automatica da modello Open-Meteo (feed ufficiale non raggiungibile)',
      cachedAt: Date.now(),
      isUnavailable: false,
      estimatedByModel: true,
      modelMetricsSummary: metricsSummary
    };
  } catch (err: any) {
    console.warn('[DPC Fallback Open-Meteo] Impossibile calcolare soglie locali:', err?.message || err);
    return null;
  }
}

/**
 * Recupera l'ultimo bollettino di criticità della Protezione Civile / ARPACAL Calabria:
 * 1. Endpoint locale /api/protezione-civile/alerts (solo se risponde JSON)
 * 2. Chiamata client-side diretta via proxy CORS (AllOrigins Raw) ai feed ufficiali
 * 3. Stima locale automatica da soglie reali Open-Meteo (pioggia >= 10mm, prob >= 60%, raffiche >= 50km/h)
 * 4. Stato esplicito "Stato allerta non disponibile" se tutto fallisce
 */
export async function fetchProtezioneCivileAlerts(force: boolean = false): Promise<ProtezioneCivileAlertData> {
  const now = Date.now();
  if (!force && inMemoryDpcCache && (now - inMemoryDpcCache.time) < 180000 && !inMemoryDpcCache.data.isUnavailable) {
    return sanitizeDpcAlertForCurrentTime(inMemoryDpcCache.data);
  }

  // 1. Tentativo server locale Express (solo se restituisce application/json)
  try {
    const url = `/api/protezione-civile/alerts${force ? '?_t=' + now : ''}`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000)
    });

    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data: ProtezioneCivileAlertData = await res.json();
      const sanitized = sanitizeDpcAlertForCurrentTime({ ...data, isUnavailable: false, estimatedByModel: false });
      inMemoryDpcCache = { data: sanitized, time: now };
      return sanitized;
    }
  } catch (err) {
    console.info('[DPC Alerts] /api/protezione-civile/alerts non disponibile su hosting statico, avvio proxy CORS...');
  }

  // 2. Recupero client-side del bollettino ufficiale Protezione Civile / ARPACAL Calabria via CORS proxy
  const corsOfficial = await fetchOfficialDpcViaCors();
  if (corsOfficial) {
    const sanitized = sanitizeDpcAlertForCurrentTime(corsOfficial);
    inMemoryDpcCache = { data: sanitized, time: now };
    return sanitized;
  }

  // 3. Fallback automatico calcolato dalle soglie reali di Open-Meteo
  const modelEstimate = await estimateAlertFromOpenMeteo();
  if (modelEstimate) {
    inMemoryDpcCache = { data: modelEstimate, time: now };
    return modelEstimate;
  }

  if (inMemoryDpcCache && !inMemoryDpcCache.data.isUnavailable) {
    return sanitizeDpcAlertForCurrentTime(inMemoryDpcCache.data);
  }

  // 4. Né feed ufficiale né modello disponibili -> stato esplicito non disponibile
  return { ...UNAVAILABLE_DPC_ALERT, cachedAt: now };
}

interface StoredDpcAlertState {
  lastNotifiedLevel: ProtezioneCivileLevel;
  lastBulletinNumber: string;
  lastDocumentDate: string;
  lastNotifiedTimestamp: number;
}

/**
 * Gestisce la notifica locale in base allo stato salvato in localStorage:
 * evita ri-notifiche continue ad ogni apertura della pagina se il livello non è cambiato.
 */
export function checkAndNotifyDpcAlertChange(alertData: ProtezioneCivileAlertData): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const raw = localStorage.getItem(DPC_STORAGE_ALERT_STATE_KEY);
    const stored: StoredDpcAlertState | null = raw ? JSON.parse(raw) : null;

    // Se l'allerta è VERDE (nessuna criticità), aggiorniamo lo stato se era prima critica
    if (!alertData.isCritical || alertData.level === 'VERDE') {
      if (stored && stored.lastNotifiedLevel !== 'VERDE') {
        const updated: StoredDpcAlertState = {
          lastNotifiedLevel: 'VERDE',
          lastBulletinNumber: alertData.bulletinNumber,
          lastDocumentDate: alertData.documentDate,
          lastNotifiedTimestamp: Date.now()
        };
        localStorage.setItem(DPC_STORAGE_ALERT_STATE_KEY, JSON.stringify(updated));
      }
      return false;
    }

    // L'allerta è critica: GIALLO, ARANCIONE o ROSSO
    const hasAlreadyNotifiedSameAlert =
      stored &&
      stored.lastNotifiedLevel === alertData.level &&
      stored.lastBulletinNumber === alertData.bulletinNumber;

    if (hasAlreadyNotifiedSameAlert) {
      // Livello non cambiato per questo bollettino: non notificare di nuovo
      return false;
    }

    // Nuovo livello o nuovo bollettino: invia notifica locale di sistema
    triggerDpcSystemNotification(alertData);

    // Salva lo stato in localStorage per evitare spam ad ogni reload
    const newState: StoredDpcAlertState = {
      lastNotifiedLevel: alertData.level,
      lastBulletinNumber: alertData.bulletinNumber,
      lastDocumentDate: alertData.documentDate,
      lastNotifiedTimestamp: Date.now()
    };
    localStorage.setItem(DPC_STORAGE_ALERT_STATE_KEY, JSON.stringify(newState));
    return true;
  } catch (err) {
    console.warn('Errore verifica stato notifica DPC:', err);
    return false;
  }
}

/**
 * Genera la notifica locale di sistema nel browser/PWA con audio chime e inserimento nello storico
 */
export function triggerDpcSystemNotification(alertData: ProtezioneCivileAlertData) {
  if (typeof window === 'undefined') return;

  const emoji = alertData.level === 'ROSSO' ? '🚨' : alertData.level === 'ARANCIONE' ? '🟠' : '⚠️';
  const title = `${emoji} Allerta Protezione Civile Calabria: ${alertData.level}`;
  const body = `${alertData.riskType}\n${alertData.validity}\nSotto-zone: Cala 1 (Bacino Crati/Presila) e Cala 2 (Sila).`;

  // Registra nello storico notifiche dell'app
  try {
    addToNotificationHistory({
      id: `dpc-${alertData.bulletinNumber.replace(/\s+/g, '_')}-${Date.now()}`,
      alertId: `dpc-${alertData.bulletinNumber}`,
      type: alertData.level === 'ROSSO' ? 'TEMPORALE' : alertData.level === 'ARANCIONE' ? 'MALTEMPO' : 'TEMPORALE',
      title: `Protezione Civile Calabria: ${alertData.level}`,
      body: `${alertData.riskType} · ${alertData.validity} · Zone Cala 1 (Presila) & Cala 2 (Sila)`,
      timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    });
  } catch {}

  // Chime sonoro discreto se audio context disponibile
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.2); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    }
  } catch {}

  // Controllo permessi notifiche browser
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(reg => {
          reg.showNotification(title, {
            body,
            icon: '/favicon.svg',
            badge: '/favicon.svg',
            tag: `dpc-alert-${alertData.bulletinNumber}-${alertData.level}`,
            data: { url: alertData.pdfUrl }
          });
        });
      } else {
        new Notification(title, {
          body,
          icon: '/favicon.svg',
          tag: `dpc-alert-${alertData.bulletinNumber}-${alertData.level}`
        });
      }
    } catch (e) {
      console.warn('Impossibile inviare notifica Web Push DPC:', e);
    }
  }
}

/**
 * Gestione dismiss del banner (chiusura temporanea per sessione)
 */
export function isDpcBannerDismissed(bulletinNumber: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(DPC_STORAGE_DISMISSED_BANNER_KEY);
    return raw === bulletinNumber;
  } catch {
    return false;
  }
}

export function dismissDpcBanner(bulletinNumber: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(DPC_STORAGE_DISMISSED_BANNER_KEY, bulletinNumber);
  } catch {}
}

export function clearDpcBannerDismiss(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DPC_STORAGE_DISMISSED_BANNER_KEY);
  } catch {}
}

/**
 * Ispezione e reset dello stato memorizzato in localStorage
 */
export function getStoredDpcAlertState(): StoredDpcAlertState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DPC_STORAGE_ALERT_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function resetDpcNotificationState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(DPC_STORAGE_ALERT_STATE_KEY);
  } catch {}
}

/**
 * Genera un oggetto di allerta simulato per preview o test in interfaccia
 */
export function createSyntheticDpcAlert(level: ProtezioneCivileLevel): ProtezioneCivileAlertData {
  const colors: Record<ProtezioneCivileLevel, string> = {
    VERDE: '#10B981',
    GIALLO: '#EAB308',
    ARANCIONE: '#F97316',
    ROSSO: '#EF4444'
  };
  const severities: Record<ProtezioneCivileLevel, number> = {
    VERDE: 0,
    GIALLO: 1,
    ARANCIONE: 2,
    ROSSO: 3
  };
  const riskTypes: Record<ProtezioneCivileLevel, string> = {
    VERDE: 'Assenza di fenomeni significativi prevedibili',
    GIALLO: 'Rischio Idrogeologico per Temporali & Idraulico',
    ARANCIONE: 'Rischio Idrogeologico per Nubifragi, Temporali Diffusi & Vento Forte',
    ROSSO: 'Rischio Idrogeologico ed Idraulico Maggiore per Fenomeni Estremi & Alluvioni'
  };

  return {
    level,
    severityCode: severities[level],
    colorHex: colors[level],
    riskType: riskTypes[level],
    validity: level === 'VERDE'
      ? 'Nessuna criticità prevista'
      : 'Dalle ore 14:00 di oggi alle 24:00 di domani',
    targetTimeframe: level === 'VERDE' ? 'oggi' : 'oggi_e_domani',
    isCritical: severities[level] > 0,
    targetZones: {
      cala1: {
        code: 'Cala 1',
        name: 'Bacino Crati / Presila Cosentina',
        todayLevel: level,
        tomorrowLevel: level,
        maxLevel: level
      },
      cala2: {
        code: 'Cala 2',
        name: 'Sila e Presila Greca',
        todayLevel: level,
        tomorrowLevel: level,
        maxLevel: level
      }
    },
    bulletinNumber: `Test MAU Simulato (${level})`,
    regionalSerial: 'SIM-DPC',
    documentDate: new Date().toISOString(),
    documentDateFormatted: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    pdfUrl: '/api/protezione-civile/bollettino-pdf',
    officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
    source: 'Centro Funzionale Multirischi - Protezione Civile Regione Calabria',
    cachedAt: Date.now()
  };
}
