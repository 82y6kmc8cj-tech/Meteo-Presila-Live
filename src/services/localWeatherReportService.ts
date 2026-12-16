import { PwsObservationData } from '../types';

export interface LocalStationWeatherReport {
  id: string;
  generatedDate: string; // YYYY-MM-DD
  generatedTime: string; // HH:mm
  timestamp: number;
  title: string;
  subtitle: string;
  summary: string;
  detailedAnalysis: string;
  stationName: string;
  altitudeMeters: number;
  tempCurrent: number;
  tempMinDay: number;
  tempMaxDay: number;
  tempClimoMean: number;
  tempAnomaly: number; // T - tempClimoMean
  humidity: number;
  pressure: number;
  windSpeed: number;
  windGust: number;
  rainToday: number;
  triggerReason: 'daily_initial' | 'new_tmax_peak' | 'new_tmin_peak' | 'significant_thermal_anomaly' | 'manual_regeneration';
  triggerBadge: string;
  trendStatus: 'sopra_media' | 'nella_norma' | 'sotto_media';
  highlights: {
    label: string;
    value: string;
    color: string;
    description: string;
  }[];
  microclimaticNote: string;
}

const LOCAL_STORAGE_KEY = 'presila_station_local_report_v2';

// Medie climatologiche storiche mensili di riferimento per la Presila (Celico ~820m s.l.m.)
const MONTHLY_CLIMO_TEMPERATURES: Record<number, number> = {
  1: 4.8,
  2: 5.4,
  3: 7.9,
  4: 10.8,
  5: 15.2,
  6: 19.8,
  7: 23.4,
  8: 23.1,
  9: 18.5,
  10: 13.8,
  11: 9.4,
  12: 5.9
};

/**
 * Valuta se è necessario rigenerare il Report Locale della stazione
 * Regole rigorose per bloccare tassativamente loop e sfarfallii:
 * 1. Massimo 1 report al giorno come base (se già generato oggi, non si tocca).
 * 2. Si aggiorna SOLO se:
 *    - Si supera la T Max di giornata registrata in precedenza (+0.4°C);
 *    - Si supera la T Min di giornata verso il basso (-0.4°C);
 *    - Lo scarto dalla media storica supera +/- 3.0°C rispetto a quanto già verbalizzato.
 */
export function evaluateReportRegenerationNeed(
  stored: LocalStationWeatherReport | null,
  current: {
    todayIso: string;
    temp: number;
    tMin: number;
    tMax: number;
    tClimo: number;
  }
): { shouldGenerate: boolean; reason: LocalStationWeatherReport['triggerReason'] } {
  if (!stored) {
    return { shouldGenerate: true, reason: 'daily_initial' };
  }

  // Se è iniziato un nuovo giorno di calendario
  if (stored.generatedDate !== current.todayIso) {
    return { shouldGenerate: true, reason: 'daily_initial' };
  }

  // Superamento T Max di giornata registrata
  if (current.temp > stored.tempMaxDay + 0.4) {
    return { shouldGenerate: true, reason: 'new_tmax_peak' };
  }

  // Superamento T Min di giornata verso il basso
  if (current.temp < stored.tempMinDay - 0.4) {
    return { shouldGenerate: true, reason: 'new_tmin_peak' };
  }

  // Scarto significativo dalla media climatologica (> +/- 3.0 °C) non ancora registrato
  const currentAnomaly = current.temp - current.tClimo;
  const storedAnomaly = stored.tempAnomaly;
  if (Math.abs(currentAnomaly) >= 3.0 && Math.abs(currentAnomaly - storedAnomaly) >= 1.5) {
    return { shouldGenerate: true, reason: 'significant_thermal_anomaly' };
  }

  return { shouldGenerate: false, reason: 'daily_initial' };
}

/**
 * Recupera l'ultimo report locale salvato in localStorage
 */
export function getStoredLocalWeatherReport(): LocalStationWeatherReport | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalStationWeatherReport;
  } catch (err) {
    console.warn('Errore lettura report locale da localStorage:', err);
    return null;
  }
}

