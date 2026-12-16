import { NotificationSettings, WeatherAlert, WeatherAlertType } from '../types';
import { fetchWeatherBulletin } from './weatherBulletinService';

const SETTINGS_KEY = 'meteo_casole_notification_settings_v1';
const HISTORY_KEY = 'meteo_casole_notification_history_v1';
const LAST_ALERT_DISPATCH_KEY = 'meteo_casole_last_dispatches_v1';
const LAST_EVENING_BULLETIN_DATE_KEY = 'meteo_casole_last_evening_bulletin_date_v1';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true, // Allerte Meteo Live (Pioggia, Gelo, Vento)
  rainAlerts: true,
  frostAlerts: true,
  windAlerts: true,
  eveningBulletin: true,
  eveningBulletinEnabled: true, // Bollettino Previsionale Serale (Ore 20:00)
  eveningBulletinHour: 20,
  alertMaltempo: true,
  alertTemporale: true,
  alertCaldo: true,
  alertFreddo: true,
  alertPioggia: true, // Notifica anche minima possibilità di pioggia (>= 15%)
  alertPluviometro01mm: true, // Invia allerta immediata appena il pluviometro segna 0.1 mm
  alertRadarTemporali: true, // Invia allerta quando radar/satellite rilevano minaccia temporali
  soundEnabled: true,
  heatThreshold: 32.0,
  coldThreshold: 3.0,
  windThreshold: 45.0,
  rainRateThreshold: 8.0,
  rainMinProbThreshold: 15.0,
  pluvioMinThreshold: 0.1,
};

export interface NotificationLogItem {
  id: string;
  alertId?: string;
  type: WeatherAlertType;
  title: string;
  body: string;
  timestamp: string;
  isTest?: boolean;
}

// Read settings from localStorage
export function getNotificationSettings(): NotificationSettings {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

// Save settings to localStorage
export function saveNotificationSettings(settings: NotificationSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Errore salvataggio impostazioni notifiche:', e);
  }
}

// Evening bulletin date management
export function getLastEveningBulletinDate(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(LAST_EVENING_BULLETIN_DATE_KEY);
}

export function setLastEveningBulletinDate(dateStr: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LAST_EVENING_BULLETIN_DATE_KEY, dateStr);
}

// Read history from localStorage
export function getNotificationHistory(): NotificationLogItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

// Add item to history
export function addToNotificationHistory(item: NotificationLogItem): void {
  if (typeof window === 'undefined') return;
  try {
    const history = getNotificationHistory();
    const updated = [item, ...history].slice(0, 30); // keep last 30
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Errore aggiornamento storico notifiche:', e);
  }
}

// Clear notification history
export function clearNotificationHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.error('Errore cancellazione storico notifiche:', e);
  }
}

// Check Notification Permission
export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

// Request permission
export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (error) {
    console.warn('Richiesta permessi notifica non supportata o bloccata da iframe:', error);
    return Notification.permission || 'denied';
  }
}

// Synthesize pleasant weather alert chime via Web Audio API (Zero external assets)
export function playAlertChime(type: WeatherAlertType = 'MALTEMPO'): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // Frequencies tailored to alert category
    let freqs = [587.33, 880.0]; // D5 -> A5 (Maltempo standard)
    if (type === 'TEMPORALE') {
      freqs = [440.0, 554.37, 880.0]; // A4 -> C#5 -> A5 (Urgent chime)
    } else if (type === 'CALDO') {
      freqs = [523.25, 659.25]; // C5 -> E5 (Warm harmonic)
    } else if (type === 'FREDDO') {
      freqs = [698.46, 880.0, 1046.5]; // F5 -> A5 -> C6 (Crisp crystalline chime)
    } else if (type === 'PIOGGIA' || type === 'PLUVIOMETRO' || type === 'PLUVIOMETRO_01MM') {
      freqs = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 (Water drop gentle chime)
    } else if (type === 'BOLLETTINO_SERALE') {
      freqs = [440.0, 554.37, 659.25, 880.0]; // A4 -> C#5 -> E5 -> A5 (Armonia serale rilassante)
    }

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type === 'TEMPORALE' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
  } catch (e) {
    // Audio context may require user interaction or fail silently in sandbox
  }
}

// Check cooldown before dispatching (avoid spamming the user)
function canDispatchAlert(alertKey: string, cooldownMinutes = 45): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(LAST_ALERT_DISPATCH_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const last = map[alertKey] || 0;
    const now = Date.now();
    return (now - last) >= cooldownMinutes * 60 * 1000;
  } catch (e) {
    return true;
  }
}

function recordAlertDispatched(alertKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LAST_ALERT_DISPATCH_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    map[alertKey] = Date.now();
    localStorage.setItem(LAST_ALERT_DISPATCH_KEY, JSON.stringify(map));
  } catch (e) {
    // ignore
  }
}

