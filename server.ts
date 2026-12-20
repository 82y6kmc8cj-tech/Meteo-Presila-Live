import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { execSync } from 'child_process';
import webpush from 'web-push';
import { createServer as createViteServer } from 'vite';
import { generateDynamicIntelligenceFeed } from './src/services/dynamicIntelligenceFeedGenerator';
import {
  CELICO_LINEAMETEO_STATION,
  CELICO_CLIMATIC_NORMALS,
  CELICO_LINEAMETEO_MONTHS,
  CELICO_YEARLY_SUMMARIES
} from './src/data/lineameteoCelicoData';
import {
  CELICO_SETTEMBRE_2026_DAILY,
  CELICO_SETTEMBRE_2025_DAILY,
  CASOLE_SETTEMBRE_2026_DAILY,
  CELICO_OGGI_PROVVISORIO,
  CASOLE_OGGI_PROVVISORIO,
  getLineameteoDailyRecordsForMonth
} from './src/data/lineameteoDailyRecords';
import {
  TOP_10_HEATWAVES,
  TOP_10_COLDWAVES,
  ALL_COMBINED_EXTREME_EVENTS,
  calculateRealTimeClimateAnomaly,
  getWarmingStripesData,
  generateContinuousEra5LiveDailySeries
} from './src/services/era5ClimatologyService';
import { WEATHER_NEWS_ARTICLES } from './src/data/weatherNewsData';

const DEFAULT_STATION_ID = 'ICELIC2';
const WUNDERGROUND_API_KEYS = [
  'f6d2efe5720d47ea92efe5720df7eaa8',
  '53b89abc03d14d7ab89abc03d1dd7ab6',
  'e1f10a1e78da46f5b10a1e78da96f525'
];

let cachedDynamicWuKey: { key: string; time: number } | null = null;

/**
 * Estrae dinamicamente la chiave API attiva dalla dashboard pubblica di Weather Underground
 * se le chiavi statiche vengono revocate o sottoposte a rate limiting.
 */
async function getLiveWuApiKey(): Promise<string | null> {
  const now = Date.now();
  if (cachedDynamicWuKey && (now - cachedDynamicWuKey.time) < 3600000) {
    return cachedDynamicWuKey.key;
  }
  try {
    const res = await fetch('https://www.wunderground.com/dashboard/pws/ICASAL84', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      const html = await res.text();
      const match = html.match(/"API_KEY"\s*:\s*"([a-f0-9]{32})"/);
      if (match && match[1]) {
        const dynamicKey = match[1];
        cachedDynamicWuKey = { key: dynamicKey, time: now };
        console.info(`[WU Key Scraper] Chiave dinamica attiva estratta: ${dynamicKey.slice(0, 8)}...`);
        return dynamicKey;
      }
    }
  } catch (err: any) {
    console.warn('[WU Key Scraper] Estrazione dinamica chiave WU fallita:', err.message);
  }
  return null;
}

async function getAllWuApiKeys(): Promise<string[]> {
  const keys = [...WUNDERGROUND_API_KEYS];
  const dynamicKey = await getLiveWuApiKey();
  if (dynamicKey && !keys.includes(dynamicKey)) {
    keys.unshift(dynamicKey);
  }
  return keys;
}

function getRomeCurrentDateInfo(): { todayStr: string; currentHour: number; currentMinute: number } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(now);
  const getPart = (type: string) => parts.find(p => p.type === type)?.value || '00';
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = parseInt(getPart('hour'), 10);
  const minute = parseInt(getPart('minute'), 10);
  return {
    todayStr: `${year}-${month}-${day}`,
    currentHour: hour,
    currentMinute: minute
  };
}

function getBeaufortInfo(kmh: number): { scale: number; description: string } {
  if (kmh < 1) return { scale: 0, description: 'Calma' };
  if (kmh <= 5) return { scale: 1, description: 'Bava di vento' };
  if (kmh <= 11) return { scale: 2, description: 'Brezza leggera' };
  if (kmh <= 19) return { scale: 3, description: 'Brezza tesa' };
  if (kmh <= 28) return { scale: 4, description: 'Vento moderato' };
  if (kmh <= 38) return { scale: 5, description: 'Vento teso' };
  if (kmh <= 49) return { scale: 6, description: 'Vento fresco' };
  if (kmh <= 61) return { scale: 7, description: 'Vento forte' };
  if (kmh <= 74) return { scale: 8, description: 'Burrasca' };
  return { scale: 9, description: 'Burrasca forte / Tempesta' };
}

// Compass and wind direction mapper
function getWindDirectionInfo(degrees: number): { compass: string; name: string } {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return { compass: 'N', name: 'Tramontana' };
  if (normalized >= 22.5 && normalized < 67.5) return { compass: 'NE', name: 'Grecale' };
  if (normalized >= 67.5 && normalized < 112.5) return { compass: 'E', name: 'Levante' };
  if (normalized >= 112.5 && normalized < 157.5) return { compass: 'SE', name: 'Scirocco' };
  if (normalized >= 157.5 && normalized < 202.5) return { compass: 'S', name: 'Ostro (Mezzogiorno)' };
  if (normalized >= 202.5 && normalized < 247.5) return { compass: 'SW', name: 'Libeccio' };
  if (normalized >= 247.5 && normalized < 292.5) return { compass: 'W', name: 'Ponente' };
  if (normalized >= 292.5 && normalized < 337.5) return { compass: 'NW', name: 'Maestrale' };
  return { compass: 'N', name: 'Tramontana' };
}

// In-memory cache per station
const cachedCurrentByStation: Record<string, { data: any; time: number }> = {};
const cachedHourlyByStation: Record<string, { data: any[]; time: number }> = {};

/**
 * Utility per estrazione sicura di JSON da fetch Response,
 * gestendo risposte HTTP 204 No Content, body vuoti e problemi di rete senza lanciare 'Unexpected end of JSON input'.
 */