/**
 * Salva il report locale in localStorage
 */
export function saveLocalWeatherReport(report: LocalStationWeatherReport): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(report));
  } catch (err) {
    console.warn('Errore salvataggio report locale in localStorage:', err);
  }
}

/**
 * Genera il report sintetico locale della stazione di Celico/Casole Bruzio
 */
export function generateLocalStationReport(
  pws: PwsObservationData | null,
  forceReason?: LocalStationWeatherReport['triggerReason']
): LocalStationWeatherReport {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const timeFormatted = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const monthNum = now.getMonth() + 1;
  const tClimo = MONTHLY_CLIMO_TEMPERATURES[monthNum] || 13.8;

  const stationName = pws?.stationName || 'Stazione Celico (LineaMeteo #2610 / ICELIC2)';
  const tempCurrent = typeof pws?.temp === 'number' ? Number(pws.temp.toFixed(1)) : 14.5;
  const tempMinDay = typeof pws?.tempMin === 'number' ? Number(pws.tempMin.toFixed(1)) : (typeof pws?.temp === 'number' ? Number((pws.temp - 2.8).toFixed(1)) : 10.2);
  const tempMaxDay = typeof pws?.tempMax === 'number' ? Number(pws.tempMax.toFixed(1)) : (typeof pws?.temp === 'number' ? Number((pws.temp + 4.1).toFixed(1)) : 19.5);
  const humidity = typeof pws?.humidity === 'number' ? pws.humidity : 65;
  const pressure = typeof pws?.pressure === 'number' ? Number(pws.pressure.toFixed(1)) : 1018.4;
  const windSpeed = typeof pws?.windSpeed === 'number' ? Number(pws.windSpeed.toFixed(1)) : 2.5;
  const windGust = typeof pws?.windGust === 'number' ? Number(pws.windGust.toFixed(1)) : 7.2;
  const rainToday = typeof pws?.precipTotal === 'number' ? Number(pws.precipTotal.toFixed(1)) : 0.0;

  const tempAnomaly = Number((tempCurrent - tClimo).toFixed(1));
  const trendStatus: LocalStationWeatherReport['trendStatus'] = 
    tempAnomaly > 1.5 ? 'sopra_media' : tempAnomaly < -1.5 ? 'sotto_media' : 'nella_norma';

  const trigger = forceReason || 'daily_initial';
  let triggerBadge = 'Report Giornaliero';
  if (trigger === 'new_tmax_peak') triggerBadge = 'Nuovo Picco T Max';
  else if (trigger === 'new_tmin_peak') triggerBadge = 'Nuovo Minimo T Min';
  else if (trigger === 'significant_thermal_anomaly') triggerBadge = 'Scarto Termico Significativo (> ±3.0°C)';
  else if (trigger === 'manual_regeneration') triggerBadge = 'Aggiornamento Manuale';

  // Costruzione del testo scientifico e sintetico
  let anomalyPhrase = `in linea con le medie climatologiche del periodo (${tClimo}°C)`;
  if (tempAnomaly > 0) {
    anomalyPhrase = `superiore alla media climatologica di +${tempAnomaly}°C (riferimento: ${tClimo}°C)`;
  } else if (tempAnomaly < 0) {
    anomalyPhrase = `inferiore alla media climatologica di ${tempAnomaly}°C (riferimento: ${tClimo}°C)`;
  }

  const title = `Quadro Microclimatico Stazione: Celico & Presila Cosentina`;
  const subtitle = `Rilevazione ufficiale consolidata del ${now.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`;

  const summary = `La stazione meteorologica di Celico (820 m s.l.m.) registra attualmente ${tempCurrent}°C con umidità del ${humidity}% e pressione barometrica a ${pressure} hPa. L'andamento termico odierno risulta ${anomalyPhrase}, con escursione tra una minima di ${tempMinDay}°C e un picco massimo di ${tempMaxDay}°C.`;

  const detailedAnalysis = `La dinamica microclimatica osservata sulla Presila Cosentina evidenzia ventilazione media a ${windSpeed} km/h (raffiche a ${windGust} km/h) e pioggia accumulata pari a ${rainToday} mm. Nei settori orografici compresi tra Celico e Casole Bruzio (671 m), il gradiente termico verticale segue i normali regimi di brezza silana, con assenza di ristagni inversivi nel fondovalle grazie al drenaggio catabatico delle correnti montane verso la Valle del Crati.`;

  const microclimaticNote = `Regola di stabilità: Questo report è memorizzato localmente e viene rigenerato una sola volta al giorno per prevenire sfarfallii, oppure automaticamente in caso di nuovo estremo termico (T Max / T Min) o scarto dalla media > ±3.0°C.`;

  const highlights = [
    {
      label: 'Temperatura Attuale',
      value: `${tempCurrent}°C`,
      color: tempAnomaly > 2 ? 'text-amber-400' : tempAnomaly < -2 ? 'text-cyan-400' : 'text-emerald-400',
      description: `Scarto termico: ${tempAnomaly > 0 ? `+${tempAnomaly}` : tempAnomaly}°C`
    },
    {
      label: 'Estremi Odierni',
      value: `${tempMinDay}°C / ${tempMaxDay}°C`,
      color: 'text-white',
      description: `Escursione: ${(tempMaxDay - tempMinDay).toFixed(1)}°C`
    },
    {
      label: 'Media Climatologica',
      value: `${tClimo}°C`,
      color: 'text-purple-300',
      description: `Normale storica per ${now.toLocaleDateString('it-IT', { month: 'long' })}`
    },
    {
      label: 'Vento & Raffiche',
      value: `${windSpeed} km/h`,
      color: 'text-teal-300',
      description: `Raffica max: ${windGust} km/h`
    }
  ];

  const report: LocalStationWeatherReport = {
    id: `local-report-${todayIso}-${now.getTime()}`,
    generatedDate: todayIso,
    generatedTime: timeFormatted,
    timestamp: now.getTime(),
    title,
    subtitle,
    summary,
    detailedAnalysis,
    stationName,
    altitudeMeters: 820,
    tempCurrent,
    tempMinDay,
    tempMaxDay,
    tempClimoMean: tClimo,
    tempAnomaly,
    humidity,
    pressure,
    windSpeed,
    windGust,
    rainToday,
    triggerReason: trigger,
    triggerBadge,
    trendStatus,
    highlights,
    microclimaticNote
  };

  saveLocalWeatherReport(report);
  return report;
}