// Dispatches a push notification via ServiceWorker or fallback Notification API
export async function sendWeatherNotification(
  alert: WeatherAlert,
  options?: { isTest?: boolean; force?: boolean }
): Promise<boolean> {
  const settings = getNotificationSettings();

  // If globally disabled and not a forced test, skip
  if (!settings.enabled && !options?.force) {
    return false;
  }

  const isCelico = alert.id.toLowerCase().includes('celico') || alert.title.toLowerCase().includes('celico') || alert.stationId === 'ICELIC2' || alert.stationId === '2610';
  const isCasole = alert.id.toLowerCase().includes('casole') || alert.title.toLowerCase().includes('casole') || alert.stationId === 'ICASAL84' || alert.stationId === '3124';
  const stationTag = isCelico ? 'CELICO' : (isCasole ? 'CASOLE' : 'PRESILA');
  const baseKey = alert.id.includes('pluvio') ? 'PIOGGIA_PLUVIO' : alert.id.includes('radar-temporale') ? 'TEMPORALE_RADAR' : alert.type;
  const cooldownKey = `${baseKey}_${stationTag}`;

  // Check specific category toggle
  if (!options?.force) {
    if (alert.type === 'MALTEMPO' && !settings.alertMaltempo) return false;
    if (alert.type === 'TEMPORALE' && !settings.alertTemporale) return false;
    if (alert.type === 'CALDO' && !settings.alertCaldo) return false;
    if (alert.type === 'FREDDO' && !settings.alertFreddo) return false;
    if (alert.type === 'PIOGGIA' && !settings.alertPioggia) return false;
    if (alert.id.includes('pluvio') && settings.alertPluviometro01mm === false) return false;
    if (alert.id.includes('radar-temporale') && settings.alertRadarTemporali === false) return false;

    // Cooldown logic: Pluviometer rain starts (>=0.1mm) and severe radar storm alerts have shorter cooldown (10 min)
    const cooldownMins = (alert.id.includes('pluvio') || alert.id.includes('radar-temporale') || alert.severity === 'ESTREMA') ? 10 : 30;

    if (!options?.isTest && !canDispatchAlert(cooldownKey, cooldownMins)) {
      return false;
    }
  }

  // Sound chime
  if (settings.soundEnabled) {
    playAlertChime(alert.type);
  }

  // Add to local history log
  const logItem: NotificationLogItem = {
    id: `${alert.type}-${stationTag}-${Date.now()}`,
    alertId: alert.id,
    type: alert.type,
    title: alert.title,
    body: `${alert.shortDescription} (${alert.metricTrigger})`,
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    isTest: options?.isTest
  };
  addToNotificationHistory(logItem);

  if (!options?.isTest) {
    recordAlertDispatched(cooldownKey);
  }

  // Check if system notifications are allowed
  const permission = getBrowserNotificationPermission();
  if (permission !== 'granted') {
    // Permission not granted in browser; in-app notification center and history already recorded!
    return false;
  }

  const notificationTitle = `${getAlertEmoji(alert.type)} ${alert.title}`;
  const notificationOptions: NotificationOptions = {
    body: `${alert.shortDescription}\nPresila Cosentina: ${alert.metricTrigger}`,
    icon: '/icon-192.png',
    badge: '/favicon.png',
    tag: `meteo-presila-${alert.id.replace(/-\d+$/, '')}-${stationTag.toLowerCase()}`,
    data: {
      url: '/',
      tab: alert.type === 'TEMPORALE' || alert.type === 'MALTEMPO' ? 'radar' : 'live'
    }
  };

  // Try Service Worker showNotification first (Works on mobile PWA & modern browsers)
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(notificationTitle, notificationOptions);
        return true;
      }
    } catch (e) {
      console.warn('Fallback a Notification standard da window:', e);
    }
  }

  // Fallback to standard window Notification
  try {
    if ('Notification' in window) {
      new Notification(notificationTitle, notificationOptions);
      return true;
    }
  } catch (err) {
    console.warn('Impossibile mostrare la notifica nativa di sistema:', err);
  }

  return false;
}

export function getAlertEmoji(type: WeatherAlertType): string {
  switch (type) {
    case 'TEMPORALE':
      return '⚡';
    case 'MALTEMPO':
      return '🌧️';
    case 'PLUVIOMETRO':
    case 'PLUVIOMETRO_01MM':
      return '💧';
    case 'PIOGGIA':
      return '🌦️';
    case 'CALDO':
      return '🔥';
    case 'FREDDO':
      return '❄️';
    case 'BOLLETTINO_SERALE':
      return '📋';
    default:
      return '⚠️';
  }
}