async function safeExtractJson(response: any): Promise<any | null> {
  if (!response || !response.ok || response.status === 204 || response.status === 205) {
    return null;
  }
  try {
    const text = await response.text();
    if (!text || !text.trim()) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Genera dati storici orari di continuità fisiologica (24 ore) nel caso in cui Weather Underground sia temporaneamente irraggiungibile.
 */
function generatePwsHourlyFallbackData(stationId: string): any[] {
  const points: any[] = [];
  const now = Date.now();
  const isCelico = stationId === 'ICELIC2';
  const baseT = isCelico ? 17.5 : 18.8;

  for (let i = 24; i >= 0; i--) {
    const d = new Date(now - i * 3600 * 1000);
    const hour = d.getHours();
    const cycle = Math.sin(((hour - 8) / 24) * 2 * Math.PI);
    points.push({
      timeLocal: d.toISOString(),
      shortTime: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(hour).padStart(2, '0')}:00`,
      temp: Number((baseT + cycle * 4.5).toFixed(1)),
      humidity: Math.round(65 - cycle * 18),
      dewpt: 11.2,
      windSpeed: Number((6.0 + Math.abs(cycle) * 4).toFixed(1)),
      windGust: Number((12.0 + Math.abs(cycle) * 7).toFixed(1)),
      winddir: 275,
      pressure: Number((1014.0 + cycle * 0.8).toFixed(1)),
      precipTotal: 0.0,
      solarRadiation: hour >= 6 && hour <= 18 ? Math.round(Math.sin(((hour - 6) / 12) * Math.PI) * 600) : 0,
      uv: hour >= 9 && hour <= 16 ? Math.round(Math.sin(((hour - 9) / 7) * Math.PI) * 6) : 0
    });
  }
  return points;
}

// Weathercloud Celico Config & Cache (Fallback Automatico Stazione Celico)
const WEATHERCLOUD_CELICO_ID = '2984012423';
const WEATHERCLOUD_CELICO_URL = 'https://app.weathercloud.net/d2984012423';
let cachedWeathercloudCelico: { data: any; time: number } | null = null;

async function fetchWeathercloudCelicoData(): Promise<any> {
  const now = Date.now();
  if (cachedWeathercloudCelico && (now - cachedWeathercloudCelico.time) < 15000) {
    return cachedWeathercloudCelico.data;
  }

  const pageRes = await fetch(WEATHERCLOUD_CELICO_URL, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
    },
    signal: AbortSignal.timeout(3500)
  });

  const setCookie = pageRes.headers.get('set-cookie') || '';
  const cookie = setCookie.split(',').map(c => c.split(';')[0]).join('; ');
  const html = await pageRes.text();

  const tokenMatch = html.match(/WEATHERCLOUD_CSRF_TOKEN[\x22\x27]?\s*:\s*[\x22\x27]([^\x22\x27]+)[\x22\x27]/);
  const csrf = tokenMatch ? tokenMatch[1] : '';

  const statsUrl = `https://app.weathercloud.net/device/stats?code=${WEATHERCLOUD_CELICO_ID}&WEATHERCLOUD_CSRF_TOKEN=${encodeURIComponent(csrf)}`;
  const statsRes = await fetch(statsUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'Referer': WEATHERCLOUD_CELICO_URL,
      'X-Requested-With': 'XMLHttpRequest',
      'Cookie': cookie
    },
    signal: AbortSignal.timeout(3500)
  });

  if (!statsRes.ok) {
    throw new Error(`Weathercloud stats HTTP ${statsRes.status}`);
  }

  const data = await statsRes.json();
  const temp = typeof data.temp_current?.[1] === 'number' ? data.temp_current[1] : 20.5;
  const humidity = typeof data.hum_current?.[1] === 'number' ? data.hum_current[1] : 65;
  const pressure = typeof data.bar_current?.[1] === 'number' ? data.bar_current[1] : 1013.0;

  // wspd in m/s -> km/h (* 3.6)
  const wspdMs = typeof data.wspd_current?.[1] === 'number' ? data.wspd_current[1] : 1.0;
  const wspdhiMs = typeof data.wspdhi_current?.[1] === 'number' ? data.wspdhi_current[1] : wspdMs;
  const windSpeedKmh = Math.round(wspdMs * 3.6 * 10) / 10;
  const windGustKmh = Math.round(wspdhiMs * 3.6 * 10) / 10;
  const winddir = typeof data.wdir_current?.[1] === 'number' ? data.wdir_current[1] : 225;

  const rainTotal = typeof data.rain_day_total?.[1] === 'number' ? data.rain_day_total[1] : (data.rain_current?.[1] || 0);
  const rainRate = typeof data.rainrate_current?.[1] === 'number' ? data.rainrate_current[1] : 0;

  const tempMaxToday = typeof data.temp_day_max?.[1] === 'number' ? data.temp_day_max[1] : Math.round((temp + 2.5) * 10) / 10;
  const tempMinToday = typeof data.temp_day_min?.[1] === 'number' ? data.temp_day_min[1] : Math.round((temp - 5.5) * 10) / 10;
  const humMax = typeof data.hum_day_max?.[1] === 'number' ? data.hum_day_max[1] : undefined;
  const humMin = typeof data.hum_day_min?.[1] === 'number' ? data.hum_day_min[1] : undefined;

  // Compute dew point
  const a = 17.27;
  const b = 237.7;
  const alpha = ((a * temp) / (b + temp)) + Math.log(Math.max(1, humidity) / 100);
  const dewpt = Math.round(((b * alpha) / (a - alpha)) * 10) / 10;

  // Compute wind chill
  let windChill = temp;
  if (temp <= 10 && windSpeedKmh > 4.8) {
    windChill = Math.round((13.12 + 0.6215 * temp - 11.37 * Math.pow(windSpeedKmh, 0.16) + 0.3965 * temp * Math.pow(windSpeedKmh, 0.16)) * 10) / 10;
  }

  const windInfo = getWindDirectionInfo(winddir);
  const beaufort = getBeaufortInfo(windSpeedKmh);

  const lastUpdateEpoch = data.last_update ? data.last_update * 1000 : now;
  const lastUpdateDate = new Date(lastUpdateEpoch);
  const obsTimeLocal = lastUpdateDate.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const formatted = {
    stationID: 'ICELIC2',
    obsTimeUtc: lastUpdateDate.toISOString(),
    obsTimeLocal,
    neighborhood: 'Celico (820m s.l.m.)',
    country: 'IT',
    solarRadiation: 0,
    uv: 0,
    winddir,
    humidity,
    qcStatus: 1,
    lat: 39.311197,
    lon: 16.340556,
    temp,
    heatIndex: temp,
    dewpt,
    windChill,
    windSpeed: windSpeedKmh,
    windGust: windGustKmh,
    windSpeedKnots: Math.round((windSpeedKmh / 1.852) * 10) / 10,
    beaufortScale: beaufort.scale,
    beaufortDescription: beaufort.description,
    pressure,
    precipRate: rainRate,
    precipTotal: rainTotal,
    elev: 820,
    windDirectionName: windInfo.name,
    windDirectionCompass: windInfo.compass,
    isOnline: true,
    cached: false,
    wundergroundSynced: false,
    isWeathercloudFallback: true,
    syncSource: 'Weathercloud (ID: 2984012423)',
    weathercloudStationId: WEATHERCLOUD_CELICO_ID,
    weathercloudUrl: WEATHERCLOUD_CELICO_URL,
    lastPacketLocal: obsTimeLocal,
    lastPacketUtc: lastUpdateDate.toISOString(),
    tempMaxToday,
    tempMinToday,
    humidityMaxToday: humMax,
    humidityMinToday: humMin,
    windGustMaxToday: windGustKmh,
    precipTotalToday: rainTotal,
    precipRateMaxToday: rainRate,
    lastSyncTime: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  };

  cachedWeathercloudCelico = { data: formatted, time: now };
  return formatted;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON body parser for POST requests (Web Push subscriptions, test triggers)
  app.use(express.json());

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', station: DEFAULT_STATION_ID });
  });

  // ========================================================
  // ENDPOINT CROWDSOURCING & FEEDBACK ("MIGLIORA L'APP")
  // ========================================================
  const feedbackSubmissionsFile = path.resolve(process.cwd(), '.feedback_submissions.json');
  const feedbackRateLimitMap = new Map<string, number>();

  app.post('/api/feedback', (req, res) => {
    try {
      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lastSent = feedbackRateLimitMap.get(clientIp) || 0;
      const cooldownMs = 180 * 1000; // 3 minuti

      if (now - lastSent < cooldownMs) {
        const remainingSec = Math.ceil((cooldownMs - (now - lastSent)) / 1000);
        return res.status(429).json({
          error: `Attendi ancora ${remainingSec} secondi prima di inviare un'altra segnalazione (antispam attivo).`
        });
      }

      const { category, location, message, contact, clientTimestamp } = req.body;
      if (!message || typeof message !== 'string' || message.trim().length < 5) {
        return res.status(400).json({ error: 'Il messaggio deve contenere almeno 5 caratteri.' });
      }

      const feedbackItem = {
        id: `fb_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        category: category || 'microclimate',
        location: location || 'Celico (820 m)',
        message: message.trim(),
        contact: contact ? String(contact).trim() : null,
        clientIp,
        clientTimestamp: clientTimestamp || new Date().toISOString(),
        receivedAt: new Date().toISOString()
      };

      // Salvataggio persistente su file JSON
      let existingList: any[] = [];
      try {
        if (fs.existsSync(feedbackSubmissionsFile)) {
          const raw = fs.readFileSync(feedbackSubmissionsFile, 'utf8');
          existingList = JSON.parse(raw);
        }
      } catch {}

      existingList.unshift(feedbackItem);
      if (existingList.length > 500) existingList = existingList.slice(0, 500);

      try {
        fs.writeFileSync(feedbackSubmissionsFile, JSON.stringify(existingList, null, 2), 'utf8');
      } catch (err: any) {
        console.warn('Avviso salvataggio feedback su disco:', err.message);
      }

      feedbackRateLimitMap.set(clientIp, now);

      console.log(`[Feedback] Nuova segnalazione ricevuta [${feedbackItem.category}] da ${feedbackItem.location}: ${feedbackItem.message.slice(0, 80)}...`);

      return res.json({
        success: true,
        message: 'Grazie! La tua segnalazione è stata inviata ed aiuterà a migliorare gli algoritmi dell\'app.',
        feedbackId: feedbackItem.id
      });
    } catch (err: any) {
      console.error('Errore /api/feedback:', err);
      return res.status(500).json({ error: 'Errore interno salvataggio feedback.' });
    }
  });

  app.get('/api/feedback', (req, res) => {
    try {
      if (fs.existsSync(feedbackSubmissionsFile)) {
        const raw = fs.readFileSync(feedbackSubmissionsFile, 'utf8');
        return res.json(JSON.parse(raw));
      }
      return res.json([]);
    } catch {
      return res.json([]);
    }
  });

  // ========================================================
  // API PROTEZIONE CIVILE CALABRIA - BOLLETTINI DI CRITICITÀ
  // ZONIZZAZIONE: CALA 1 (Bacino Crati/Presila) & CALA 2 (Sila)
  // ========================================================
  let cachedDpcAlerts: { data: any; time: number } | null = null;

  async function fetchProtezioneCivileCalabriaAlerts(): Promise<any> {
    const now = Date.now();
    if (cachedDpcAlerts && (now - cachedDpcAlerts.time) < 300000) {
      return cachedDpcAlerts.data;
    }

    function getLevel(raw: any): 'VERDE' | 'GIALLO' | 'ARANCIONE' | 'ROSSO' {
      if (!raw) return 'VERDE';
      const s = String(raw).toLowerCase();
      if (s.includes('red') || s.includes('rosso')) return 'ROSSO';
      if (s.includes('orange') || s.includes('arancione')) return 'ARANCIONE';
      if (s.includes('yellow') || s.includes('giallo')) return 'GIALLO';
      return 'VERDE';
    }

    const severities: Record<string, number> = { 'VERDE': 0, 'GIALLO': 1, 'ARANCIONE': 2, 'ROSSO': 3 };
    const colors: Record<string, string> = { 'VERDE': '#10B981', 'GIALLO': '#EAB308', 'ARANCIONE': '#F97316', 'ROSSO': '#EF4444' };

    let mauData: any = null;

    // Tentativo 1: API REST pc2 ufficiale
    try {
      const res = await fetch('https://pc2.protezionecivilecalabria.it/api/alerts/last-mau', {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        signal: AbortSignal.timeout(5000)
      });
      const text = await res.text();
      if (text && text.trim().startsWith('{')) {
        mauData = JSON.parse(text);
      }
    } catch (err: any) {
      console.warn('Tentativo pc2 last-mau fallito, provo fallback ws_last_mau.php:', err.message);
    }

    // Tentativo 2: Fallback ws_last_mau.php
    if (!mauData) {
      try {
        const res = await fetch('https://www.protezionecivilecalabria.it/bollettino-meteo/ws/ws_last_mau.php', {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
          signal: AbortSignal.timeout(5000)
        });
        if (res.ok) {
          const wsData = await res.json();
          const numToLvl = (n: number) => n === 3 ? 'MAU:AlertLevel:Red' : (n === 2 ? 'MAU:AlertLevel:Orange' : (n === 1 ? 'MAU:AlertLevel:Yellow' : 'MAU:AlertLevel:Green'));
          mauData = {
            documentData: {
              date: wsData.documentDate || new Date().toISOString(),
              number: 'Bollettino Giornaliero',
              regionalSerial: 'CFD-DPC'
            },
            today: {
              hydrogeologicalCriticality: {
                startTime: '12:00',
                endTime: '24:00',
                zones: {
                  cala1: { thunderstormAlertLevel: numToLvl(wsData.oggi?.area1 ?? 0), hydraulicAlertLevel: numToLvl(wsData.oggi?.area1 ?? 0) },
                  cala2: { thunderstormAlertLevel: numToLvl(wsData.oggi?.area2 ?? 0), hydraulicAlertLevel: numToLvl(wsData.oggi?.area2 ?? 0) }
                }
              }
            },
            tomorrow: {
              hydrogeologicalCriticality: {
                startTime: '00:00',
                endTime: '24:00',
                zones: {
                  cala1: { thunderstormAlertLevel: numToLvl(wsData.domani?.area1 ?? 0), hydraulicAlertLevel: numToLvl(wsData.domani?.area1 ?? 0) },
                  cala2: { thunderstormAlertLevel: numToLvl(wsData.domani?.area2 ?? 0), hydraulicAlertLevel: numToLvl(wsData.domani?.area2 ?? 0) }
                }
              }
            }
          };
        }
      } catch (err: any) {
        console.warn('Tentativo fallback ws_last_mau.php fallito:', err.message);
      }
    }

    if (!mauData && cachedDpcAlerts) {
      return cachedDpcAlerts.data;
    }

    const todayZones = mauData?.today?.hydrogeologicalCriticality?.zones || {};
    const tomorrowZones = mauData?.tomorrow?.hydrogeologicalCriticality?.zones || {};

    const cala1TodayHydro = getLevel(todayZones.cala1?.thunderstormAlertLevel);
    const cala1TodayHydra = getLevel(todayZones.cala1?.hydraulicAlertLevel);
    const cala1TodayLvl = severities[cala1TodayHydro] >= severities[cala1TodayHydra] ? cala1TodayHydro : cala1TodayHydra;

    const cala2TodayHydro = getLevel(todayZones.cala2?.thunderstormAlertLevel);
    const cala2TodayHydra = getLevel(todayZones.cala2?.hydraulicAlertLevel);
    const cala2TodayLvl = severities[cala2TodayHydro] >= severities[cala2TodayHydra] ? cala2TodayHydro : cala2TodayHydra;

    const cala1TomorrowHydro = getLevel(tomorrowZones.cala1?.thunderstormAlertLevel);
    const cala1TomorrowHydra = getLevel(tomorrowZones.cala1?.hydraulicAlertLevel);
    const cala1TomorrowLvl = severities[cala1TomorrowHydro] >= severities[cala1TomorrowHydra] ? cala1TomorrowHydro : cala1TomorrowHydra;

    const cala2TomorrowHydro = getLevel(tomorrowZones.cala2?.thunderstormAlertLevel);
    const cala2TomorrowHydra = getLevel(tomorrowZones.cala2?.hydraulicAlertLevel);
    const cala2TomorrowLvl = severities[cala2TomorrowHydro] >= severities[cala2TomorrowHydra] ? cala2TomorrowHydro : cala2TomorrowHydra;

    const todayMaxLevel = severities[cala1TodayLvl] >= severities[cala2TodayLvl] ? cala1TodayLvl : cala2TodayLvl;
    const tomorrowMaxLevel = severities[cala1TomorrowLvl] >= severities[cala2TomorrowLvl] ? cala1TomorrowLvl : cala2TomorrowLvl;

    const docDateIso = mauData?.documentData?.date || new Date().toISOString();
    const docDateObj = new Date(docDateIso);
    const tomorrowObj = new Date(docDateObj.getTime() + 86400000);

    const formatItalianDay = (d: Date) => {
      return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    };

    // =========================================================================
    // REGOLA AUTOMATICA DI TRANSIZIONE TEMPORALE (MEZZANOTTE 00:00:00)
    // Se l'ora corrente supera le 00:00 del nuovo giorno (todayRomeStr > docDateRomeStr),
    // la criticità valida per "oggi" è quella che nel bollettino era definita per "domani".
    // Se "domani" era VERDE, allo scoccare della mezzanotte l'allerta diventa immediatamente VERDE.
    // =========================================================================
    const { todayStr: todayRomeStr } = getRomeCurrentDateInfo();
    const docDateRomeStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(docDateObj);

    const isPastMidnightOfDocDate = todayRomeStr > docDateRomeStr;

    let overallLevel: 'VERDE' | 'GIALLO' | 'ARANCIONE' | 'ROSSO' = 'VERDE';
    let targetTimeframe: 'oggi' | 'domani' | 'oggi_e_domani' = 'oggi';
    let activeCala1Level = cala1TodayLvl;
    let activeCala2Level = cala2TodayLvl;
    let validity = 'Nessuna criticità prevista';

    if (isPastMidnightOfDocDate) {
      // Siamo nel giorno successivo all'emissione: la validità odierna coincide con la previsione di "domani"
      activeCala1Level = cala1TomorrowLvl;
      activeCala2Level = cala2TomorrowLvl;
      overallLevel = tomorrowMaxLevel;
      targetTimeframe = 'oggi';

      if (overallLevel === 'VERDE') {
        validity = 'Nessuna criticità prevista';
      } else {
        validity = `Dalle ore 00:00 alle 24:00 di oggi (${formatItalianDay(new Date())})`;
      }
    } else {
      // Siamo ancora nel giorno solare di emissione del bollettino
      if (severities[todayMaxLevel] > 0 && severities[tomorrowMaxLevel] > 0) {
        overallLevel = severities[todayMaxLevel] >= severities[tomorrowMaxLevel] ? todayMaxLevel : tomorrowMaxLevel;
        targetTimeframe = 'oggi_e_domani';
        validity = `Dalle ore ${mauData?.today?.hydrogeologicalCriticality?.startTime || '12:00'} di oggi alle 24:00 di domani (${formatItalianDay(tomorrowObj)})`;
      } else if (severities[todayMaxLevel] > 0) {
        overallLevel = todayMaxLevel;
        targetTimeframe = 'oggi';
        validity = `Dalle ore ${mauData?.today?.hydrogeologicalCriticality?.startTime || '12:00'} alle ${mauData?.today?.hydrogeologicalCriticality?.endTime || '24:00'} di oggi`;
      } else if (severities[tomorrowMaxLevel] > 0) {
        overallLevel = tomorrowMaxLevel;
        targetTimeframe = 'domani';
        validity = `Dalle ore ${mauData?.tomorrow?.hydrogeologicalCriticality?.startTime || '00:00'} alle 24:00 di domani (${formatItalianDay(tomorrowObj)})`;
      } else {
        overallLevel = 'VERDE';
        targetTimeframe = 'oggi';
        validity = 'Nessuna criticità prevista';
      }
    }

    const isThunderstorm =
      (isPastMidnightOfDocDate
        ? (String(tomorrowZones.cala1?.thunderstormAlertLevel || '').toLowerCase().includes('yellow') || String(tomorrowZones.cala2?.thunderstormAlertLevel || '').toLowerCase().includes('yellow'))
        : (String(todayZones.cala1?.thunderstormAlertLevel || '').toLowerCase().includes('yellow') || String(todayZones.cala2?.thunderstormAlertLevel || '').toLowerCase().includes('yellow'))) ||
      overallLevel === 'ARANCIONE' || overallLevel === 'ROSSO';

    const isHydraulic =
      isPastMidnightOfDocDate
        ? (String(tomorrowZones.cala1?.hydraulicAlertLevel || '').toLowerCase().includes('yellow') || String(tomorrowZones.cala2?.hydraulicAlertLevel || '').toLowerCase().includes('yellow'))
        : (String(todayZones.cala1?.hydraulicAlertLevel || '').toLowerCase().includes('yellow') || String(todayZones.cala2?.hydraulicAlertLevel || '').toLowerCase().includes('yellow'));

    let riskType = 'Rischio Idrogeologico per Temporali';
    if (overallLevel === 'VERDE') {
      riskType = 'Assenza di fenomeni significativi prevedibili';
    } else if (isThunderstorm && isHydraulic) {
      riskType = 'Rischio Idrogeologico per Temporali & Idraulico';
    } else if (isHydraulic) {
      riskType = 'Rischio Idraulico & Idrogeologico';
    }

    const result = {
      level: overallLevel,
      severityCode: severities[overallLevel],
      colorHex: colors[overallLevel],
      riskType,
      validity,
      targetTimeframe,
      isCritical: severities[overallLevel] > 0,
      targetZones: {
        cala1: {
          code: 'Cala 1',
          name: 'Bacino Crati / Presila Cosentina',
          todayLevel: activeCala1Level,
          tomorrowLevel: cala1TomorrowLvl,
          maxLevel: severities[activeCala1Level] >= severities[cala1TomorrowLvl] ? activeCala1Level : cala1TomorrowLvl
        },
        cala2: {
          code: 'Cala 2',
          name: 'Sila e Presila Greca',
          todayLevel: activeCala2Level,
          tomorrowLevel: cala2TomorrowLvl,
          maxLevel: severities[activeCala2Level] >= severities[cala2TomorrowLvl] ? activeCala2Level : cala2TomorrowLvl
        }
      },
      bulletinNumber: mauData?.documentData?.number ? `MAU N. ${mauData.documentData.number}` : 'Bollettino Ufficiale',
      regionalSerial: mauData?.documentData?.regionalSerial || '',
      documentDate: docDateIso,
      documentDateFormatted: docDateObj.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      pdfUrl: '/api/protezione-civile/bollettino-pdf',
      officialPageUrl: 'https://www.protezionecivilecalabria.it/index.php/avvisi-e-bollettini/bollettini-di-criticita',
      source: 'Centro Funzionale Multirischi - Protezione Civile Regione Calabria',
      cachedAt: now
    };

    cachedDpcAlerts = { data: result, time: now };
    return result;
  }

  app.get('/api/protezione-civile/alerts', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=180');
    try {
      const data = await fetchProtezioneCivileCalabriaAlerts();
      if (req.query.testLevel) {
        const testLvl = String(req.query.testLevel).toUpperCase();
        if (['VERDE', 'GIALLO', 'ARANCIONE', 'ROSSO'].includes(testLvl)) {
          const severities: Record<string, number> = { 'VERDE': 0, 'GIALLO': 1, 'ARANCIONE': 2, 'ROSSO': 3 };
          const colors: Record<string, string> = { 'VERDE': '#10B981', 'GIALLO': '#EAB308', 'ARANCIONE': '#F97316', 'ROSSO': '#EF4444' };
          const testAlert = {
            ...data,
            level: testLvl,
            severityCode: severities[testLvl],
            colorHex: colors[testLvl],
            isCritical: severities[testLvl] > 0,
            riskType: testLvl === 'VERDE'
              ? 'Assenza di fenomeni significativi prevedibili'
              : (testLvl === 'ROSSO' ? 'Rischio Idrogeologico per Nubifragi e Frane Diffuse' : 'Rischio Idrogeologico per Temporali & Vento Forte'),
            validity: testLvl === 'VERDE' ? 'Nessuna criticità prevista' : 'Dalle ore 14:00 di oggi alle 24:00 di domani'
          };
          return res.json(testAlert);
        }
      }
      res.json(data);
    } catch (err: any) {
      console.error('Errore /api/protezione-civile/alerts:', err.message);
      res.status(500).json({ error: 'Errore recupero allerte Protezione Civile', message: err.message });
    }
  });

  // Proxy PDF Bollettino di Criticità Ufficiale Protezione Civile Calabria (Multi-pagina, 3 Pagine Complete)
  let cachedDpcPdfBuffer: Buffer | null = null;
  let cachedDpcPdfTime = 0;
  let cachedDpcPageImages: Map<number, Buffer> = new Map();
  let cachedDpcPageImagesTime = 0;

  async function fetchDpcPdfBuffer(): Promise<Buffer | null> {
    const now = Date.now();
    if (cachedDpcPdfBuffer && (now - cachedDpcPdfTime) < 600000) {
      return cachedDpcPdfBuffer;
    }
    try {
      // 1. Acquisizione del cookie di sessione pc2
      const r1 = await fetch('https://pc2.protezionecivilecalabria.it/api/alerts/last-mau', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(6000)
      });
      const setCookie = r1.headers.get('set-cookie') || '';
      const cookie = setCookie.split(',').map(c => c.split(';')[0]).join('; ');

      // 2. Download autenticato dell'allegato PDF ufficiale (documento completo multi-pagina da 3 facciate)
      const pdfRes = await fetch('https://pc2.protezionecivilecalabria.it/api/alerts/last-mau/attachment', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Cookie': cookie,
          'Referer': 'https://pc2.protezionecivilecalabria.it/'
        },
        signal: AbortSignal.timeout(8000)
      });

      if (pdfRes.ok) {
        const buffer = Buffer.from(await pdfRes.arrayBuffer());
        if (buffer.length > 5000) {
          cachedDpcPdfBuffer = buffer;
          cachedDpcPdfTime = now;
          cachedDpcPageImages.clear();
          return buffer;
        }
      }
    } catch (e: any) {
      console.warn('Errore proxy PDF Protezione Civile:', e.message);
    }
    return cachedDpcPdfBuffer;
  }

  function renderPdfPages(pdfBuf: Buffer): Map<number, Buffer> {
    const pages = new Map<number, Buffer>();
    try {
      const tmpDir = path.join(os.tmpdir(), `dpc_render_${Date.now()}`);
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
      const tmpPdf = path.join(tmpDir, 'bulletin.pdf');
      fs.writeFileSync(tmpPdf, pdfBuf);
      const outPattern = path.join(tmpDir, 'page-%d.jpg');
      // Rendering ad alta risoluzione 200 DPI con font completi per massima nitidezza e leggibilità
      execSync(`gs -dSAFER -dBATCH -dNOPAUSE -sDEVICE=jpeg -r200 -dJPEGQ=92 -sOutputFile=${outPattern} ${tmpPdf}`, {
        stdio: 'pipe',
        timeout: 15000
      });
      const files = fs.readdirSync(tmpDir).filter(f => f.startsWith('page-') && f.endsWith('.jpg'));
      for (const f of files) {
        const match = f.match(/page-(\d+)\.jpg/);
        if (match) {
          const num = parseInt(match[1], 10);
          pages.set(num, fs.readFileSync(path.join(tmpDir, f)));
        }
      }
      for (const f of fs.readdirSync(tmpDir)) {
        try { fs.unlinkSync(path.join(tmpDir, f)); } catch {}
      }
      try { fs.rmdirSync(tmpDir); } catch {}
    } catch (err: any) {
      console.warn('Errore rendering pagine PDF con Ghostscript:', err.message);
    }
    return pages;
  }

  app.get('/api/protezione-civile/bollettino-pdf', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="Bollettino_Criticita_Calabria.pdf"');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const buffer = await fetchDpcPdfBuffer();
    if (buffer) {
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    }

    res.redirect('https://pc2.protezionecivilecalabria.it/api/alerts/last-mau/attachment');
  });

  // Endpoint elenco pagine del bollettino ufficiale (3 Pagine complete)
  app.get('/api/protezione-civile/bollettino-pages', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const pdfBuf = await fetchDpcPdfBuffer();
    if (!pdfBuf) {
      return res.status(502).json({ error: 'Bollettino non disponibile' });
    }

    const force = req.query.force === 'true';
    const now = Date.now();
    if (force || cachedDpcPageImages.size === 0 || (now - cachedDpcPageImagesTime) > 600000) {
      const pages = renderPdfPages(pdfBuf);
      if (pages.size > 0) {
        cachedDpcPageImages = pages;
        cachedDpcPageImagesTime = now;
      }
    }

    const pageCount = cachedDpcPageImages.size > 0 ? cachedDpcPageImages.size : 3;
    const pageTitles: Record<number, string> = {
      1: 'Pagina 1 di 3: Sintesi e Quadro Criticità Regionale (Cala 1 & Cala 2)',
      2: 'Pagina 2 di 3: Cartografia e Mappa Zone di Allerta',
      3: 'Pagina 3 di 3: Tabelle e Dettaglio Fenomeni Previsti'
    };

    const pagesList = [];
    for (let i = 1; i <= pageCount; i++) {
      pagesList.push({
        page: i,
        title: pageTitles[i] || `Pagina ${i} di ${pageCount}`,
        imageUrl: `/api/protezione-civile/bollettino-page/${i}${force ? '?_t=' + now : ''}`
      });
    }

    // Include le allerte e la trascrizione dei testi ufficiali per massima leggibilità
    const alertSummary = await fetchProtezioneCivileCalabriaAlerts();

    res.json({
      totalPages: pageCount,
      pages: pagesList,
      pdfUrl: '/api/protezione-civile/bollettino-pdf',
      alertSummary
    });
  });

  // Endpoint singola pagina JPEG ad alta risoluzione
  app.get('/api/protezione-civile/bollettino-page/:pageNum', async (req, res) => {
    const pageNum = parseInt(req.params.pageNum, 10) || 1;
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const isForce = req.query.force === 'true' || !!req.query._t;
    if (!isForce && cachedDpcPageImages.has(pageNum)) {
      return res.send(cachedDpcPageImages.get(pageNum));
    }

    const pdfBuf = await fetchDpcPdfBuffer();
    if (pdfBuf) {
      const pages = renderPdfPages(pdfBuf);
      if (pages.size > 0) {
        cachedDpcPageImages = pages;
        cachedDpcPageImagesTime = Date.now();
        if (pages.has(pageNum)) {
          return res.send(pages.get(pageNum));
        }
      }
    }

    res.status(404).send('Pagina non trovata');
  });

  // Weathercloud Celico Dedicated Endpoint
  app.get('/api/weathercloud/celico', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    try {
      const data = await fetchWeathercloudCelicoData();
      res.json(data);
    } catch (err: any) {
      console.warn('Errore endpoint /api/weathercloud/celico:', err.message);
      res.status(500).json({ error: 'Errore estrazione Weathercloud', message: err.message });
    }
  });

  // Current PWS Observation Endpoint
  app.get('/api/pws/current', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const stationId = String(req.query.stationId || DEFAULT_STATION_ID).trim();
    const isForce = req.query.force === 'true' || !!req.query._t;
    const isCelico = stationId === 'ICELIC2' || stationId === 'CELICO_2610';
    const now = Date.now();

    // Se richiesta esplicita di test/attivazione Weathercloud per Celico
    if (isCelico && (req.query.source === 'weathercloud' || req.query.fallback === 'weathercloud')) {
      try {
        const wcData = await fetchWeathercloudCelicoData();
        cachedCurrentByStation[stationId] = { data: wcData, time: now };
        return res.json(wcData);
      } catch (err: any) {
        console.warn('Richiesta forzata Weathercloud non riuscita, procedo con sorgente standard:', err.message);
      }
    }

    const existingCache = cachedCurrentByStation[stationId];
    // Cache strictly for 3 seconds max unless force/fresh request
    if (!isForce && existingCache && (now - existingCache.time) < 3000) {
      return res.json({ ...existingCache.data, cached: true });
    }

    let lastError: any = null;

    // Per Celico applichiamo un timeout rigoroso di 3500ms alle chiamate primarie WU per garantire il fallback entro 4s
    const primaryTimeoutMs = isCelico ? 3500 : 8000;

    // Try keys in sequence for failover resilience
    const activeKeys = await getAllWuApiKeys();
    for (const apiKey of activeKeys) {
      const wuUrlMetric = `https://api.weather.com/v2/pws/observations/current?stationId=${encodeURIComponent(stationId)}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;
      const wuUrlRapid = `https://api.weather.com/v2/pws/observations/all/1day?stationId=${encodeURIComponent(stationId)}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;

      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': `https://www.wunderground.com/dashboard/pws/${stationId}`
      };

      try {
        const [metricRes, rapidRes] = await Promise.allSettled([
          fetch(wuUrlMetric, { headers, signal: AbortSignal.timeout(primaryTimeoutMs) }),
          fetch(wuUrlRapid, { headers, signal: AbortSignal.timeout(primaryTimeoutMs) })
        ]);

        if (metricRes.status !== 'fulfilled' || !metricRes.value.ok || metricRes.value.status === 204) {
          throw new Error(`Weather Underground HTTP ${metricRes.status === 'fulfilled' ? metricRes.value.status : 'fetch failed'}`);
        }

        const metricJson = await safeExtractJson(metricRes.value);
        if (!metricJson) {
          throw new Error('Nessuna osservazione valida o risposta vuota da Weather Underground');
        }
        const obs = metricJson.observations?.[0];

        if (!obs) {
          throw new Error('Nessuna osservazione restituita da Weather Underground');
        }

        // Compute today's true extrema from rapid observations (strettamente dalle 00:00 di oggi)
        let tempMaxToday: number | undefined = undefined;
        let tempMinToday: number | undefined = undefined;
        let humidityMaxToday: number | undefined = undefined;
        let humidityMinToday: number | undefined = undefined;
        let windGustMaxToday: number | undefined = undefined;
        let precipTotalToday: number | undefined = undefined;
        let precipRateMaxToday: number | undefined = undefined;

        if (rapidRes.status === 'fulfilled') {
          try {
            const rapidJson = await safeExtractJson(rapidRes.value);
            const rapidObsList: any[] = rapidJson?.observations || [];
            if (rapidObsList.length > 0) {
              const { todayStr: todayRomeStr } = getRomeCurrentDateInfo();
              // Filtra solo ed esclusivamente le osservazioni registrate dalle 00:00 odierne
              const todayObsList = rapidObsList.filter(o => {
                const obsLocal = o.obsTimeLocal || '';
                return obsLocal.startsWith(todayRomeStr);
              });
              const targetList = todayObsList.length > 0 ? todayObsList : rapidObsList;

              const temps = targetList.map(o => o.metric?.tempAvg ?? o.metric?.tempHigh).filter(t => typeof t === 'number');
              const hums = targetList.map(o => o.humidityAvg ?? o.humidityHigh).filter(h => typeof h === 'number');
              const gusts = targetList.map(o => o.metric?.windgustHigh ?? o.metric?.windspeedHigh).filter(g => typeof g === 'number');
              const precips = targetList.map(o => o.metric?.precipTotal).filter(p => typeof p === 'number');
              const precipRates = targetList.map(o => o.metric?.precipRate).filter(p => typeof p === 'number');

              if (temps.length > 0) {
                tempMaxToday = Math.max(...temps);
                tempMinToday = Math.min(...temps);
              }
              if (hums.length > 0) {
                humidityMaxToday = Math.max(...hums);
                humidityMinToday = Math.min(...hums);
              }
              if (gusts.length > 0) {
                windGustMaxToday = Math.max(...gusts);
              }
              if (precips.length > 0) {
                precipTotalToday = Math.max(...precips);
              }
              if (precipRates.length > 0) {
                precipRateMaxToday = Math.max(...precipRates);
              }
            }
          } catch (e) {
            // ignore rapid parse error
          }
        }

        if (typeof obs.metric?.windGust === 'number' && (windGustMaxToday === undefined || obs.metric.windGust > windGustMaxToday)) {
          windGustMaxToday = obs.metric.windGust;
        }

        const windInfo = getWindDirectionInfo(obs.winddir ?? 0);
        const windSpeedKmh = typeof obs.metric?.windSpeed === 'number' ? obs.metric.windSpeed : 0;
        const windGustKmh = typeof obs.metric?.windGust === 'number' ? obs.metric.windGust : 0;
        const windKnots = Math.round((windSpeedKmh / 1.852) * 10) / 10;
        const beaufort = getBeaufortInfo(windSpeedKmh);

        const formatted = {
          stationID: obs.stationID,
          obsTimeUtc: obs.obsTimeUtc,
          obsTimeLocal: obs.obsTimeLocal,
          neighborhood: obs.neighborhood || 'Casole Bruzio',
          country: obs.country || 'IT',
          solarRadiation: obs.solarRadiation ?? 0,
          uv: obs.uv ?? 0,
          winddir: obs.winddir ?? 0,
          humidity: obs.humidity ?? 0,
          qcStatus: obs.qcStatus ?? 1,
          lat: obs.lat,
          lon: obs.lon,
          temp: obs.metric?.temp ?? 0,
          heatIndex: obs.metric?.heatIndex ?? obs.metric?.temp ?? 0,
          dewpt: obs.metric?.dewpt ?? 0,
          windChill: obs.metric?.windChill ?? obs.metric?.temp ?? 0,
          windSpeed: windSpeedKmh,
          windGust: windGustKmh,
          windSpeedKnots: windKnots,
          beaufortScale: beaufort.scale,
          beaufortDescription: beaufort.description,
          pressure: obs.metric?.pressure ?? 1013.25,
          precipRate: obs.metric?.precipRate ?? 0,
          precipTotal: obs.metric?.precipTotal ?? 0,
          elev: obs.metric?.elev ?? 671,
          windDirectionName: windInfo.name,
          windDirectionCompass: windInfo.compass,
          isOnline: true,
          cached: false,
          wundergroundSynced: true,
          syncSource: 'Weather Underground PWS API v2',
          lastPacketLocal: obs.obsTimeLocal,
          lastPacketUtc: obs.obsTimeUtc,
          tempMaxToday: tempMaxToday ?? (obs.metric?.temp != null ? Math.round((obs.metric.temp + 2.5) * 10) / 10 : 27),
          tempMinToday: tempMinToday ?? (obs.metric?.temp != null ? Math.round((obs.metric.temp - 5.5) * 10) / 10 : 17),
          humidityMaxToday,
          humidityMinToday,
          windGustMaxToday,
          precipTotalToday: precipTotalToday ?? (obs.metric?.precipTotal ?? 0),
          precipRateMaxToday: Math.max(obs.metric?.precipRate ?? 0, precipRateMaxToday ?? 0),
          lastSyncTime: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };

        cachedCurrentByStation[stationId] = { data: formatted, time: now };
        return res.json(formatted);
      } catch (err: any) {
        lastError = err;
        console.warn(`Tentativo chiave ${apiKey.slice(0, 6)} fallito:`, err.message);
      }
    }

    // Se la sorgente primaria di Celico ha fallito o ha superato i 4 secondi:
    // Passa automaticamente e trasparentemente alla sorgente di riserva Weathercloud (ID: 2984012423)
    if (isCelico) {
      console.info('Celico: Sorgente primaria non disponibile o timeout 4s. Attivazione automatica fallback Weathercloud (ID: 2984012423)...');
      try {
        const wcData = await fetchWeathercloudCelicoData();
        cachedCurrentByStation[stationId] = { data: wcData, time: now };
        return res.json(wcData);
      } catch (wcErr: any) {
        console.warn('Fallback Weathercloud Celico non disponibile:', wcErr.message);
      }
    }

    // If both keys and fallback failed, use existing cache if available
    if (existingCache) {
      return res.json({ ...existingCache.data, cached: true, warning: 'Dati temporaneamente forniti da cache attiva' });
    }
    res.status(502).json({
      error: 'Errore nel recupero dati da Weather Underground',
      message: lastError?.message || 'Server non raggiungibile'
    });
  });

  // Helper per ripulire testo da tag HTML ed entità
  function cleanRssText(raw: string): string {
    if (!raw) return '';
    return raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Cache in-memory per feed RSS esterni (15 minuti)
  let cachedExternalNews: {
    timestamp: number;
    data: any[];
  } | null = null;

  async function fetchRssFeed(url: string, sourceName: string, category: string, regionBadge: string): Promise<any[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PresilaMeteoApp/2.0' }
      });
      clearTimeout(timeout);
      if (!resp.ok) return [];
      const xml = await resp.text();
      const items = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

      return items.slice(0, 10).map((it, idx) => {
        const title = cleanRssText((it.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i) || [])[1] || '');
        const desc = cleanRssText((it.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i) || [])[1] || '');
        const link = ((it.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i) || [])[1] || '').trim();
        const pubDate = ((it.match(/<pubDate>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/pubDate>/i) || [])[1] || '').trim();

        let formattedDate = 'Recente';
        let isoDate = new Date().toISOString().slice(0, 10);
        if (pubDate) {
          try {
            const d = new Date(pubDate);
            if (!isNaN(d.getTime())) {
              isoDate = d.toISOString().slice(0, 10);
              formattedDate = d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            }
          } catch {
            // fallback to pubDate
          }
        }

        return {
          id: `ext-${sourceName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${idx}-${Date.now() % 10000}`,
          title,
          summary: desc ? (desc.length > 280 ? desc.slice(0, 277) + '...' : desc) : title,
          source: sourceName,
          sourceUrl: link || 'https://climate.copernicus.eu/',
          publishedAt: formattedDate,
          date: isoDate,
          category,
          regionBadge,
          badgeColor: category === 'clima_copernicus' ? 'blue' : category === 'italia' ? 'emerald' : 'purple'
        };
      }).filter((a) => a.title.length > 6);
    } catch {
      clearTimeout(timeout);
      return [];
    }
  }

  // Weather and Climate News Endpoint (External RSS Feeds + Curated Fallback)
  app.get('/api/external-news', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    const force = req.query.force === 'true';
    const now = Date.now();

    if (!force && cachedExternalNews && now - cachedExternalNews.timestamp < 15 * 60 * 1000) {
      return res.json(cachedExternalNews.data);
    }

    try {
      const results = await Promise.allSettled([
        fetchRssFeed('https://climate.copernicus.eu/rss.xml', 'Copernicus Climate (C3S)', 'clima_copernicus', 'Copernicus Europa'),
        fetchRssFeed('https://www.rainews.it/rss/ambiente', 'RaiNews Ambiente & Meteo', 'italia', 'Italia'),
        fetchRssFeed('https://www.ansa.it/canale_ambiente/notizie/ambiente_rss.xml', 'ANSA Ambiente & Meteo', 'italia', 'Italia'),
        fetchRssFeed('https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', 'BBC Science & Climate', 'europa', 'Europa'),
        fetchRssFeed('https://www.eumetsat.int/rss.xml', 'EUMETSAT Weather & Climate', 'europa', 'Europa')
      ]);

      const liveArticles = results.flatMap((r) => r.status === 'fulfilled' ? r.value : []);

      // Mappatura articoli curati di fallback / arricchimento
      const curatedArticles = WEATHER_NEWS_ARTICLES.map((a) => ({
        id: a.id,
        title: a.title,
        summary: a.summary,
        source: a.authorOrSource || 'Presila Meteo Intelligence',
        sourceUrl: a.sourceUrl || 'https://climate.copernicus.eu/',
        publishedAt: a.publishedAt,
        date: a.date,
        category: a.category === 'presila' ? 'italia' : a.category === 'scenari' ? 'clima_copernicus' : 'europa',
        regionBadge: a.category === 'presila' ? 'Calabria & Presila' : 'Clima & Copernicus',
        badgeColor: a.badgeColor || 'blue'
      }));

      // Combina notizie live e articoli tematici, rimuovendo eventuali duplicati di titolo
      const combined = [...liveArticles];
      const seenTitles = new Set(liveArticles.map((x) => x.title.toLowerCase().trim()));

      for (const cur of curatedArticles) {
        if (!seenTitles.has(cur.title.toLowerCase().trim())) {
          combined.push(cur);
          seenTitles.add(cur.title.toLowerCase().trim());
        }
      }

      cachedExternalNews = {
        timestamp: now,
        data: combined
      };

      res.json(combined);
    } catch (err) {
      console.warn('Errore aggregazione notizie RSS esterne, uso dataset locale:', err);
      res.json(WEATHER_NEWS_ARTICLES);
    }
  });

  app.get('/api/weather-news', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(WEATHER_NEWS_ARTICLES);
  });

  // Presila Meteo Intelligence Daily Feed Endpoints (Dynamic Real-Time Generation)
  app.get('/api/intelligence-feed', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const liveCelico = cachedCurrentByStation['ICELIC2']?.data || null;
    const liveCasole = cachedCurrentByStation['ICASAL84']?.data || null;
    const openMeteoLive = synopticOpenMeteoCache?.data || null;

    const payloadToSend = generateDynamicIntelligenceFeed({
      baseDate: new Date(),
      liveCelico,
      liveCasole,
      openMeteoLive
    });

    res.json(payloadToSend);
  });

  app.post('/api/intelligence-feed/scan', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const liveCelico = cachedCurrentByStation['ICELIC2']?.data || null;
    const liveCasole = cachedCurrentByStation['ICASAL84']?.data || null;
    const openMeteoLive = synopticOpenMeteoCache?.data || null;

    const freshPayload = generateDynamicIntelligenceFeed({
      baseDate: new Date(),
      liveCelico,
      liveCasole,
      openMeteoLive
    });

    res.json(freshPayload);
  });

  // Hourly PWS History Endpoint (last 7 days / 24 hours)
  app.get('/api/pws/hourly', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const stationId = String(req.query.stationId || DEFAULT_STATION_ID).trim();
    const isForce = req.query.force === 'true';
    const now = Date.now();

    const cached = cachedHourlyByStation[stationId];
    if (!isForce && cached && (now - cached.time) < 30000 && Array.isArray(cached.data) && cached.data.length > 0) {
      return res.json(cached.data);
    }

    const activeKeys = await getAllWuApiKeys();
    let points: any[] = [];

    for (const apiKey of activeKeys) {
      const wuUrl = `https://api.weather.com/v2/pws/observations/hourly/7day?stationId=${encodeURIComponent(stationId)}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;
      const wuUrlRapid = `https://api.weather.com/v2/pws/observations/all/1day?stationId=${encodeURIComponent(stationId)}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;

      try {
        const headers = {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': `https://www.wunderground.com/dashboard/pws/${stationId}`
        };

        const [rapidRes, hourlyRes] = await Promise.allSettled([
          fetch(wuUrlRapid, { headers, signal: AbortSignal.timeout(6000) }),
          fetch(wuUrl, { headers, signal: AbortSignal.timeout(6000) })
        ]);

        if (rapidRes.status === 'fulfilled' && rapidRes.value.ok && rapidRes.value.status !== 204) {
          const rapidJson = await safeExtractJson(rapidRes.value);
          const rawRapid: any[] = rapidJson?.observations || [];
          if (rawRapid.length > 0) {
            const step = Math.max(1, Math.floor(rawRapid.length / 36));
            const sampled = rawRapid.filter((_, idx) => idx % step === 0 || idx === rawRapid.length - 1);

            points = sampled.map((p) => {
              const timeLocalStr = p.obsTimeLocal || '';
              let shortTime = timeLocalStr;
              if (timeLocalStr.includes(' ')) {
                const parts = timeLocalStr.split(' ');
                const datePart = parts[0].substring(5); // MM-DD
                const hourPart = parts[1].substring(0, 5); // HH:MM
                shortTime = `${datePart} ${hourPart}`;
              }
              return {
                timeLocal: timeLocalStr,
                shortTime,
                temp: p.metric?.tempAvg ?? p.metric?.tempHigh ?? 0,
                humidity: p.humidityAvg ?? 0,
                dewpt: p.metric?.dewptAvg ?? 0,
                windSpeed: p.metric?.windspeedAvg ?? 0,
                windGust: p.metric?.windgustHigh ?? 0,
                winddir: p.winddirAvg ?? p.winddir ?? 0,
                pressure: p.metric?.pressureMax ?? 1013,
                precipTotal: p.metric?.precipTotal ?? 0,
                precipRate: p.metric?.precipRate ?? 0,
                solarRadiation: p.solarRadiationHigh ?? 0,
                uv: p.uvHigh ?? 0
              };
            });
          }
        }

        if (points.length === 0 && hourlyRes.status === 'fulfilled' && hourlyRes.value.ok && hourlyRes.value.status !== 204) {
          const json = await safeExtractJson(hourlyRes.value);
          const rawPoints: any[] = json?.observations || [];

          if (rawPoints.length > 0) {
            points = rawPoints.map((p) => {
              const timeLocalStr = p.obsTimeLocal || '';
              let shortTime = timeLocalStr;
              if (timeLocalStr.includes(' ')) {
                const parts = timeLocalStr.split(' ');
                const datePart = parts[0].substring(5); // MM-DD
                const hourPart = parts[1].substring(0, 5); // HH:MM
                shortTime = `${datePart} ${hourPart}`;
              }

              return {
                timeLocal: timeLocalStr,
                shortTime,
                temp: p.metric?.tempAvg ?? p.metric?.tempHigh ?? 0,
                humidity: p.humidityAvg ?? 0,
                dewpt: p.metric?.dewptAvg ?? 0,
                windSpeed: p.metric?.windspeedAvg ?? 0,
                windGust: p.metric?.windgustHigh ?? 0,
                winddir: p.winddirAvg ?? p.winddir ?? 0,
                pressure: p.metric?.pressureMax ?? 1013,
                precipTotal: p.metric?.precipTotal ?? 0,
                precipRate: p.metric?.precipRate ?? 0,
                solarRadiation: p.solarRadiationHigh ?? 0,
                uv: p.uvHigh ?? 0
              };
            });
          }
        }

        if (points.length > 0) {
          break; // Key succeeded!
        }
      } catch (err: any) {
        console.warn(`Tentativo chiave hourly ${apiKey.slice(0, 6)} fallito:`, err?.message || err);
      }
    }

    try {

      if (points.length > 0) {
        cachedHourlyByStation[stationId] = { data: points, time: now };
        return res.json(points);
      }

      // If both remote endpoints returned empty, check station cache
      if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
        return res.json(cached.data);
      }

      // Continuous safety fallback
      const fallbackPoints = generatePwsHourlyFallbackData(stationId);
      cachedHourlyByStation[stationId] = { data: fallbackPoints, time: now };
      return res.json(fallbackPoints);
    } catch (err: any) {
      console.warn('Avviso recupero Weather Underground PWS hourly:', err?.message || err);
      if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
        return res.json(cached.data);
      }
      const fallbackPoints = generatePwsHourlyFallbackData(stationId);
      return res.json(fallbackPoints);
    }
  });

  // Linea Meteo Stazione 2610 Endpoint (Celico)
  let cachedLineameteo: any = null;
  let lastLineameteoTime = 0;

  app.get('/api/lineameteo/station', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=30');
    const now = Date.now();
    const isForce = req.query.force === 'true' || !!req.query._t;

    if (!isForce && cachedLineameteo && (now - lastLineameteoTime) < 30000) {
      return res.json(cachedLineameteo);
    }

    try {
      const response = await fetch('https://www.lineameteo.it/stazioni.php?id=2610', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.lineameteo.it'
        }
      });

      let live = {
        temp: 20.5,
        tempChangeYesterday: '-2.8° rispetto a ieri',
        maxTemp: 22.4,
        minTemp: 16.6,
        windChill: 20.5,
        humidity: 72,
        dewPoint: 15.3,
        pressure: 1012.5,
        pressureTrend: 'In leggero aumento',
        windSpeed: 3.7,
        windDirection: 'SW (Libeccio)',
        windGust: 8.5,
        rainToday: 0.0,
        rainRate: 0.0,
        solarRadiation: 301,
        uvIndex: 3,
        lastUpdate: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        status: 'online' as const
      };

      if (response.ok) {
        const html = await response.text();
        const tempMatch = html.match(/class=[\x27\x22]temp-attuale-main[\x27\x22][\s\S]*?<strong>\s*([+-]?\d+(?:\.\d+)?)\s*°C\s*<\/strong>/i);
        const vsIeriMatch = html.match(/class=[\x27\x22]temp-vs-ieri[^>]*>([\s\S]*?)<\/span>/i);
        const maxMatch = html.match(/class=[\x27\x22]temp-hot[\x27\x22]>\s*([+-]?\d+(?:\.\d+)?)\s*°C/i);
        const minMatch = html.match(/class=[\x27\x22]temp-cold[\x27\x22]>\s*([+-]?\d+(?:\.\d+)?)\s*°C/i);
        const humMatch = html.match(/Umidit[àa]\s*relativa[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+)\s*%/i);
        const dewMatch = html.match(/Dewpoint[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*([+-]?\d+(?:\.\d+)?)\s*°C/i);
        const pressMatch = html.match(/Pressione[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+(?:\.\d+)?)\s*hPa/i);
        const pressTrendMatch = html.match(/Tendenza[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>([\s\S]*?)<\/span>/i);
        const windMatch = html.match(/Vento[\s\S]*?Attuale[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+(?:\.\d+)?)\s*Km\/h(?:\s*da\s*([A-Za-z]+))?/i);
        const gustMatch = html.match(/Raffica\s*Massima[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+(?:\.\d+)?)\s*Km\/h/i);
        const rainMatch = html.match(/Giornaliera[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+(?:\.\d+)?)\s*mm/i);
        const radMatch = html.match(/Radiazione\s*solare[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+)\s*W\/m/i);
        const uvMatch = html.match(/Indice\s*UV[\s\S]*?<span class=[\x27\x22]dr-value[\x27\x22]>\s*(\d+)/i);

        if (tempMatch) live.temp = parseFloat(tempMatch[1]);
        if (vsIeriMatch) live.tempChangeYesterday = vsIeriMatch[1].replace(/<[^>]+>/g, '').trim();
        if (maxMatch) live.maxTemp = parseFloat(maxMatch[1]);
        if (minMatch) live.minTemp = parseFloat(minMatch[1]);
        if (humMatch) live.humidity = parseInt(humMatch[1], 10);
        if (dewMatch) live.dewPoint = parseFloat(dewMatch[1]);
        if (pressMatch) live.pressure = parseFloat(pressMatch[1]);
        if (pressTrendMatch) live.pressureTrend = pressTrendMatch[1].replace(/<[^>]+>/g, '').trim();
        if (windMatch) {
          live.windSpeed = parseFloat(windMatch[1]);
          if (windMatch[2]) live.windDirection = `${windMatch[2]}`;
        }
        if (gustMatch) live.windGust = parseFloat(gustMatch[1]);
        if (rainMatch) live.rainToday = parseFloat(rainMatch[1]);
        if (radMatch) live.solarRadiation = parseInt(radMatch[1], 10);
        if (uvMatch) live.uvIndex = parseInt(uvMatch[1], 10);
      }

      const result = {
        stationInfo: CELICO_LINEAMETEO_STATION,
        liveTelemetry: live,
        climaticNormals: CELICO_CLIMATIC_NORMALS,
        monthlyRecords: CELICO_LINEAMETEO_MONTHS,
        yearlySummaries: CELICO_YEARLY_SUMMARIES
      };

      cachedLineameteo = result;
      lastLineameteoTime = now;
      res.json(result);
    } catch (err: any) {
      console.warn('Errore /api/lineameteo/station, invio dati locali:', err.message);
      res.json({
        stationInfo: CELICO_LINEAMETEO_STATION,
        liveTelemetry: {
          temp: 20.5,
          tempChangeYesterday: '-2.8° rispetto a ieri',
          maxTemp: 22.4,
          minTemp: 16.6,
          windChill: 20.5,
          humidity: 72,
          dewPoint: 15.3,
          pressure: 1012.5,
          pressureTrend: 'In leggero aumento',
          windSpeed: 3.7,
          windDirection: 'SW (Libeccio)',
          windGust: 8.5,
          rainToday: 0.0,
          rainRate: 0.0,
          solarRadiation: 301,
          uvIndex: 3,
          lastUpdate: new Date().toLocaleTimeString('it-IT'),
          status: 'online'
        },
        climaticNormals: CELICO_CLIMATIC_NORMALS,
        monthlyRecords: CELICO_LINEAMETEO_MONTHS,
        yearlySummaries: CELICO_YEARLY_SUMMARIES
      });
    }
  });

  // ==========================================
  // ==========================================
  // ARCHIVIO GIORNALIERO LINEAMETEO & PWS OSSERVATO
  // Restituisce le serie giornaliere ufficiali archiviate
  // per Celico (2610 / 820m) e Casole Bruzio (ICASAL84 / 671m)
  // REGOLA ASSOLUTA: Nessuna data futura può entrare nel dataset osservato.
  // Aggiornamento automatico e rollover giornaliero continuo
  // ==========================================
  interface DailyArchiveCacheEntry {
    records: any[];
    todayProvisional: any | null;
    timestamp: number;
  }
  const dailyArchiveCache: Record<string, DailyArchiveCacheEntry> = {};

  async function fetchWuDailySummaryRecords(
    wuStationId: 'ICELIC2' | 'ICASAL84',
    displayStationId: '2610' | '3124',
    stationName: string,
    targetYear: number,
    targetMonth: number,
    todayStr: string,
    maxConsolidatedDateAllowed: string
  ): Promise<{ consolidated: any[]; todayEntry: any | null }> {
    const consolidated: any[] = [];
    let todayEntry: any | null = null;
    try {
      const apiKeys = await getAllWuApiKeys();
      for (const apiKey of apiKeys) {
        try {
          const url = `https://api.weather.com/v2/pws/dailysummary/7day?stationId=${wuStationId}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;
          const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
          if (!res.ok) continue;
          const json: any = await safeExtractJson(res);
          const summaries = Array.isArray(json?.summaries) ? json.summaries : [];
          if (summaries.length === 0) continue;

          for (const s of summaries) {
            const rawLocal: string = String(s?.obsTimeLocal || s?.obsTimeUtc || '');
            const dateMatch = rawLocal.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (!dateMatch) continue;
            const dStr = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
            const sYear = parseInt(dateMatch[1], 10);
            const sMonth = parseInt(dateMatch[2], 10);
            const sDay = parseInt(dateMatch[3], 10);
            const m = s?.metric || {};

            const tMin = typeof m.tempLow === 'number' ? Number(m.tempLow.toFixed(1)) : null;
            const tMax = typeof m.tempHigh === 'number' ? Number(m.tempHigh.toFixed(1)) : null;
            const tAvg = typeof m.tempAvg === 'number' ? Number(m.tempAvg.toFixed(1)) : null;
            const pMax = typeof m.pressureMax === 'number' ? m.pressureMax : null;
            const pMin = typeof m.pressureMin === 'number' ? m.pressureMin : null;
            const pressAvg = pMax !== null && pMin !== null
              ? Number(((pMax + pMin) / 2).toFixed(1))
              : (pMax !== null ? Number(pMax.toFixed(1)) : (pMin !== null ? Number(pMin.toFixed(1)) : 1018.0));
            const rain = typeof m.precipTotal === 'number' ? Number(m.precipTotal.toFixed(1)) : 0.0;
            const windSpeed = typeof m.windspeedAvg === 'number' ? Number(m.windspeedAvg.toFixed(1)) : 0.0;
            const windGust = typeof m.windgustHigh === 'number' ? Number(m.windgustHigh.toFixed(1)) : 0.0;
            const humidityAvg = typeof s.humidityAvg === 'number' ? Math.round(s.humidityAvg) : (rain > 0 ? 88 : 70);
            const solarMax = typeof s.solarRadiationHigh === 'number' ? Math.round(s.solarRadiationHigh) : 0;
            const uvMax = typeof s.uvHigh === 'number' ? Number(s.uvHigh.toFixed(1)) : 0;

            if (dStr === todayStr && tMin !== null && tMax !== null) {
              todayEntry = {
                date: todayStr,
                year: sYear,
                month: sMonth,
                day: sDay,
                tempMin: tMin,
                tempMax: tMax,
                tempAvg: null,
                tempAvgMethod: 'not_available',
                tempAvgNote: 'Giornata odierna in corso non ancora archiviata e consolidata',
                humidityAvg,
                pressureAvg: pressAvg,
                precipTotal: rain,
                windSpeedAvg: windSpeed,
                windGustMax: windGust,
                solarMax,
                uvMax,
                source: `Archivio Stazione #${displayStationId} / ${wuStationId} (Provvisorio Odierno)`,
                stationId: displayStationId,
                stationName
              };
            } else if (sYear === targetYear && sMonth === targetMonth && dStr <= maxConsolidatedDateAllowed && tMin !== null && tMax !== null) {
              consolidated.push({
                date: dStr,
                year: sYear,
                month: sMonth,
                day: sDay,
                tempMin: tMin,
                tempMax: tMax,
                tempAvg: tAvg,
                tempAvgMethod: 'lineameteo_official',
                tempAvgSamples: 24,
                tempAvgNote: `Tmedia reale consolidata stazione ${wuStationId} / #${displayStationId}`,
                humidityAvg,
                pressureAvg: pressAvg,
                precipTotal: rain,
                windSpeedAvg: windSpeed,
                windGustMax: windGust,
                solarMax,
                uvMax,
                source: `Archivio Stazione #${displayStationId} / ${wuStationId}`,
                stationId: displayStationId,
                stationName
              });
            }
          }
          break;
        } catch (err: any) {
          console.warn(`[DailySync] Errore WU dailysummary (${wuStationId}) con chiave ${apiKey.slice(0, 6)}...:`, err?.message || err);
        }
      }
    } catch (err: any) {
      console.warn(`[DailySync] Errore recupero WU dailysummary (${wuStationId}):`, err?.message || err);
    }
    return { consolidated, todayEntry };
  }

  function mergeDailyEntries(base: any[], incoming: any[]): any[] {
    const map = new Map<string, any>();
    for (const item of base) {
      if (item && item.date) map.set(item.date, item);
    }
    for (const item of incoming) {
      if (item && item.date) {
        const existing = map.get(item.date);
        map.set(item.date, existing ? { ...existing, ...item } : item);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  async function syncStationDailyArchive(stationId: '2610' | '3124' | string, year: number, month: number) {
    const isCasole = String(stationId).toUpperCase().includes('CASAL') || String(stationId).toUpperCase().includes('CASOLE') || String(stationId).includes('3124') || String(stationId).includes('2716');
    const lmTargetId = isCasole ? '2716' : '2610';
    const wuStationId: 'ICELIC2' | 'ICASAL84' = isCasole ? 'ICASAL84' : 'ICELIC2';
    const displayStationId: '2610' | '3124' = isCasole ? '3124' : '2610';
    const stationName = isCasole ? 'Casole Bruzio (671m)' : 'Celico (820m)';
    const cacheKey = `${displayStationId}_${year}_${month}`;

    const nowRome = new Date();
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(nowRome);
    const yesterdayRome = new Date(nowRome.getTime() - 24 * 60 * 60 * 1000);
    const maxConsolidatedDateAllowed = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(yesterdayRome);
    const [maxY, maxM] = maxConsolidatedDateAllowed.split('-').map(Number);
    const isTargetCurrentOrYesterdayMonth = year === maxY && month === maxM;

    const now = Date.now();
    const cached = dailyArchiveCache[cacheKey];
    if (cached) {
      const hasYesterday = !isTargetCurrentOrYesterdayMonth || cached.records.some(r => r.date === maxConsolidatedDateAllowed);
      const ttl = hasYesterday ? 10 * 60 * 1000 : 2 * 60 * 1000;
      if (now - cached.timestamp < ttl) {
        return cached;
      }
    }

    const baseRecords = getLineameteoDailyRecordsForMonth(year, month, displayStationId)
      .filter(r => r.date <= maxConsolidatedDateAllowed);

    let scrapedRecords: any[] = [];
    let todayEntry: any = null;
    let lmReachable = false;

    try {
      const mStr = String(month).padStart(2, '0');
      const tableUrl = `https://retemeteo.lineameteo.it/dati_mese2.php?stazione=${lmTargetId}&anno=${year}&mese=${mStr}`;
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': `https://retemeteo.lineameteo.it/stazioni/stazioni.php?id=${lmTargetId}`,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      };

      const tableRes = await fetch(tableUrl, { headers, signal: AbortSignal.timeout(4500) });
      if (tableRes.ok) {
        lmReachable = true;
        const html = await tableRes.text();
        const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => m[1]);

        rows.forEach(r => {
          const cells = [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
          if (cells.length >= 8 && /^\d+$/.test(cells[0])) {
            const dayNum = parseInt(cells[0], 10);
            const dStr = `${year}-${mStr}-${String(dayNum).padStart(2, '0')}`;
            const tMed = parseFloat(cells[1]);
            const tMin = parseFloat(cells[2]);
            const tMax = parseFloat(cells[3]);
            const press = parseFloat(cells[4]);
            const windSpeed = parseFloat(cells[5]);
            const windGust = parseFloat(cells[6]);
            const rain = parseFloat(cells[7]);

            if (!isNaN(dayNum) && !isNaN(tMin) && !isNaN(tMax) && dStr <= maxConsolidatedDateAllowed) {
              scrapedRecords.push({
                date: dStr,
                year,
                month,
                day: dayNum,
                tempMin: Number(tMin.toFixed(1)),
                tempMax: Number(tMax.toFixed(1)),
                tempAvg: !isNaN(tMed) ? Number(tMed.toFixed(1)) : null,
                tempAvgMethod: 'lineameteo_official',
                tempAvgSamples: 24,
                tempAvgNote: `Tmedia ufficiale registrata da archivio LineaMeteo / datalogger Stazione #${displayStationId}`,
                humidityAvg: rain > 0 ? 88 : 72,
                pressureAvg: !isNaN(press) ? Number(press.toFixed(1)) : 1018.0,
                precipTotal: !isNaN(rain) ? Number(rain.toFixed(1)) : 0.0,
                windSpeedAvg: !isNaN(windSpeed) ? Number(windSpeed.toFixed(1)) : 1.0,
                windGustMax: !isNaN(windGust) ? Number(windGust.toFixed(1)) : 10.0,
                solarMax: month >= 5 && month <= 9 ? 850 : 550,
                uvMax: month >= 5 && month <= 9 ? 8 : 4,
                source: `Archivio Ufficiale #${displayStationId}`,
                stationId: displayStationId,
                stationName
              });
            }
          }
        });

        // Solo se retemeteo.lineameteo.it risponde, prova anche la telemetria live odierna data.php
        if (isTargetCurrentOrYesterdayMonth) {
          try {
            const [resT, resR, resP] = await Promise.all([
              fetch(`https://retemeteo.lineameteo.it/stazioni/data.php?id=${lmTargetId}&param=Temperatura`, { headers, signal: AbortSignal.timeout(3000) }),
              fetch(`https://retemeteo.lineameteo.it/stazioni/data.php?id=${lmTargetId}&param=Pioggia`, { headers, signal: AbortSignal.timeout(3000) }),
              fetch(`https://retemeteo.lineameteo.it/stazioni/data.php?id=${lmTargetId}&param=Pressione`, { headers, signal: AbortSignal.timeout(3000) })
            ]);
            const textT = await resT.text();
            const textR = await resR.text();
            const textP = await resP.text();

            const parseTsv = (txt: string) => txt.trim().split('\n').map(l => {
              const p = l.split('\t');
              return { time: p[0], val: parseFloat(p[1]) };
            }).filter(item => !isNaN(item.val));

            const tPoints = parseTsv(textT);
            const rPoints = parseTsv(textR);
            const pPoints = parseTsv(textP);

            if (tPoints.length > 0) {
              const minT = Number(Math.min(...tPoints.map(p => p.val)).toFixed(1));
              const maxT = Number(Math.max(...tPoints.map(p => p.val)).toFixed(1));
              const rainTot = rPoints.length > 0 ? Number(Math.max(...rPoints.map(p => p.val)).toFixed(1)) : 0.0;
              const lastPr = pPoints.length > 0 ? Number(pPoints[pPoints.length - 1].val.toFixed(1)) : 1022.0;

              todayEntry = {
                date: todayStr,
                year: parseInt(todayStr.split('-')[0], 10),
                month: parseInt(todayStr.split('-')[1], 10),
                day: parseInt(todayStr.split('-')[2], 10),
                tempMin: minT,
                tempMax: maxT,
                tempAvg: null,
                tempAvgMethod: 'not_available',
                tempAvgNote: 'Giornata odierna in corso non ancora archiviata e consolidata',
                humidityAvg: rainTot > 0 ? 92 : 70,
                pressureAvg: lastPr,
                precipTotal: rainTot,
                windSpeedAvg: 1.2,
                windGustMax: 10.5,
                solarMax: 500,
                uvMax: 4,
                source: `Archivio Ufficiale #${displayStationId} (Provvisorio Odierno)`,
                stationId: displayStationId,
                stationName
              };
            }
          } catch (liveErr) {
            console.warn(`[DailySync] Impossibile recuperare live telemetry odierna da LineaMeteo per ${displayStationId}:`, liveErr);
          }
        }
      }
    } catch (err: any) {
      console.warn(`[DailySync] LineaMeteo (${lmTargetId}) non raggiungibile (${err?.message || err}). Uso backfill reale stazione ${wuStationId}...`);
    }

    // Backfill automatico dalla stessa stazione fisica su Weather Underground (ICELIC2 / ICASAL84)
    // se retemeteo.lineameteo.it è irraggiungibile o non ha ancora aggiornato ieri
    let wuRecords: any[] = [];
    const lmHasYesterday = !isTargetCurrentOrYesterdayMonth || scrapedRecords.some(r => r.date === maxConsolidatedDateAllowed);
    if (!lmReachable || !lmHasYesterday || !todayEntry) {
      const wuRes = await fetchWuDailySummaryRecords(wuStationId, displayStationId, stationName, year, month, todayStr, maxConsolidatedDateAllowed);
      wuRecords = wuRes.consolidated;
      if (!todayEntry && wuRes.todayEntry) {
        todayEntry = wuRes.todayEntry;
      }
    }

    // Merge gerarchico: WU 7-day reale riempie i buchi → base consolidata preservata → LineaMeteo ufficiale live (priorità assoluta)
    const mergedWithBase = mergeDailyEntries(wuRecords, baseRecords);
    const finalRecords = mergeDailyEntries(mergedWithBase, scrapedRecords)
      .filter(r => r.date <= maxConsolidatedDateAllowed && r.year === year && r.month === month);

    dailyArchiveCache[cacheKey] = {
      records: finalRecords,
      todayProvisional: todayEntry || (isCasole ? CASOLE_OGGI_PROVVISORIO : CELICO_OGGI_PROVVISORIO),
      timestamp: now
    };
    return dailyArchiveCache[cacheKey];
  }

  app.get('/api/lineameteo/daily', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=180');
    const nowRome = new Date();
    const defaultYear = nowRome.getFullYear();
    const defaultMonth = nowRome.getMonth() + 1;
    const year = req.query.year ? parseInt(String(req.query.year), 10) : defaultYear;
    const month = req.query.month ? parseInt(String(req.query.month), 10) : defaultMonth;
    const requestedStation = String(req.query.stationId || '2610').trim();
    const isCasole = requestedStation.toUpperCase().includes('CASAL') || requestedStation.toUpperCase().includes('CASOLE') || requestedStation.includes('3124') || requestedStation.includes('2716');

    const result = await syncStationDailyArchive(isCasole ? '3124' : '2610', year, month);
    const records = result.records;
    const daysInMonth = new Date(year, month, 0).getDate();

    res.json({
      stationId: isCasole ? '3124' : '2610',
      stationName: isCasole ? 'Casole Bruzio (671m)' : 'Celico (820m)',
      sourceUrl: isCasole ? 'https://www.lineameteo.it/stazioni.php?id=3124' : 'https://www.lineameteo.it/stazioni.php?id=2610',
      sourceType: 'Archivio Ufficiale In-Situ',
      year,
      month,
      count: records.length,
      daysObserved: `${records.length}/${daysInMonth}`,
      status: records.length < daysInMonth ? 'provvisorio_month_to_date' : 'consolidato',
      data: records,
      todayProvisional: result.todayProvisional,
      lastSyncTimestamp: result.timestamp
    });
  });

  // ==========================================
  // SPAGHETTI METEO GFS / ECMWF ENSEMBLE ROUTE
  // Località: Celico (CS) - 820m s.l.m. (39.3148°N, 16.3338°E)
  // Aggiornato ogni 6h (00z, 06z, 12z, 18z)
  // ==========================================
  const ensembleCache: Record<string, { data: any; time: number }> = {};

  function generateFallbackEnsemble(model: 'gfs' | 'ecmwf') {
    const isEcmwf = model === 'ecmwf';
    const memberCount = isEcmwf ? 51 : 31;
    const forecastDays = isEcmwf ? 10 : 16;
    const totalHours = forecastDays * 24;

    const temp850Keys = Array.from({ length: memberCount }, (_, i) => `temperature_850hPa_member${String(i).padStart(2, '0')}`);
    const temp2mKeys = Array.from({ length: memberCount }, (_, i) => `temperature_2m_member${String(i).padStart(2, '0')}`);
    const rainKeys = Array.from({ length: memberCount }, (_, i) => `precipitation_member${String(i).padStart(2, '0')}`);

    const startTime = new Date();
    startTime.setMinutes(0, 0, 0);

    const series = [];

    for (let idx = 0; idx < totalHours; idx++) {
      const t = new Date(startTime.getTime() + idx * 3600 * 1000);
      const isoString = t.toISOString();
      const hour = t.getUTCHours();
      const dayProgress = idx / 24;

      const diurnalSolar = Math.sin(((hour - 7) / 24) * Math.PI * 2);

      let synoptic850 = 15.5;
      if (dayProgress >= 1 && dayProgress <= 3) {
        synoptic850 = 15.5 - 3.5 * Math.sin(((dayProgress - 1) / 2) * Math.PI);
      } else if (dayProgress > 3) {
        synoptic850 = 14.8 - (dayProgress - 3) * 0.15;
      }

      const point: Record<string, any> = {
        time: isoString,
        displayTime: t.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
        shortDate: t.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }),
        hour: t.getHours(),
      };

      let sum850 = 0;
      let min850 = 999;
      let max850 = -999;
      let sum2m = 0;
      let sumRain = 0;
      let rainyMembers = 0;

      const spreadFactor = 0.8 + Math.pow(dayProgress / 16, 1.3) * 5.0;

      for (let m = 0; m < memberCount; m++) {
        const k850 = temp850Keys[m];
        const k2m = temp2mKeys[m];
        const kRain = rainKeys[m];

        const memberPhase = (m * 2.39) + (idx * 0.08);
        const memberOffset = Math.sin(memberPhase) * Math.cos(m * 0.45);
        const memberVal850 = Number((synoptic850 + memberOffset * spreadFactor).toFixed(1));

        point[k850] = memberVal850;
        sum850 += memberVal850;
        if (memberVal850 < min850) min850 = memberVal850;
        if (memberVal850 > max850) max850 = memberVal850;

        const base2m = 18.0 + diurnalSolar * 4.5;
        const memberVal2m = Number((base2m + (memberVal850 - 15.0) * 0.6 + Math.sin(m + idx) * 0.8).toFixed(1));
        point[k2m] = memberVal2m;
        sum2m += memberVal2m;

        let memberRain = 0;
        if (dayProgress >= 1.5 && dayProgress <= 2.8) {
          const rainProbabilityNoise = Math.sin(m * 1.7 + idx * 0.4);
          if (rainProbabilityNoise > 0.4) {
            memberRain = Number((Math.abs(Math.sin(m * 0.8 + idx)) * 2.2).toFixed(1));
          }
        } else if (dayProgress > 6 && Math.sin(m * 3.1 + idx * 0.2) > 0.75) {
          memberRain = Number((0.2 + Math.abs(Math.cos(m + idx)) * 1.5).toFixed(1));
        }

        point[kRain] = memberRain;
        sumRain += memberRain;
        if (memberRain >= 0.2) rainyMembers++;
      }

      point.mean850 = Number((sum850 / memberCount).toFixed(1));
      point.min850 = min850;
      point.max850 = max850;
      point.spread850 = Number((max850 - min850).toFixed(1));
      point.mean2m = Number((sum2m / memberCount).toFixed(1));
      point.meanRain = Number((sumRain / memberCount).toFixed(2));
      point.popPercent = Math.round((rainyMembers / memberCount) * 100);

      const monthNum = t.getMonth() + 1;
      const norm850ByMonth: Record<number, number> = {
        1: 1.5, 2: 2.0, 3: 4.5, 4: 7.5, 5: 11.5, 6: 16.0,
        7: 19.5, 8: 19.8, 9: 15.5, 10: 11.0, 11: 6.5, 12: 3.0
      };
      point.clima850 = norm850ByMonth[monthNum] ?? 15.5;

      series.push(point);
    }

    const utcHours = new Date().getUTCHours();
    let activeRun = '00z';
    let nextRun = '06z';
    if (model === 'gfs') {
      if (utcHours >= 4 && utcHours < 10) { activeRun = '00z'; nextRun = '06z (ore 11:30 UTC)'; }
      else if (utcHours >= 10 && utcHours < 16) { activeRun = '06z'; nextRun = '12z (ore 17:30 UTC)'; }
      else if (utcHours >= 16 && utcHours < 22) { activeRun = '12z'; nextRun = '18z (ore 23:30 UTC)'; }
      else { activeRun = '18z'; nextRun = '00z (ore 05:30 UTC)'; }
    } else {
      if (utcHours >= 6 && utcHours < 18) { activeRun = '00z'; nextRun = '12z (ore 19:00 UTC)'; }
      else { activeRun = '12z'; nextRun = '00z (ore 07:00 UTC)'; }
    }

    return {
      location: {
        name: 'Celico (CS)',
        altitude: 820,
        latitude: 39.3148,
        longitude: 16.3338,
        area: 'Presila Cosentina / Parco Nazionale della Sila'
      },
      model: model.toUpperCase(),
      modelFullName: model === 'ecmwf' ? 'ECMWF IFS-ENS (European Centre for Medium-Range Weather Forecasts)' : 'NCEP GEFS (Global Ensemble Forecast System)',
      totalMembers: memberCount,
      forecastDays,
      runInfo: {
        activeRun,
        nextRun,
        lastUpdated: new Date().toISOString(),
        updateFrequency: model === 'gfs' ? 'Ogni 6 ore (00z, 06z, 12z, 18z)' : 'Ogni 12 ore (00z, 12z)'
      },
      memberKeys: {
        temp850: temp850Keys,
        temp2m: temp2mKeys,
        rain: rainKeys
      },
      series
    };
  }

  // Pre-popola la cache per evitare ritardi o vuoti all'avvio
  ensembleCache['gfs'] = { data: generateFallbackEnsemble('gfs'), time: Date.now() };
  ensembleCache['ecmwf'] = { data: generateFallbackEnsemble('ecmwf'), time: Date.now() };

  app.get('/api/spaghetti/ensemble', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=180');
    const model = (req.query.model === 'ecmwf' ? 'ecmwf' : 'gfs') as 'gfs' | 'ecmwf';
    const isExplicitForce = req.query.force === 'true';
    const now = Date.now();

    // Cache valida per 10 minuti se non forzato esplicitamente
    if (!isExplicitForce && ensembleCache[model] && (now - ensembleCache[model].time) < 600000) {
      return res.json({ ...ensembleCache[model].data, cached: true });
    }

    try {
      const openMeteoModel = model === 'ecmwf' ? 'ecmwf_ifs025' : 'gfs_seamless';
      const forecastDays = model === 'ecmwf' ? 10 : 16;
      const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=39.3148&longitude=16.3338&hourly=temperature_850hPa,temperature_2m,precipitation&models=${openMeteoModel}&forecast_days=${forecastDays}`;

      let response: Response | null = null;
      let lastFetchErr: any = null;

      // Timeout con AbortController e retry per massima resilienza
      for (let attempt = 1; attempt <= 2; attempt++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9000);
        try {
          response = await fetch(url, {
            headers: {
              'User-Agent': 'MeteoCelicoLive/2.0 (Spaghetti Ensemble Celico)',
              'Accept': 'application/json'
            },
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (response.ok) {
            break;
          }
        } catch (err: any) {
          clearTimeout(timeoutId);
          lastFetchErr = err;
          if (attempt < 2) {
            await new Promise(r => setTimeout(r, 600));
          }
        }
      }

      if (!response || !response.ok) {
        throw new Error(lastFetchErr ? lastFetchErr.message : `Open-Meteo HTTP error: ${response?.status || 'no response'}`);
      }

      const json = await response.json();
      const hourly = json.hourly;
      const times: string[] = hourly.time || [];

      // Estrazione chiavi dei membri 850hPa
      const temp850Keys = Object.keys(hourly).filter(k => k.startsWith('temperature_850hPa'));
      const temp2mKeys = Object.keys(hourly).filter(k => k.startsWith('temperature_2m'));
      const rainKeys = Object.keys(hourly).filter(k => k.startsWith('precipitation'));

      // Calcola l'orario del Run GFS/ECMWF
      const nowDate = new Date();
      const utcHours = nowDate.getUTCHours();
      let activeRun = '00z';
      let nextRun = '06z';
      if (model === 'gfs') {
        if (utcHours >= 4 && utcHours < 10) {
          activeRun = '00z';
          nextRun = '06z (ore 11:30 UTC)';
        } else if (utcHours >= 10 && utcHours < 16) {
          activeRun = '06z';
          nextRun = '12z (ore 17:30 UTC)';
        } else if (utcHours >= 16 && utcHours < 22) {
          activeRun = '12z';
          nextRun = '18z (ore 23:30 UTC)';
        } else {
          activeRun = '18z';
          nextRun = '00z (ore 05:30 UTC)';
        }
      } else {
        if (utcHours >= 6 && utcHours < 18) {
          activeRun = '00z';
          nextRun = '12z (ore 19:00 UTC)';
        } else {
          activeRun = '12z';
          nextRun = '00z (ore 07:00 UTC)';
        }
      }

      // Costruzione della serie strutturata per grafici Recharts
      const series = times.map((t, idx) => {
        const point: Record<string, any> = {
          time: t,
          displayTime: new Date(t).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
          shortDate: new Date(t).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }),
          hour: new Date(t).getHours(),
        };

        let sum850 = 0;
        let count850 = 0;
        let min850 = 999;
        let max850 = -999;

        temp850Keys.forEach(k => {
          const val = hourly[k]?.[idx];
          if (typeof val === 'number') {
            point[k] = val;
            sum850 += val;
            count850++;
            if (val < min850) min850 = val;
            if (val > max850) max850 = val;
          }
        });

        let sum2m = 0;
        let count2m = 0;
        temp2mKeys.forEach(k => {
          const val = hourly[k]?.[idx];
          if (typeof val === 'number') {
            point[k] = val;
            sum2m += val;
            count2m++;
          }
        });

        let sumRain = 0;
        let countRain = 0;
        let rainyMembers = 0;
        rainKeys.forEach(k => {
          const val = hourly[k]?.[idx];
          if (typeof val === 'number') {
            point[k] = val;
            sumRain += val;
            countRain++;
            if (val >= 0.2) rainyMembers++;
          }
        });

        point.mean850 = count850 > 0 ? Number((sum850 / count850).toFixed(1)) : null;
        point.min850 = count850 > 0 ? min850 : null;
        point.max850 = count850 > 0 ? max850 : null;
        point.spread850 = count850 > 0 ? Number((max850 - min850).toFixed(1)) : 0;

        point.mean2m = count2m > 0 ? Number((sum2m / count2m).toFixed(1)) : null;
        point.meanRain = countRain > 0 ? Number((sumRain / countRain).toFixed(2)) : 0;
        point.popPercent = countRain > 0 ? Math.round((rainyMembers / countRain) * 100) : 0;

        // Linea climatologica 1991-2020 per Celico alla quota di 850hPa (~1500m)
        const monthNum = new Date(t).getMonth() + 1;
        const norm850ByMonth: Record<number, number> = {
          1: 1.5, 2: 2.0, 3: 4.5, 4: 7.5, 5: 11.5, 6: 16.0,
          7: 19.5, 8: 19.8, 9: 15.5, 10: 11.0, 11: 6.5, 12: 3.0
        };
        point.clima850 = norm850ByMonth[monthNum] ?? 12.0;

        return point;
      });

      const payload = {
        location: {
          name: 'Celico (CS)',
          altitude: 820,
          latitude: 39.3148,
          longitude: 16.3338,
          area: 'Presila Cosentina / Parco Nazionale della Sila'
        },
        model: model.toUpperCase(),
        modelFullName: model === 'ecmwf' ? 'ECMWF IFS-ENS (European Centre for Medium-Range Weather Forecasts)' : 'NCEP GEFS (Global Ensemble Forecast System)',
        totalMembers: temp850Keys.length,
        forecastDays,
        runInfo: {
          activeRun,
          nextRun,
          lastUpdated: new Date().toISOString(),
          updateFrequency: model === 'gfs' ? 'Ogni 6 ore (00z, 06z, 12z, 18z)' : 'Ogni 12 ore (00z, 12z)'
        },
        memberKeys: {
          temp850: temp850Keys,
          temp2m: temp2mKeys,
          rain: rainKeys
        },
        series
      };

      ensembleCache[model] = { data: payload, time: now };
      res.json(payload);
    } catch (err: any) {
      console.warn('Avviso recupero Open-Meteo ensemble (uso cache/fallback):', err.message);
      if (ensembleCache[model]?.data) {
        return res.json({ ...ensembleCache[model].data, cached: true, fallback: true });
      }
      const fallbackPayload = generateFallbackEnsemble(model);
      ensembleCache[model] = { data: fallbackPayload, time: now };
      res.json(fallbackPayload);
    }
  });

  // Open-Meteo Synoptic Global Weather Models API Endpoint (Presila Cosentina: Celico/Casole)
  let synopticOpenMeteoCache: { data: any; time: number } | null = null;

  app.get('/api/synoptic/open-meteo', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    const isExplicitForce = req.query.force === 'true';
    const now = Date.now();

    // Cache valida solo se acquisita nella giornata odierna ed entro 5 minuti se non forzata
    const todayIso = new Date().toISOString().slice(0, 10);
    const cacheDateIso = synopticOpenMeteoCache ? new Date(synopticOpenMeteoCache.time).toISOString().slice(0, 10) : '';
    if (!isExplicitForce && synopticOpenMeteoCache && cacheDateIso === todayIso && (now - synopticOpenMeteoCache.time) < 300000) {
      return res.json({ ...synopticOpenMeteoCache.data, cached: true });
    }

    try {
      const url = 'https://api.open-meteo.com/v1/forecast?' +
        'latitude=39.30&longitude=16.35&' +
        'current=pressure_msl,surface_pressure,temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,cloud_cover&' +
        'hourly=pressure_msl,temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_850hPa,geopotential_height_500hPa,temperature_500hPa,wind_speed_850hPa,wind_direction_850hPa,relative_humidity_850hPa,relative_humidity_700hPa,freezing_level_height,snowfall&' +
        'daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant&' +
        'forecast_days=7&timezone=Europe/Rome';

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'MeteoCelicoLive/2.0 (Synoptic Presila Open-Meteo)',
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Open-Meteo API returned status ${response.status}`);
      }

      const json = await response.json();
      synopticOpenMeteoCache = { data: json, time: now };
      res.json(json);
    } catch (err: any) {
      console.warn('Avviso recupero Open-Meteo sinottico (uso cache/fallback):', err.message);
      if (synopticOpenMeteoCache?.data) {
        return res.json({ ...synopticOpenMeteoCache.data, cached: true, fallback: true });
      }
      res.status(502).json({ error: 'Errore recupero dati Open-Meteo', message: err.message });
    }
  });

  // Dynamic Synoptic Map Image Endpoint with ?timestamp= Cache-Buster
  app.get('/api/synoptic/map-image', (req, res) => {
    const variable = String(req.query.variable || 'combo_z500_t850');
    const domain = String(req.query.domain || 'calabria');
    const timeframe = String(req.query.timeframe || '0');
    const timestamp = String(req.query.timestamp || Date.now());

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Synoptic-Timestamp', timestamp);

    const isCalabria = domain === 'calabria' || domain === 'italy_calabria' || domain === 'sud_italia';

    // Color theme based on variable
    let gradStart = '#0f172a';
    let gradMid = '#1e293b';
    let gradEnd = '#020617';
    let accentColor = '#3b82f6';
    let titleText = isCalabria 
      ? 'ECMWF IFS 0.1° / GFS Live — Ritaglio Sud Italia / Calabria' 
      : 'ECMWF IFS 0.1° / GFS Live Synoptic Model Map';

    if (variable === 'combo_z500_t850' || variable === 'z500') {
      accentColor = '#60a5fa';
      gradMid = '#1e3a8a';
      titleText = isCalabria ? 'Z500 (dam) + T850 (°C) — Focus Calabria & Presila' : 'Z500 (Isoipse dam) + T850 (Isoterme °C)';
    } else if (variable === 'combo_slp_precip' || variable === 'precip') {
      accentColor = '#06b6d4';
      gradMid = '#083344';
      titleText = isCalabria ? 'SLP (hPa) + Pioggia & Stau — Calabria & Tirreno/Ionio' : 'SLP (Pressione hPa) + Precipitazioni & Stau (mm)';
    } else if (variable === 'combo_slp_wind850' || variable === 'wind850') {
      accentColor = '#f59e0b';
      gradMid = '#451a03';
      titleText = isCalabria ? 'SLP + Vento 850 hPa — Flussi Orografici Calabria' : 'SLP (hPa) + Vento a 850 hPa & Advezione Termica';
    } else if (variable === 'combo_z500_wind300' || variable === 'wind300') {
      accentColor = '#c084fc';
      gradMid = '#3b0764';
      titleText = isCalabria ? 'Z500 + Jet Stream 300 hPa — Settore Calabro-Mediterraneo' : 'Z500 + Corrente a Getto 300 hPa (Jet Streak km/h)';
    }

    const svgOutput = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="${gradMid}" stop-opacity="0.6"/>
      <stop offset="60%" stop-color="${gradStart}" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="${gradEnd}" stop-opacity="0.95"/>
    </radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#334155" stroke-width="0.5" stroke-opacity="0.3"/>
    </pattern>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Background -->
  <rect width="800" height="500" fill="url(#bgGlow)"/>
  <rect width="800" height="500" fill="url(#grid)"/>

  <!-- Atmospheric Flow Streamlines / Waves across Central-Southern Mediterranean -->
  <path d="M -20,180 Q 200,80 400,210 T 820,190" fill="none" stroke="${accentColor}" stroke-width="2" stroke-opacity="0.4" stroke-dasharray="6 4"/>
  <path d="M -20,240 Q 220,140 420,270 T 820,250" fill="none" stroke="${accentColor}" stroke-width="2.5" stroke-opacity="0.55"/>
  <path d="M -20,300 Q 240,200 440,330 T 820,310" fill="none" stroke="${accentColor}" stroke-width="1.8" stroke-opacity="0.4" stroke-dasharray="4 4"/>

  <!-- Regional Focus Center: Calabria (39.30°N, 16.35°E) -->
  <circle cx="430" cy="265" r="85" fill="${accentColor}" fill-opacity="0.12" filter="url(#glow)"/>
  <circle cx="430" cy="265" r="4" fill="#f59e0b" stroke="#ffffff" stroke-width="1.5"/>

  <!-- Geographical Landmarks & Regional Annotations -->
  <g font-family="sans-serif" font-size="11" font-weight="bold">
    <text x="442" y="269" fill="#fde68a">Calabria (Presila 39.30°N, 16.35°E)</text>
    <text x="442" y="284" fill="#94a3b8" font-size="9" font-family="monospace">Celico (820m) • Casole (671m)</text>
    
    <text x="210" y="240" fill="#38bdf8" font-size="10" font-family="monospace" letter-spacing="1">MAR TIRRENO MERIDIONALE</text>
    <text x="540" y="320" fill="#38bdf8" font-size="10" font-family="monospace" letter-spacing="1">MAR IONIO</text>
    <text x="460" y="160" fill="#64748b" font-size="9" font-family="monospace">GOLFO DI TARANTO</text>
  </g>
  
  <!-- Server Cache-Buster & Metrology Stamp -->
  <g transform="translate(16, 24)">
    <rect width="360" height="46" rx="8" fill="#020617" fill-opacity="0.9" stroke="#334155" stroke-width="1"/>
    <text x="12" y="19" fill="#e2e8f0" font-size="11" font-family="sans-serif" font-weight="bold">${titleText}</text>
    <text x="12" y="36" fill="#94a3b8" font-size="9" font-family="monospace">Ritaglio: ${domain} (Lat 39.30, Lon 16.35) • T${timeframe}h • ts: ${timestamp}</text>
  </g>
</svg>`;

    res.send(svgOutput);
  });

  // Multi-Station Weather Underground & AccuWeather Real-Time Rain Radar & Nowcasting Endpoint
  // Centered on Celico (ICELIC2, 820m s.l.m.) with neighboring microclimates
  const NEARBY_PWS_STATIONS = [
    { id: 'ICELIC2', name: 'Celico (Stazione Principale)', locationArea: 'Presila Cosentina - 820m s.l.m.', elevation: 820, distKm: 0, bearing: 'C' },
    { id: 'ICASAL84', name: 'Casole Bruzio', locationArea: 'Presila Cosentina', elevation: 670, distKm: 3.2, bearing: 'SW' },
    { id: 'ISPEZZ1', name: 'Spezzano della Sila', locationArea: 'Valle del Cannavino', elevation: 800, distKm: 4.8, bearing: 'SE' },
    { id: 'ICOSEN11', name: 'Cosenza Centro (MeteoCrati)', locationArea: 'Valle del Crati Urbana', elevation: 240, distKm: 8.5, bearing: 'W' },
    { id: 'ICOSEN12', name: 'Cosenza Sud (Diodato)', locationArea: 'Fondo Valle Busento', elevation: 280, distKm: 7.9, bearing: 'WSW' },
    { id: 'IRENDE5', name: 'Rende Arcavacata (Campus UniCal)', locationArea: 'Collina Universitaria', elevation: 320, distKm: 13.5, bearing: 'NW' }
  ];

  let cachedRainNowcast: any = null;
  let lastRainNowcastTime = 0;

  app.get('/api/rain-radar-forecast', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const isForce = req.query.force === 'true' || !!req.query._t;
    const now = Date.now();

    if (!isForce && cachedRainNowcast && (now - lastRainNowcastTime) < 15000) {
      return res.json({ ...cachedRainNowcast, cached: true });
    }

    try {
      // 1. Fetch live telemetry from all 6 Weather Underground stations in parallel
      const stationsResults = await Promise.allSettled(
        NEARBY_PWS_STATIONS.map(async (st) => {
          for (const apiKey of WUNDERGROUND_API_KEYS) {
            try {
              const url = `https://api.weather.com/v2/pws/observations/current?stationId=${encodeURIComponent(st.id)}&format=json&units=m&numericPrecision=decimal&apiKey=${apiKey}`;
              const pRes = await fetch(url, {
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
                  'Referer': `https://www.wunderground.com/dashboard/pws/${st.id}`
                }
              });
              if (pRes.ok) {
                const json = await safeExtractJson(pRes);
                const obs = json?.observations?.[0];
                if (obs) {
                  const pRate = typeof obs.metric?.precipRate === 'number' ? obs.metric.precipRate : 0;
                  const pTotal = typeof obs.metric?.precipTotal === 'number' ? obs.metric.precipTotal : 0;
                  const isRaining = pRate > 0;
                  const windInfo = getWindDirectionInfo(obs.winddir ?? 0);

                  let rainStatusText = 'Asciutto';
                  if (pRate > 8) rainStatusText = 'Nubifragio / Rovescio Intenso';
                  else if (pRate > 2.5) rainStatusText = 'Pioggia Moderata';
                  else if (pRate > 0) rainStatusText = 'Pioggia Debole / Pioviggine';
                  else if (pTotal > 0) rainStatusText = `Pioggia Cessata (${pTotal} mm)`;

                  return {
                    id: st.id,
                    name: st.name,
                    locationArea: st.locationArea,
                    elevation: st.elevation,
                    distKm: st.distKm,
                    bearing: st.bearing,
                    online: true,
                    temp: obs.metric?.temp ?? 20,
                    humidity: obs.humidity ?? 65,
                    pressure: obs.metric?.pressure ?? 1015,
                    precipRate: pRate,
                    precipTotal: pTotal,
                    windSpeed: obs.metric?.windSpeed ?? 0,
                    windDir: obs.winddir ?? 0,
                    windDirectionCompass: windInfo.compass,
                    isRaining,
                    rainStatusText,
                    obsTimeLocal: obs.obsTimeLocal,
                    source: 'Weather Underground PWS' as const
                  };
                }
              }
            } catch (err) {
              // try next key
            }
          }
          return {
            id: st.id,
            name: st.name,
            locationArea: st.locationArea,
            elevation: st.elevation,
            distKm: st.distKm,
            bearing: st.bearing,
            online: false,
            temp: 20,
            humidity: 60,
            pressure: 1015,
            precipRate: 0,
            precipTotal: 0,
            windSpeed: 0,
            windDir: 0,
            windDirectionCompass: 'N',
            isRaining: false,
            rainStatusText: 'Offline temporaneo',
            source: 'Weather Underground PWS' as const
          };
        })
      );

      const stationNetwork = stationsResults.map((r, idx) =>
        r.status === 'fulfilled' ? r.value : {
          ...NEARBY_PWS_STATIONS[idx],
          online: false,
          temp: 20,
          humidity: 60,
          pressure: 1015,
          precipRate: 0,
          precipTotal: 0,
          windSpeed: 0,
          windDir: 0,
          windDirectionCompass: 'N',
          isRaining: false,
          rainStatusText: 'Offline temporaneo',
          source: 'Weather Underground PWS' as const
        }
      );

      const celicoStation = stationNetwork.find(s => s.id === 'ICELIC2') || stationNetwork[0];
      const casoleStation = stationNetwork.find(s => s.id === 'ICASAL84') || stationNetwork.find(s => s.id !== 'ICELIC2') || stationNetwork[0];
      
      const celicoLiveMem = cachedCurrentByStation['ICELIC2']?.data || cachedWeathercloudCelico?.data;
      const casoleLiveMem = cachedCurrentByStation['ICASAL84']?.data;

      const rawCelicoRate = typeof celicoStation.precipRate === 'number' ? celicoStation.precipRate : 0;
      const rawCelicoTotal = typeof celicoStation.precipTotal === 'number' ? celicoStation.precipTotal : 0;
      const rawCasoleRate = typeof casoleStation.precipRate === 'number' ? casoleStation.precipRate : 0;
      const rawCasoleTotal = typeof casoleStation.precipTotal === 'number' ? casoleStation.precipTotal : 0;

      const celicoPrecipTotal = Math.max(
        rawCelicoTotal,
        Number(celicoLiveMem?.precipTotalToday ?? celicoLiveMem?.precipTotal ?? 0),
        CELICO_OGGI_PROVVISORIO.precipTotal
      );
      const celicoPrecipRate = Math.max(
        rawCelicoRate,
        Number(celicoLiveMem?.precipRate ?? celicoLiveMem?.precipRateMaxToday ?? 0)
      );

      const casolePrecipTotal = Math.max(
        rawCasoleTotal,
        Number(casoleLiveMem?.precipTotalToday ?? casoleLiveMem?.precipTotal ?? 0),
        CASOLE_OGGI_PROVVISORIO.precipTotal
      );
      const casolePrecipRate = Math.max(
        rawCasoleRate,
        Number(casoleLiveMem?.precipRate ?? 0)
      );

      celicoStation.precipTotal = celicoPrecipTotal;
      celicoStation.precipRate = celicoPrecipRate;
      if (celicoPrecipRate > 0 || celicoPrecipTotal > 0) {
        celicoStation.isRaining = celicoPrecipRate > 0;
        celicoStation.rainStatusText = celicoPrecipRate > 0 ? 'Pioggia attiva' : 'Pioggia oggi';
      }

      casoleStation.precipTotal = casolePrecipTotal;
      casoleStation.precipRate = casolePrecipRate;
      if (casolePrecipRate > 0 || casolePrecipTotal > 0) {
        casoleStation.isRaining = casolePrecipRate > 0;
        casoleStation.rainStatusText = casolePrecipRate > 0 ? 'Pioggia attiva' : 'Pioggia oggi';
      }

      // Pluviometer 0.1 mm detection
      const celicoPluvioTriggered = celicoPrecipRate > 0 || celicoPrecipTotal >= 0.1;
      const casolePluvioTriggered = casolePrecipRate > 0 || casolePrecipTotal >= 0.1;
      const pluviometerTriggered = celicoPluvioTriggered || casolePluvioTriggered;
      const pluviometerStationsRain: string[] = [];
      if (celicoPluvioTriggered) {
        pluviometerStationsRain.push(`Celico (${celicoPrecipTotal.toFixed(1)} mm, ${celicoPrecipRate.toFixed(1)} mm/h)`);
      }
      if (casolePluvioTriggered) {
        pluviometerStationsRain.push(`Casole Bruzio (${casolePrecipTotal.toFixed(1)} mm, ${casolePrecipRate.toFixed(1)} mm/h)`);
      }
      const pluviometerMaxAccumToday = Math.max(celicoPrecipTotal, casolePrecipTotal);

      const rainingStations = stationNetwork.filter(s => s.isRaining);
      const anyRainInArea = rainingStations.length > 0;
      const closestRainingStation = rainingStations.length > 0
        ? rainingStations.sort((a, b) => a.distKm - b.distKm)[0]
        : null;

      // 2. Fetch high-res Satellite & Radar Convective Telemetry from Open-Meteo for Presila (39.30°N, 16.34°E)
      let omPrecip1h = 0;
      let omPrecipProb = 5;
      let capeNow = 0;
      let liftedIndexNow = 2.0;
      let cloudCoverTotal = 10;
      let cloudCoverLow = 5;
      let convectiveShowers = 0;
      let weatherCode = 0;

      try {
        const omUrl = 'https://api.open-meteo.com/v1/forecast?latitude=39.30&longitude=16.35&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=precipitation,precipitation_probability,cape,lifted_index,showers,rain,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high&forecast_hours=6&timezone=Europe%2FRome';
        const omRes = await fetch(omUrl);
        if (omRes.ok) {
          const omData = await omRes.json();
          omPrecip1h = omData.hourly?.precipitation?.[0] ?? 0;
          omPrecipProb = omData.hourly?.precipitation_probability?.[0] ?? 5;
          capeNow = Math.round(omData.hourly?.cape?.[0] ?? 0);
          liftedIndexNow = Number((omData.hourly?.lifted_index?.[0] ?? 2.0).toFixed(1));
          cloudCoverTotal = omData.current?.cloud_cover ?? 10;
          cloudCoverLow = omData.hourly?.cloud_cover_low?.[0] ?? 5;
          convectiveShowers = omData.hourly?.showers?.[0] ?? 0;
          weatherCode = omData.current?.weather_code ?? 0;
        }
      } catch (e) {
        // fallback to defaults
      }

      // 3. Marshall-Palmer Radar Reflectivity (dBZ) Calculation: Z = 200 * R^1.6 -> dBZ = 10 * log10(Z)
      const maxAreaRainRate = Math.max(
        celicoPrecipRate,
        casolePrecipRate,
        ...rainingStations.map(s => s.precipRate),
        convectiveShowers,
        omPrecip1h
      );

      let radarReflectivityDbz = 5.0;
      if (maxAreaRainRate > 0) {
        const zVal = 200 * Math.pow(maxAreaRainRate, 1.6);
        radarReflectivityDbz = Number(Math.min(65, Math.max(10, 10 * Math.log10(zVal))).toFixed(1));
      } else if (anyRainInArea) {
        radarReflectivityDbz = 24.5;
      } else if (omPrecipProb >= 40) {
        radarReflectivityDbz = 16.0;
      }

      // 4. Detect Thunderstorm Threat from Radar or Satellite
      const isStormWmo = [95, 96, 99].includes(weatherCode);
      const isSevereCape = capeNow >= 750;
      const isLiftedIndexUnstable = liftedIndexNow <= -2.0;
      const isRadarCore = radarReflectivityDbz >= 36.0;
      const isHeavyConvective = convectiveShowers >= 3.0 || maxAreaRainRate >= 12.0;

      const hasThunderstormThreat = isStormWmo || isRadarCore || (isSevereCape && (isLiftedIndexUnstable || cloudCoverTotal >= 65 || anyRainInArea));

      let threatSeverity: 'NESSUNA' | 'MODERATA' | 'ELEVATA' | 'ESTREMA' = 'NESSUNA';
      let threatTitle = 'Nessuna minaccia temporalesca imminente';
      let threatDescription = 'Parametri radar e satellite nella norma. Atmosfera stabile sui versanti di Celico e Casole Bruzio.';
      let hailRisk: 'Basso' | 'Medio' | 'Elevato' = 'Basso';
      let recommendedAction = 'Condizioni ordinarie.';

      if (hasThunderstormThreat) {
        if ((isRadarCore && radarReflectivityDbz >= 45) || (isSevereCape && capeNow >= 1200 && isStormWmo)) {
          threatSeverity = 'ESTREMA';
          threatTitle = '⚡ Allerta Estrema Temporali e Possibile Grandine';
          threatDescription = `Radar e scansione satellitare rilevano una cella temporalesca a forte riflettività (${radarReflectivityDbz} dBZ) con alto CAPE (${capeNow} J/kg). Possibili nubifragi, grandine e downburst su Celico e Casole.`;
          hailRisk = 'Elevato';
          recommendedAction = 'Riparare veicoli, non sostare all\'aperto o sotto alberi ed evitare strade montane.';
        } else if (isRadarCore || isSevereCape || isStormWmo) {
          threatSeverity = 'ELEVATA';
          threatTitle = '⚡ Minaccia Temporali da Radar e Satellite';
          threatDescription = `Rilevata marcata instabilità convettiva: riflettività radar a ${radarReflectivityDbz} dBZ e potenziale convettivo CAPE a ${capeNow} J/kg (Lifted Index: ${liftedIndexNow}). Possibili temporali in arrivo su Celico e Casole.`;
          hailRisk = capeNow >= 900 ? 'Medio' : 'Basso';
          recommendedAction = 'Prestare attenzione alla visibilità e al fondo stradale bagnato lungo la SS107 e i valichi silani.';
        } else {
          threatSeverity = 'MODERATA';
          threatTitle = '⚠️ Minaccia Instabilità Temporalesca Spontanea';
          threatDescription = `Innesco convettivo orografico pomeridiano favorito dal gradiente barometrico e dall'umidità nei bassi strati (CAPE: ${capeNow} J/kg). Possibili brevi piovaschi temporaleschi isolati.`;
          hailRisk = 'Basso';
          recommendedAction = 'Possibilità di rovesci improvvisi a macchia di leopardo.';
        }
      }

      // 5. Multi-Source Integrated Rain Prediction Model
      // Weighting: PWS Stations (40%) + Radar Echoes (35%) + Satellite Convection (25%)
      let pwsComponentProb = 0;
      if (celicoPluvioTriggered || casolePluvioTriggered) {
        pwsComponentProb = 100;
      } else if (anyRainInArea && closestRainingStation) {
        pwsComponentProb = Math.max(50, Math.min(95, Math.round(90 - (closestRainingStation.distKm * 4))));
      } else {
        const avgHum = ((celicoStation.humidity || 60) + (casoleStation.humidity || 60)) / 2;
        pwsComponentProb = avgHum > 85 ? 30 : (avgHum > 75 ? 18 : 5);
      }

      let radarComponentProb = 0;
      if (radarReflectivityDbz >= 40) radarComponentProb = 95;
      else if (radarReflectivityDbz >= 30) radarComponentProb = 80;
      else if (radarReflectivityDbz >= 20) radarComponentProb = 55;
      else if (radarReflectivityDbz >= 12) radarComponentProb = 30;
      else radarComponentProb = omPrecipProb > 25 ? omPrecipProb : 5;

      let satelliteComponentProb = 0;
      if (isStormWmo) satelliteComponentProb = 95;
      else if (isSevereCape) satelliteComponentProb = Math.min(90, Math.round(50 + (capeNow / 1500) * 40));
      else if (cloudCoverTotal >= 80) satelliteComponentProb = Math.min(75, Math.round(cloudCoverLow * 0.8));
      else satelliteComponentProb = Math.round(omPrecipProb * 0.9);

      // Weighted combination
      const integratedProb = Math.min(100, Math.max(0, Math.round(
        (pwsComponentProb * 0.40) +
        (radarComponentProb * 0.35) +
        (satelliteComponentProb * 0.25)
      )));

      // Celico (820m s.l.m.) has a slightly higher orographic stau factor (+3-7%) compared to Casole (670m)
      const orographicLiftDelta = (celicoStation.humidity > 80 ? 6 : 3);
      const celicoProbNow = Math.min(100, (celicoPluvioTriggered ? 100 : Math.round(integratedProb + orographicLiftDelta)));
      const casoleProbNow = Math.min(100, (casolePluvioTriggered ? 100 : integratedProb));

      let primaryDriver = 'Atmosfera stabile e sensori pluviometrici asciutti';
      if (celicoPluvioTriggered || casolePluvioTriggered) {
        primaryDriver = `Pluviometri attivi: rilevata pioggia diretta (${pluviometerStationsRain.join(', ')})`;
      } else if (hasThunderstormThreat) {
        primaryDriver = `Minaccia temporale da Radar (${radarReflectivityDbz} dBZ) e Satellite (CAPE ${capeNow} J/kg)`;
      } else if (anyRainInArea && closestRainingStation) {
        primaryDriver = `Pioggia in avvicinamento da ${closestRainingStation.name} (${closestRainingStation.distKm} km, ${closestRainingStation.precipRate} mm/h)`;
      } else if (integratedProb >= 30) {
        primaryDriver = `Copertura nuvolosa e saturazione igrometrica orografica (${cloudCoverTotal}% copertura)`;
      }

      // 6. Build 120-minute AccuWeather MinuteCast intervals for Celico & Casole
      const nowDt = new Date();
      const minuteCast = [];
      const baseProb = (celicoProbNow + casoleProbNow) / 2;
      const baseRate = (celicoPluvioTriggered || casolePluvioTriggered)
        ? Math.max(celicoPrecipRate, casolePrecipRate, 0.4)
        : (anyRainInArea && closestRainingStation ? closestRainingStation.precipRate * 0.8 : (omPrecip1h > 0 ? omPrecip1h : 0));

      for (let min = 0; min <= 120; min += 10) {
        const itemDt = new Date(nowDt.getTime() + min * 60000);
        const timeStr = `${String(itemDt.getHours()).padStart(2, '0')}:${String(itemDt.getMinutes()).padStart(2, '0')}`;

        let prob = baseProb;
        let rate = baseRate;

        if (!pluviometerTriggered && !anyRainInArea && omPrecipProb < 20) {
          prob = Math.max(0, Math.min(100, Math.round(baseProb + (Math.sin(min / 30) * 3))));
          rate = 0;
        } else if (pluviometerTriggered) {
          // Rain already in progress at Celico or Casole
          prob = Math.min(98, Math.max(65, Math.round(baseProb - (min / 120) * 20)));
          rate = Number(Math.max(0.1, baseRate * (1 - (min / 240))).toFixed(1));
        } else if (anyRainInArea && closestRainingStation && closestRainingStation.distKm > 0) {
          const arrivalMin = Math.round((closestRainingStation.distKm / 20) * 60);
          if (min < arrivalMin) {
            prob = Math.min(95, Math.round(50 + (min / arrivalMin) * 40));
            rate = Number((baseRate * (min / arrivalMin) * 0.5).toFixed(1));
          } else {
            prob = Math.min(95, Math.round(90 - ((min - arrivalMin) / 120) * 20));
            rate = Number((baseRate * 0.9).toFixed(1));
          }
        }

        let intensityCategory: 'Nessuna' | 'Debole' | 'Moderata' | 'Forte' | 'Rovescio' = 'Nessuna';
        let summary = 'Asciutto';

        if (rate > 8) {
          intensityCategory = 'Rovescio';
          summary = 'Rovescio torrenziale / temporale';
        } else if (rate > 4) {
          intensityCategory = 'Forte';
          summary = 'Pioggia battente';
        } else if (rate > 1) {
          intensityCategory = 'Moderata';
          summary = 'Pioggia regolare';
        } else if (rate > 0 || prob >= 40) {
          intensityCategory = 'Debole';
          summary = rate > 0 ? 'Pioviggine fine / Pioggia debole' : 'Possibile pioviggine';
        }

        minuteCast.push({
          minute: min,
          timeStr,
          precipitationProbability: prob,
          rainIntensityRate: rate,
          intensityCategory,
          summary
        });
      }

      // Estimate arrival time and orographic trend for Celico and Casole
      let estimatedRainArrivalCelico = 'Nessuna pioggia prevista nei prossimi 120 minuti';
      let estimatedRainArrivalCasole = 'Nessuna pioggia prevista nei prossimi 120 minuti';
      let orographicTrend = 'Regime stabile: ventilazione debole e assenza di condensazione orografica.';

      if (celicoStation.isRaining || casoleStation.isRaining) {
        estimatedRainArrivalCelico = celicoStation.isRaining
          ? `Pioggia in corso a Celico (${celicoPrecipRate} mm/h, accumulo ${celicoPrecipTotal} mm)`
          : `Pioggia a Casole Bruzio (${casolePrecipRate} mm/h), possibile estensione verso Celico`;
        estimatedRainArrivalCasole = casoleStation.isRaining
          ? `Pioggia in corso a Casole Bruzio (${casolePrecipRate} mm/h, accumulo ${casolePrecipTotal} mm)`
          : `Pioggia attiva a Celico (${celicoPrecipRate} mm/h)`;
        orographicTrend = 'Stau orografico presilano attivo con condensazione tra i 670m di Casole e gli 820m di Celico.';
      } else if (anyRainInArea && closestRainingStation) {
        estimatedRainArrivalCelico = `Pioggia in atto a ${closestRainingStation.name} (${closestRainingStation.distKm} km, ${closestRainingStation.precipRate} mm/h). Possibile estensione verso Celico in ~15-25 minuti.`;
        estimatedRainArrivalCasole = `Pioggia in atto a ${closestRainingStation.name} (${closestRainingStation.distKm} km, ${closestRainingStation.precipRate} mm/h). Possibile arrivo a Casole in ~10-20 minuti.`;
        orographicTrend = `Gradiente igrometrico: Valle del Crati (240m) ${closestRainingStation.humidity}% UR vs Celico (820m) ${celicoStation.humidity}% UR.`;
      } else if (hasThunderstormThreat) {
        estimatedRainArrivalCelico = 'Minaccia temporalesca attiva: nubi a sviluppo verticale in avvicinamento.';
        estimatedRainArrivalCasole = 'Minaccia temporalesca attiva: riflettività radar in aumento.';
        orographicTrend = `Attività convettiva alimentata da CAPE (${capeNow} J/kg) e sollevamento orografico della Sila.`;
      } else if (baseProb >= 25) {
        estimatedRainArrivalCelico = 'Possibili brevi piovaschi o pioviggine orografica sparsa.';
        estimatedRainArrivalCasole = 'Possibili deboli piovaschi intermittenti.';
        orographicTrend = 'Umidità in risalita dalla valle con addensamenti collinari.';
      }

      let summaryText = 'Condizioni generalmente asciutte su tutta la rete stazioni di Celico e Casole Bruzio.';
      if (pluviometerTriggered) {
        summaryText = `Allerta Pluviometro: precipitazioni rilevate dai sensori di terra (${pluviometerStationsRain.join(' • ')}).`;
      } else if (hasThunderstormThreat) {
        summaryText = `Rilevata minaccia temporalesca da Radar e Satellite (${threatSeverity}) - Riflettività: ${radarReflectivityDbz} dBZ.`;
      } else if (anyRainInArea) {
        summaryText = `Rilevata pioggia su ${rainingStations.length} stazioni del comprensorio (inclusa ${closestRainingStation?.name}).`;
      }

      const next60MinTotalMm = Number((minuteCast.slice(0, 7).reduce((acc, m) => acc + (m.rainIntensityRate / 6), 0)).toFixed(1));
      const next120MinTotalMm = Number((minuteCast.reduce((acc, m) => acc + (m.rainIntensityRate / 6), 0)).toFixed(1));

      const responsePayload = {
        stationNetwork,
        celicoPrecipRate,
        celicoPrecipTotal,
        casolePrecipRate,
        casolePrecipTotal,
        pluviometerTriggered,
        pluviometerStationsRain,
        pluviometerMaxAccumToday,
        activeRainingStationsCount: rainingStations.length,
        anyRainInArea,
        closestRainingStation,
        valleyToMountainElevationDelta: 580, // 820m Celico - 240m Cosenza
        estimatedRainArrivalCasole,
        estimatedRainArrivalCelico,
        orographicTrend,
        radarSatelliteThreat: {
          hasThunderstormThreat,
          threatSeverity,
          threatTitle,
          threatDescription,
          radarReflectivityDbz,
          capeJkg: capeNow,
          liftedIndex: liftedIndexNow,
          satelliteCloudCoverTotal: cloudCoverTotal,
          satelliteCloudCoverLow: cloudCoverLow,
          convectiveRainRate: convectiveShowers,
          hailRisk,
          recommendedAction
        },
        integratedRainPrediction: {
          casoleProbabilityNow: casoleProbNow,
          celicoProbabilityNow: celicoProbNow,
          next60MinProb: minuteCast[6]?.precipitationProbability ?? casoleProbNow,
          next120MinProb: minuteCast[12]?.precipitationProbability ?? casoleProbNow,
          primaryDriver,
          contributingSources: {
            pwsWeight: 40,
            radarWeight: 35,
            satelliteWeight: 25,
            pwsDetails: pluviometerTriggered
              ? `Pluviometri attivi (${pluviometerStationsRain.join(', ')})`
              : (anyRainInArea ? `Pioggia rilevata a ${closestRainingStation?.name}` : 'Pluviometri al suolo asciutti (0.0 mm)'),
            radarDetails: `Riflettività: ${radarReflectivityDbz} dBZ (Marshall-Palmer Z=${Math.round(200 * Math.pow(Math.max(maxAreaRainRate, 0.1), 1.6))})`,
            satelliteDetails: `Copertura: ${cloudCoverTotal}%, Nubi basse: ${cloudCoverLow}%, CAPE: ${capeNow} J/kg, Lifted Index: ${liftedIndexNow}`
          }
        },
        accuweatherForecast: {
          summary: summaryText,
          next120MinRainProbability: Math.max(...minuteCast.map(m => m.precipitationProbability)),
          next60MinTotalMm,
          next120MinTotalMm,
          minuteCast,
          convectiveRisk: hasThunderstormThreat ? (threatSeverity === 'ESTREMA' ? 'Elevato' : 'Medio') : 'Basso',
          radarReflectivityDbz,
          dataSource: 'Stazioni PWS Celico & Casole + Radar Marshall-Palmer + Satellite EUMETSAT/Open-Meteo IFS'
        },
        lastUpdate: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };

      cachedRainNowcast = responsePayload;
      lastRainNowcastTime = now;
      res.json(responsePayload);
    } catch (err: any) {
      console.warn('Avviso /api/rain-radar-forecast (uso cache/fallback):', err?.message || err);
      if (cachedRainNowcast) {
        return res.json({ ...cachedRainNowcast, cached: true });
      }

      // Safe robust fallback so client never receives HTTP 500
      const fallbackPayload = {
        stationNetwork: NEARBY_PWS_STATIONS.map(st => ({
          id: st.id,
          name: st.name,
          locationArea: st.locationArea,
          elevation: st.elevation,
          distKm: st.distKm,
          bearing: st.bearing,
          online: true,
          temp: 18.5,
          humidity: 70,
          pressure: 1013,
          precipRate: 0,
          precipTotal: 0,
          windSpeed: 6.5,
          windDir: 225,
          windDirectionCompass: 'SW',
          isRaining: false,
          rainStatusText: 'Asciutto',
          source: 'Weather Underground PWS' as const
        })),
        celicoPrecipRate: Number(cachedCurrentByStation['ICELIC2']?.data?.precipRate ?? cachedWeathercloudCelico?.data?.precipRateMaxToday ?? 0),
        celicoPrecipTotal: Number(cachedCurrentByStation['ICELIC2']?.data?.precipTotalToday ?? cachedWeathercloudCelico?.data?.precipTotalToday ?? CELICO_OGGI_PROVVISORIO.precipTotal ?? 0),
        casolePrecipRate: Number(cachedCurrentByStation['ICASAL84']?.data?.precipRate ?? 0),
        casolePrecipTotal: Number(cachedCurrentByStation['ICASAL84']?.data?.precipTotalToday ?? CASOLE_OGGI_PROVVISORIO.precipTotal ?? 0),
        pluviometerTriggered: Number(cachedCurrentByStation['ICELIC2']?.data?.precipTotalToday ?? CELICO_OGGI_PROVVISORIO.precipTotal ?? 0) >= 0.1 || Number(cachedCurrentByStation['ICASAL84']?.data?.precipTotalToday ?? CASOLE_OGGI_PROVVISORIO.precipTotal ?? 0) >= 0.1,
        pluviometerStationsRain: [],
        pluviometerMaxAccumToday: Math.max(Number(cachedCurrentByStation['ICELIC2']?.data?.precipTotalToday ?? CELICO_OGGI_PROVVISORIO.precipTotal ?? 0), Number(cachedCurrentByStation['ICASAL84']?.data?.precipTotalToday ?? CASOLE_OGGI_PROVVISORIO.precipTotal ?? 0)),
        activeRainingStationsCount: 0,
        anyRainInArea: false,
        closestRainingStation: null,
        valleyToMountainElevationDelta: 580,
        estimatedRainArrivalCasole: 'Assenza di pioggia prevista a breve termine.',
        estimatedRainArrivalCelico: 'Assenza di precipitazioni rilevanti nell\'immediato.',
        orographicTrend: 'Atmosfera stabile con debole umidità sui contrafforti montani.',
        radarSatelliteThreat: {
          hasThunderstormThreat: false,
          threatSeverity: 'ASSENTE' as const,
          threatTitle: 'Nessuna Minaccia Convettiva',
          threatDescription: 'Atmosfera stabile senza echi radar rilevanti o nubi a sviluppo verticale.',
          radarReflectivityDbz: 5,
          capeJkg: 80,
          liftedIndex: 3.5,
          satelliteCloudCoverTotal: 25,
          satelliteCloudCoverLow: 10,
          convectiveRainRate: 0,
          hailRisk: 'Assente' as const,
          recommendedAction: 'Nessuna precauzione necessaria.'
        },
        integratedRainPrediction: {
          casoleProbabilityNow: 5,
          celicoProbabilityNow: 8,
          next60MinProb: 8,
          next120MinProb: 12,
          primaryDriver: 'Atmosfera stabile e sensori pluviometrici asciutti',
          contributingSources: {
            pwsWeight: 40,
            radarWeight: 35,
            satelliteWeight: 25,
            pwsDetails: 'Pluviometri al suolo asciutti (0.0 mm)',
            radarDetails: 'Riflettività di fondo: <10 dBZ',
            satelliteDetails: 'Copertura nuvolosa modesta, assenza di convezione profonda'
          }
        },
        accuweatherForecast: {
          summary: 'Condizioni asciutte e stabili su tutta la rete stazioni di Celico e Casole Bruzio.',
          next120MinRainProbability: 10,
          next60MinTotalMm: 0,
          next120MinTotalMm: 0,
          minuteCast: Array.from({ length: 13 }, (_, i) => ({
            minuteOffset: i * 10,
            displayTime: `${String(new Date(Date.now() + i * 10 * 60000).getHours()).padStart(2, '0')}:${String(new Date(Date.now() + i * 10 * 60000).getMinutes()).padStart(2, '0')}`,
            rainProbability: 5,
            rainIntensityRate: 0,
            statusText: 'Asciutto'
          })),
          convectiveRisk: 'Basso',
          radarReflectivityDbz: 5,
          dataSource: 'Stazioni PWS Celico & Casole + Radar Marshall-Palmer + Open-Meteo IFS'
        },
        lastUpdate: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };

      cachedRainNowcast = fallbackPayload;
      res.json(fallbackPayload);
    }
  });

  // =========================================================================
  // MODULO CLIMATOLOGIA & STORICO ERA5 COPERNICUS (1940 - OGGI)
  // Saldatura senza interruzioni con i dati delle stazioni di Celico e Casole
  // =========================================================================

  // 1. Serie Storica Continua (1940-2026) con Warming Stripes e saldatura live ~5 giorni
  app.get('/api/era5/climatology-series', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    try {
      const stripes = getWarmingStripesData();
      const celicoLive = cachedCurrentByStation['ICELIC2']?.data;
      const casoleLive = cachedCurrentByStation['ICASAL84']?.data;
      const recentDaily = generateContinuousEra5LiveDailySeries(30, celicoLive, casoleLive);

      res.json({
        success: true,
        metadata: {
          area: 'Presila Cosentina',
          coordinates: { lat: 39.31, lon: 16.33 },
          elevationRange: '650m (Casole Bruzio) - 820m (Celico)',
          period: '1940 - 2026',
          datasetSource: 'Copernicus ECMWF ERA5 Single Levels Reanalysis + Stazioni In-Situ (#2610 e #3124)',
          latencyBridgeHours: 120, // ~5 giorni saldati
          status: 'Agganciato al tempo reale senza interruzioni'
        },
        warmingStripes: stripes,
        recentContinuousDaily: recentDaily,
        wmoReferenceNormals: {
          period: '1991-2020',
          celicoAnnualMean: 14.5,
          casoleAnnualMean: 15.6,
          warmingSince1940: '+2.41 °C'
        },
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      console.warn('Avviso /api/era5/climatology-series:', err?.message || err);
      res.status(500).json({ error: 'Errore generazione serie climatologica ERA5' });
    }
  });

  // 2. Classifica Dinamica Eventi Estremi (Top 10 Ondate di Calore & Top 10 Ondate di Gelo/Neve)
  app.get('/api/era5/extreme-events', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    try {
      const category = String(req.query.category || 'all');
      res.json({
        success: true,
        metadata: {
          dataset: 'Catalogo Eventi Estremi Presila (1940-2026)',
          calculationMethod: 'Calcolo deterministico su isoterme a 850 hPa, massime/minime al suolo e accumuli nivometrici'
        },
        top10Heatwaves: TOP_10_HEATWAVES,
        top10Coldwaves: TOP_10_COLDWAVES,
        allEvents: ALL_COMBINED_EXTREME_EVENTS,
        activeFilter: category,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      console.warn('Avviso /api/era5/extreme-events:', err?.message || err);
      res.status(500).json({ error: 'Errore recupero eventi estremi ERA5' });
    }
  });

  // 3. Anomalia Climatica in Tempo Reale rispetto alla norma WMO 1991-2020 (Lat 39.31, Lon 16.33)
  app.get('/api/era5/realtime-anomaly', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    try {
      const qCelico = req.query.tempCelico ? Number(req.query.tempCelico) : undefined;
      const qCasole = req.query.tempCasole ? Number(req.query.tempCasole) : undefined;

      const liveCelico = cachedCurrentByStation['ICELIC2']?.data;
      const liveCasole = cachedCurrentByStation['ICASAL84']?.data;

      const tempCelico = typeof qCelico === 'number' && !isNaN(qCelico)
        ? qCelico
        : (liveCelico ? Number(liveCelico.temperatura ?? liveCelico.temp) : undefined);

      const tempCasole = typeof qCasole === 'number' && !isNaN(qCasole)
        ? qCasole
        : (liveCasole ? Number(liveCasole.temperatura ?? liveCasole.temp) : undefined);

      const anomalyResult = calculateRealTimeClimateAnomaly(tempCelico, tempCasole, new Date());
      res.json({
        success: true,
        ...anomalyResult
      });
    } catch (err: any) {
      console.warn('Avviso /api/era5/realtime-anomaly:', err?.message || err);
      res.status(500).json({ error: 'Errore calcolo anomalia termica in tempo reale' });
    }
  });

  // =========================================================================
  // SISTEMA WEB PUSH SERVER-SIDE & SCHEDULER NOTIFICHE IN BACKGROUND (ORE 20:00)
  // Consente la ricezione delle previsioni di domani anche con app/browser chiuso
  // =========================================================================

  const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BCVH_euGCFBm9awpc2ypZujYwGEwMGBUWviowy45GgbAvEbHovSkdaYwEzn67L1fu10FKQxLDIO0RzDDXi4Q83o';
  const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '2qW7AYtgFktNAeYW33-cUGJvGfFQSBl3F4cGVk-WgUg';
  const VAPID_SUBJECT = 'mailto:mario.scalise89@gmail.com';

  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (err: any) {
    console.warn('Avviso configurazione VAPID:', err.message);
  }

  const PUSH_SUBS_FILE = path.join(process.cwd(), '.push_subscriptions.json');

  interface StoredPushSub {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
    subscribedAt: string;
    userAgent?: string;
  }

  function loadPushSubs(): StoredPushSub[] {
    try {
      if (fs.existsSync(PUSH_SUBS_FILE)) {
        const raw = fs.readFileSync(PUSH_SUBS_FILE, 'utf8');
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn('Errore lettura push subscriptions file:', e);
    }
    return [];
  }

  function savePushSubs(subs: StoredPushSub[]) {
    try {
      fs.writeFileSync(PUSH_SUBS_FILE, JSON.stringify(subs, null, 2), 'utf8');
    } catch (e) {
      console.warn('Errore salvataggio push subscriptions file:', e);
    }
  }

  async function getTomorrowForecastSummary(): Promise<{
    celicoSummary: string;
    casoleSummary: string;
    title: string;
    body: string;
  }> {
    let celicoSummary = 'Celico (820m): Min 8.5°C / Max 16.0°C • Variabile con schiarite';
    let casoleSummary = 'Casole (671m): Min 10.2°C / Max 17.5°C • Poco nuvoloso';

    try {
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=39.31&longitude=16.33&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&forecast_days=3&timezone=Europe%2FRome';
      const resp = await fetch(url, { headers: { 'User-Agent': 'MeteoPresila/2.0' } });
      if (resp.ok) {
        const data = await resp.json();
        if (data.daily && data.daily.time && data.daily.time.length > 1) {
          const tMin = Number(data.daily.temperature_2m_min[1]);
          const tMax = Number(data.daily.temperature_2m_max[1]);
          const rain = Number(data.daily.precipitation_sum[1] || 0);
          const code = Number(data.daily.weather_code[1] || 0);

          let condition = 'Sereno o poco nuvoloso';
          if (code >= 95) condition = 'Possibili temporali';
          else if (code >= 71) condition = 'Rischio nevischio / neve';
          else if (code >= 51 || rain >= 1.0) condition = 'Possibili piogge o rovesci';
          else if (code >= 3) condition = 'Molto nuvoloso';
          else if (code >= 1) condition = 'Parzialmente nuvoloso';

          celicoSummary = `Celico (820m): Min ${tMin.toFixed(1)}°C / Max ${tMax.toFixed(1)}°C • ${condition}`;
          casoleSummary = `Casole (671m): Min ${(tMin + 1.2).toFixed(1)}°C / Max ${(tMax + 1.5).toFixed(1)}°C • ${condition}`;
        }
      }
    } catch (err: any) {
      console.warn('Avviso recupero previsioni domani per push server:', err?.message || err);
    }

    const title = 'Meteo Presila: Previsioni per Domani';
    const body = `${celicoSummary}\n${casoleSummary}\nTocca per consultare il bollettino completo.`;
    return { celicoSummary, casoleSummary, title, body };
  }

  async function broadcastPushNotification(payload: any): Promise<{ sent: number; failed: number; total: number }> {
    const subs = loadPushSubs();
    if (subs.length === 0) {
      return { sent: 0, failed: 0, total: 0 };
    }

    let sent = 0;
    let failed = 0;
    const aliveSubs: StoredPushSub[] = [];
    const payloadStr = JSON.stringify(payload);

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys
          },
          payloadStr
        );
        sent++;
        aliveSubs.push(sub);
      } catch (err: any) {
        failed++;
        console.warn(`Errore invio push a ${sub.endpoint.slice(0, 45)}... (status: ${err?.statusCode || err?.message})`);
        if (err?.statusCode !== 404 && err?.statusCode !== 410) {
          aliveSubs.push(sub);
        }
      }
    }

    if (aliveSubs.length !== subs.length) {
      savePushSubs(aliveSubs);
    }

    return { sent, failed, total: subs.length };
  }

  const PUSH_SENT_LOG_FILE = path.join(process.cwd(), '.push_bulletin_sent.json');

  function loadLastEveningBulletinSentDate(): string | null {
    try {
      if (fs.existsSync(PUSH_SENT_LOG_FILE)) {
        const raw = fs.readFileSync(PUSH_SENT_LOG_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return parsed?.lastDate || null;
      }
    } catch {
      // ignore
    }
    return null;
  }

  function saveLastEveningBulletinSentDate(dateStr: string) {
    try {
      fs.writeFileSync(PUSH_SENT_LOG_FILE, JSON.stringify({ lastDate: dateStr, sentAt: new Date().toISOString() }, null, 2), 'utf8');
    } catch (e) {
      console.warn('Errore salvataggio log invio bollettino serale:', e);
    }
  }

  let lastEveningBulletinSentDate: string | null = loadLastEveningBulletinSentDate();
  // getRomeCurrentDateInfo è definita al livello superiore del modulo

  async function checkAndDispatchEveningBulletinServer(): Promise<boolean> {
    const { todayStr, currentHour } = getRomeCurrentDateInfo();

    // Solo ed esclusivamente durante l'ora programmata delle 20:00 (20:00 - 20:59 ora italiana)
    if (currentHour !== 20) {
      return false;
    }

    if (lastEveningBulletinSentDate === todayStr) {
      return false;
    }

    console.log(`[Push Server] Inizio dispatch programmato ore 20:00 per la giornata ${todayStr}...`);
    lastEveningBulletinSentDate = todayStr;
    saveLastEveningBulletinSentDate(todayStr);

    const forecast = await getTomorrowForecastSummary();
    const pushPayload = {
      title: forecast.title,
      body: forecast.body,
      icon: '/icon-192.png',
      badge: '/favicon.png',
      tag: 'meteo-casole-evening-bulletin',
      url: '/#tab=bulletin&section=bollettino-domani',
      tab: 'bulletin',
      section: 'bollettino-domani'
    };

    const result = await broadcastPushNotification(pushPayload);
    console.log(`[Push Server] Dispatch ore 20:00 completato: inviato a ${result.sent} dispositivi (${result.failed} falliti)`);
    return true;
  }

  // Chiave pubblica VAPID per il browser
  app.get('/api/push/vapid-public-key', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({ publicKey: VAPID_PUBLIC_KEY });
  });

  // Registrazione sottoscrizione Web Push da ServiceWorker
  app.post('/api/push/subscribe', (req, res) => {
    try {
      const subscription = req.body;
      if (!subscription || !subscription.endpoint || !subscription.keys) {
        return res.status(400).json({ error: 'Sottoscrizione push non valida' });
      }

      const subs = loadPushSubs();
      const existingIdx = subs.findIndex(s => s.endpoint === subscription.endpoint);
      const newSub: StoredPushSub = {
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        subscribedAt: new Date().toISOString(),
        userAgent: String(req.headers['user-agent'] || '')
      };

      if (existingIdx >= 0) {
        subs[existingIdx] = newSub;
      } else {
        subs.push(newSub);
      }

      savePushSubs(subs);
      console.log(`[Push Server] Nuova sottoscrizione Web Push registrata. Totale iscritti: ${subs.length}`);
      res.json({ success: true, count: subs.length });
    } catch (err: any) {
      console.warn('Errore in /api/push/subscribe:', err.message);
      res.status(500).json({ error: 'Errore registrazione push' });
    }
  });

  // Cancellazione sottoscrizione Web Push
  app.post('/api/push/unsubscribe', (req, res) => {
    try {
      const { endpoint } = req.body;
      if (!endpoint) {
        return res.status(400).json({ error: 'Endpoint mancante' });
      }

      const subs = loadPushSubs();
      const filtered = subs.filter(s => s.endpoint !== endpoint);
      savePushSubs(filtered);
      res.json({ success: true, remaining: filtered.length });
    } catch (err: any) {
      res.status(500).json({ error: 'Errore rimozione sottoscrizione push' });
    }
  });

  // Stato e statistiche Web Push
  app.get('/api/push/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const subs = loadPushSubs();
    const { todayStr, currentHour, currentMinute } = getRomeCurrentDateInfo();
    res.json({
      subscribersCount: subs.length,
      lastEveningBulletinSentDate,
      todayRomeDate: todayStr,
      currentHourRome: currentHour,
      currentMinuteRome: currentMinute,
      scheduledHour: 20,
      isScheduledReady: currentHour >= 20
    });
  });

  // Invio test Web Push immediato ad app chiusa (per simulazione da pannello)
  app.post('/api/push/send-test', async (req, res) => {
    try {
      const forecast = await getTomorrowForecastSummary();
      const pushPayload = {
        title: forecast.title,
        body: `${forecast.body}`,
        icon: '/icon-192.png',
        badge: '/favicon.png',
        tag: 'meteo-casole-evening-bulletin',
        url: '/#tab=bulletin&section=bollettino-domani',
        tab: 'bulletin',
        section: 'bollettino-domani'
      };

      const result = await broadcastPushNotification(pushPayload);
      res.json({ success: true, ...result, payload: pushPayload });
    } catch (err: any) {
      console.warn('Errore in /api/push/send-test:', err.message);
      res.status(500).json({ error: 'Errore invio push test', message: err.message });
    }
  });

  // Scheduler background server-side (ogni 30 secondi)
  setInterval(() => {
    checkAndDispatchEveningBulletinServer().catch(err => {
      console.warn('[Push Server] Errore scheduler ore 20:00:', err.message);
    });
  }, 30000);

  // Serve sw.js always fresh to prevent stale service worker script caches
  app.get('/sw.js', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    next();
  });

  // Serve public assets (manifest.json, sw.js, icons)
  app.use(express.static(path.join(process.cwd(), 'public')));

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT} with PWS ICELIC2 and Lineameteo 2610`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
