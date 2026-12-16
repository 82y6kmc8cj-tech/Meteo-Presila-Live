/**
 * Servizio per il recupero e la gestione dei Bollettini di Criticità della Protezione Civile Calabria
 * Focus territoriale Presila Cosentina:
 *  - Sotto-zona "Cala 1": Alto Tirreno e Bacino del Fiume Crati / Presila
 *  - Sotto-zona "Cala 2": Sila e Presila Greca/Cosentina (Celico 820m, Casole Bruzio 671m)
 */

import { addToNotificationHistory } from './notificationService';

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
}

export const DPC_STORAGE_ALERT_STATE_KEY = 'meteo_presila_dpc_alert_state_v1';
export const DPC_STORAGE_DISMISSED_BANNER_KEY = 'meteo_presila_dpc_dismissed_banner_v1';

export const DEFAULT_DPC_ALERT: ProtezioneCivileAlertData = {
  level: 'VERDE',
  severityCode: 0,
  colorHex: '#10B981',
  riskType: 'Assenza di fenomeni significativi prevedibili',
  validity: 'Nessuna criticità prevista',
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
  bulletinNumber: 'Bollettino Ordinario',
  regionalSerial: '',
  documentDate: new Date().toISOString(),
  documentDateFormatted: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  pdfUrl: '/api/protezione-civile/bollettino-pdf',
  officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
  source: 'Centro Funzionale Multirischi - Protezione Civile Regione Calabria',
  cachedAt: Date.now()
};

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

/**
 * Recupera l'ultimo bollettino di criticità della Protezione Civile Calabria
 */
export async function fetchProtezioneCivileAlerts(force: boolean = false): Promise<ProtezioneCivileAlertData> {
  const now = Date.now();
  if (!force && inMemoryDpcCache && (now - inMemoryDpcCache.time) < 180000) {
    return sanitizeDpcAlertForCurrentTime(inMemoryDpcCache.data);
  }

  try {
    const url = `/api/protezione-civile/alerts${force ? '?_t=' + now : ''}`;
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(6000)
    });

    if (res.ok) {
      const data: ProtezioneCivileAlertData = await res.json();
      const sanitized = sanitizeDpcAlertForCurrentTime(data);
      inMemoryDpcCache = { data: sanitized, time: now };
      return sanitized;
    }
  } catch (err) {
    console.warn('Errore fetch /api/protezione-civile/alerts, uso cache o default:', err);
  }

  if (inMemoryDpcCache) {
    return sanitizeDpcAlertForCurrentTime(inMemoryDpcCache.data);
  }

  return DEFAULT_DPC_ALERT;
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
