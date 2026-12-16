/**
 * System Clock & Timezone Management for Central Meteorological Data Hub
 * Timezone: Europe/Rome (UTC+1 / UTC+2 DST)
 * 
 * Regola fondamentale:
 * Utilizza sempre data e ora reale corrente nel fuso Europe/Rome.
 * Non utilizzare mai la data dell'ultimo caricamento della pagina o dell'ultimo report.
 */

export interface FreshnessInfo {
  level: 'fresh' | 'delayed' | 'stale' | 'offline';
  badgeColor: string; // Tailwind class
  statusText: string;
  diffMinutes: number;
  formattedDelay: string;
}

/**
 * Restituisce la data e ora corrente nel fuso orario Europe/Rome
 */
export function getRomeCurrentDate(): Date {
  // Ottiene la data/ora corrente
  return new Date();
}

/**
 * Formatta un timestamp o Date nel fuso Europe/Rome in formato standard italiano:
 * "GG/MM/AAAA HH:MM" oppure "GG/MM/AAAA HH:MM:SS"
 */
export function formatRomeDateTime(
  dateOrTimestamp: Date | number | string | null | undefined,
  includeSeconds: boolean = false
): string {
  if (!dateOrTimestamp) return 'N/D';
  const date = typeof dateOrTimestamp === 'object' ? dateOrTimestamp : new Date(dateOrTimestamp);
  if (isNaN(date.getTime())) return 'N/D';

  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'Europe/Rome',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  };

  if (includeSeconds) {
    options.second = '2-digit';
  }

  return new Intl.DateTimeFormat('it-IT', options).format(date);
}

/**
 * Formatta la sola data nel formato standard ISO YYYY-MM-DD (Europe/Rome)
 */
export function formatRomeDateISO(dateOrTimestamp: Date | number | string = new Date()): string {
  const date = typeof dateOrTimestamp === 'object' ? dateOrTimestamp : new Date(dateOrTimestamp);
  if (isNaN(date.getTime())) return '';

  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
}

/**
 * Formatta la sola ora nel formato HH:MM (Europe/Rome)
 */
export function formatRomeTime(dateOrTimestamp: Date | number | string = new Date()): string {
  const date = typeof dateOrTimestamp === 'object' ? dateOrTimestamp : new Date(dateOrTimestamp);
  if (isNaN(date.getTime())) return '00:00';

  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

/**
 * Calcola la freschezza di un dato rispetto all'orario corrente reale.
 * Regola:
 * 🟢 LIVE — aggiornato X minuti fa (< 15 min)
 * 🟡 RITARDO — aggiornato X minuti fa (15-60 min)
 * 🔴 STAZIONE NON AGGIORNATA — ultimo dato X ore fa (> 60 min)
 */
export function calculateDataFreshness(
  dataTimestampMs: number | string | null | undefined,
  currentTimestampMs: number = Date.now()
): FreshnessInfo {
  if (!dataTimestampMs) {
    return {
      level: 'offline',
      badgeColor: 'bg-red-500/20 text-red-400 border-red-500/40',
      statusText: '🔴 DATO NON DISPONIBILE',
      diffMinutes: Infinity,
      formattedDelay: 'Nessun dato'
    };
  }

  const ts = typeof dataTimestampMs === 'string' ? new Date(dataTimestampMs).getTime() : dataTimestampMs;
  if (isNaN(ts) || ts <= 0) {
    return {
      level: 'offline',
      badgeColor: 'bg-red-500/20 text-red-400 border-red-500/40',
      statusText: '🔴 TIMESTAMP NON VALIDO',
      diffMinutes: Infinity,
      formattedDelay: 'Invalido'
    };
  }

  const diffMs = currentTimestampMs - ts;
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));
  const diffHours = Math.floor(diffMinutes / 60);

  let formattedDelay: string;
  if (diffMinutes < 1) {
    formattedDelay = 'meno di 1 minuto fa';
  } else if (diffMinutes < 60) {
    formattedDelay = `${diffMinutes} minuti fa`;
  } else if (diffHours < 24) {
    const remMin = diffMinutes % 60;
    formattedDelay = `${diffHours}h ${remMin}m fa`;
  } else {
    const days = Math.floor(diffHours / 24);
    formattedDelay = `${days} giorni fa`;
  }

  if (diffMinutes < 15) {
    return {
      level: 'fresh',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
      statusText: `🟢 LIVE — aggiornato ${formattedDelay}`,
      diffMinutes,
      formattedDelay
    };
  } else if (diffMinutes <= 60) {
    return {
      level: 'delayed',
      badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
      statusText: `🟡 RITARDO — aggiornato ${formattedDelay}`,
      diffMinutes,
      formattedDelay
    };
  } else {
    const timeFormatted = formatRomeTime(ts);
    return {
      level: 'stale',
      badgeColor: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
      statusText: `🔴 STAZIONE NON AGGIORNATA — ultimo dato ricevuto alle ${timeFormatted} (${formattedDelay})`,
      diffMinutes,
      formattedDelay
    };
  }
}