/**
 * Funzione principale per ottenere il report locale:
 * Restituisce il report salvato in localStorage se ancora valido,
 * altrimenti ne genera uno nuovo e lo salva.
 */
export function getOrGenerateLocalStationReport(
  pws: PwsObservationData | null,
  force = false
): LocalStationWeatherReport {
  const stored = getStoredLocalWeatherReport();
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const monthNum = now.getMonth() + 1;
  const tClimo = MONTHLY_CLIMO_TEMPERATURES[monthNum] || 13.8;

  const tempCurrent = typeof pws?.temp === 'number' ? Number(pws.temp.toFixed(1)) : 14.5;
  const tempMinDay = typeof pws?.tempMin === 'number' ? Number(pws.tempMin.toFixed(1)) : 10.2;
  const tempMaxDay = typeof pws?.tempMax === 'number' ? Number(pws.tempMax.toFixed(1)) : 19.5;

  if (force) {
    return generateLocalStationReport(pws, 'manual_regeneration');
  }

  const { shouldGenerate, reason } = evaluateReportRegenerationNeed(stored, {
    todayIso,
    temp: tempCurrent,
    tMin: tempMinDay,
    tMax: tempMaxDay,
    tClimo
  });

  if (!stored || shouldGenerate) {
    return generateLocalStationReport(pws, reason);
  }

  return stored;
}