/**
 * Invia il Bollettino Previsionale Serale per la giornata di domani (Canale Programmato Ore 20:00).
 * Testo Notifica: "Meteo Presila: Previsioni per Domani" con riassunto sintetico delle temperature e delle condizioni per Celico e Casole.
 * Al click reindirizza direttamente al modulo "Previsioni & Bollettino Presila".
 */
export async function sendEveningBulletinNotification(
  options?: { isTest?: boolean; force?: boolean }
): Promise<boolean> {
  const settings = getNotificationSettings();

  // If evening bulletin disabled and not a forced test, skip
  if (!settings.eveningBulletinEnabled && !options?.force) {
    return false;
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // If not a test and already dispatched today, prevent duplicate spam
  if (!options?.isTest) {
    const lastSent = getLastEveningBulletinDate();
    if (lastSent === todayStr) {
      return false;
    }
  }

  // Fetch tomorrow's actual forecast summary for Celico & Casole Bruzio
  let celicoSummary = 'Min 8.5°C / Max 16.0°C • Variabile con schiarite';
  let casoleSummary = 'Min 10.2°C / Max 17.5°C • Poco nuvoloso';

  try {
    const bulletin = await fetchWeatherBulletin();
    if (bulletin?.weeklySummary?.days && bulletin.weeklySummary.days.length > 1) {
      const tomorrow = bulletin.weeklySummary.days[1];
      const ce = tomorrow.celico;
      const ca = tomorrow.casole;

      celicoSummary = `Celico (750m): Min ${ce.tempMin}°C / Max ${ce.tempMax}°C • ${ce.phenomenon.replace(/\s+/g, ' ').trim()}`;
      casoleSummary = `Casole (671m): Min ${ca.tempMin}°C / Max ${ca.tempMax}°C • ${ca.phenomenon.replace(/\s+/g, ' ').trim()}`;
    }
  } catch (err) {
    console.warn('Recupero bollettino per notifica serale con fallback:', err);
  }

  // Sound chime
  if (settings.soundEnabled) {
    playAlertChime('BOLLETTINO_SERALE');
  }

  const notificationTitle = 'Meteo Presila: Previsioni per Domani';
  const notificationBody = `${celicoSummary}\n${casoleSummary}\nTocca per consultare il bollettino completo.`;

  // Add to local history log
  const logItem: NotificationLogItem = {
    id: `BOLLETTINO-${Date.now()}`,
    alertId: 'bollettino-serale-domani',
    type: 'BOLLETTINO_SERALE',
    title: notificationTitle,
    body: `${celicoSummary} • ${casoleSummary}`,
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    isTest: options?.isTest
  };
  addToNotificationHistory(logItem);

  if (!options?.isTest) {
    setLastEveningBulletinDate(todayStr);
  }

  // Check if system notifications are allowed
  const permission = getBrowserNotificationPermission();
  if (permission !== 'granted') {
    return false;
  }

  const notificationOptions: NotificationOptions & { actions?: Array<{ action: string; title: string }> } = {
    body: notificationBody,
    icon: '/icon-192.png',
    badge: '/favicon.png',
    tag: 'meteo-casole-evening-bulletin',
    data: {
      url: '/#tab=bulletin&section=bollettino-domani',
      tab: 'bulletin',
      section: 'bollettino-domani'
    },
    actions: [
      { action: 'open_bulletin', title: 'Previsioni & Bollettino Presila' }
    ]
  };

  // Try Service Worker showNotification first (Required for PWA & mobile background)
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(notificationTitle, notificationOptions);
        return true;
      }
    } catch (e) {
      console.warn('Fallback a Notification standard per bollettino serale:', e);
    }
  }

  // Fallback to standard window Notification
  try {
    if ('Notification' in window) {
      const n = new Notification(notificationTitle, notificationOptions);
      n.onclick = () => {
        window.focus();
        window.location.hash = '#tab=bulletin&section=bollettino-domani';
        window.dispatchEvent(new CustomEvent('navigate-tab', { detail: { tab: 'bulletin', section: 'bollettino-domani' } }));
      };
      return true;
    }
  } catch (err) {
    console.warn('Impossibile mostrare notifica di sistema per bollettino serale:', err);
  }

  return false;
}

// Convert urlBase64 to Uint8Array for VAPID applicationServerKey
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registra il Service Worker (/sw.js) per abilitare notifiche Web Push anche con app/browser chiuso
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const host = window.location.hostname || '';
    const isDevHost = host === 'localhost' || host === '127.0.0.1' || host.startsWith('ais-dev-');
    if (isDevHost && 'caches' in window) {
      caches.keys().then((keys) => {
        keys.forEach((k) => {
          if (k.startsWith('meteo-presila-cache-')) {
            caches.delete(k).catch(() => {});
          }
        });
      }).catch(() => {});
    }
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    reg.update().catch(() => {});
    return reg;
  } catch (err) {
    console.warn('Avviso registrazione service worker:', err);
    return null;
  }
}

/**
 * Sottoscrive il dispositivo al protocollo Web Push del server (VAPID).
 * Permette di ricevere le notifiche programmate (es. Bollettino ore 20:00) anche ad app/browser chiuso.
 */
export async function subscribeToWebPushNotifications(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('Web Push non supportato in questo ambiente/browser');
    return false;
  }

  try {
    const permission = getBrowserNotificationPermission();
    if (permission !== 'granted') {
      return false;
    }

    await registerServiceWorker();
    const registration = await navigator.serviceWorker.ready;

    // Recupera la chiave pubblica VAPID dal backend
    const keyRes = await fetch('/api/push/vapid-public-key');
    if (!keyRes.ok) {
      throw new Error(`Impossibile ottenere chiave VAPID: HTTP ${keyRes.status}`);
    }
    const { publicKey } = await keyRes.json();
    if (!publicKey) {
      throw new Error('Chiave pubblica VAPID mancante');
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const convertedKey = urlBase64ToUint8Array(publicKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedKey
      });
    }

    // Invia la sottoscrizione al backend
    const subRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription)
    });

    if (!subRes.ok) {
      throw new Error(`Salvataggio sottoscrizione server fallito: HTTP ${subRes.status}`);
    }

    const data = await subRes.json();
    console.log('[Web Push] Sottoscrizione registrata con successo sul server. Totale iscritti:', data.count);
    return true;
  } catch (err: any) {
    console.warn('Avviso registrazione Web Push:', err?.message || err);
    return false;
  }
}

/**
 * Rimuove la sottoscrizione Web Push sia dal browser che dal backend
 */
export async function unsubscribeFromWebPushNotifications(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      try {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint })
        });
      } catch (e) {
        console.warn('Errore notifica unsubscribe al backend:', e);
      }
      await subscription.unsubscribe();
    }
    return true;
  } catch (err) {
    console.warn('Errore cancellazione sottoscrizione push:', err);
    return false;
  }
}

/**
 * Controlla se il dispositivo è attualmente registrato a Web Push e il numero di iscritti sul server
 */
export async function checkPushSubscriptionStatus(): Promise<{
  isSubscribed: boolean;
  hasServiceWorker: boolean;
  serverSubscribersCount: number;
  isScheduledReady: boolean;
}> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { isSubscribed: false, hasServiceWorker: false, serverSubscribersCount: 0, isScheduledReady: false };
  }

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    let isSubscribed = false;
    if (reg) {
      const sub = await reg.pushManager.getSubscription();
      isSubscribed = !!sub;
    }

    let serverSubscribersCount = 0;
    let isScheduledReady = false;
    try {
      const res = await fetch('/api/push/status');
      if (res.ok) {
        const json = await res.json();
        serverSubscribersCount = json.subscribersCount || 0;
        isScheduledReady = !!json.isScheduledReady;
      }
    } catch {
      // ignore
    }

    return {
      isSubscribed,
      hasServiceWorker: !!reg,
      serverSubscribersCount,
      isScheduledReady
    };
  } catch {
    return { isSubscribed: false, hasServiceWorker: false, serverSubscribersCount: 0, isScheduledReady: false };
  }
}

/**
 * Invia una notifica push server-side di test (simula l'invio programmato delle 20:00 ad app chiusa)
 */
export async function sendServerTestPush(): Promise<{ success: boolean; sent?: number; failed?: number; message?: string }> {
  try {
    const res = await fetch('/api/push/send-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, message: err?.message || 'Errore di connessione' };
  }
}

/**
 * Verifica schedulata per il Bollettino Serale quando l'app è aperta:
 * Controlla se sono scoccate le ore 20:00 (nella finestra 20:00 - 20:45) e invia il bollettino in-app se non ancora erogato oggi.
 * NOTA: Non scatta all'apertura dell'app in orari casuali o il giorno dopo!
 */
export async function checkEveningBulletinSchedule(): Promise<boolean> {
  const settings = getNotificationSettings();
  if (!settings.eveningBulletinEnabled) return false;

  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const targetHour = settings.eveningBulletinHour ?? 20;

  // Solo ed esclusivamente durante la fascia serale designata (20:00 - 20:45)
  // Questo impedisce l'invio tardivo anomalo se l'utente apre l'app a mezzanotte o il giorno dopo!
  if (currentHour !== targetHour || currentMinute > 45) {
    return false;
  }

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const lastSent = getLastEveningBulletinDate();
  if (lastSent === todayStr) {
    return false;
  }

  return await sendEveningBulletinNotification();
}

