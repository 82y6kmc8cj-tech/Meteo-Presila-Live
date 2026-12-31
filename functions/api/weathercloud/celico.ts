/**
 * Cloudflare Pages Function: /api/weathercloud/celico
 * Proxy server-side per la stazione Weathercloud di Celico (ID: 2984012423).
 * Elimina i blocchi CORS sul sito statico Cloudflare Pages senza proxy pubblici.
 */

const WEATHERCLOUD_CELICO_ID = '2984012423';
const WEATHERCLOUD_CELICO_URL = `https://app.weathercloud.net/d${WEATHERCLOUD_CELICO_ID}`;
const CACHE_TTL_MS = 15_000;

let cachedPayload: { data: Record<string, unknown>; time: number } | null = null;

const COMPASS_SECTORS: Array<{ compass: string; name: string }> = [
  { compass: 'N', name: 'Tramontana' },
  { compass: 'NNE', name: 'Tramontana-Grecale' },
  { compass: 'NE', name: 'Grecale' },
  { compass: 'ENE', name: 'Grecale-Levante' },
  { compass: 'E', name: 'Levante' },
  { compass: 'ESE', name: 'Levante-Scirocco' },
  { compass: 'SE', name: 'Scirocco' },
  { compass: 'SSE', name: 'Scirocco-Ostro' },
  { compass: 'S', name: 'Ostro' },
  { compass: 'SSW', name: 'Ostro-Libeccio' },
  { compass: 'SW', name: 'Libeccio' },
  { compass: 'WSW', name: 'Libeccio-Ponente' },
  { compass: 'W', name: 'Ponente' },
  { compass: 'WNW', name: 'Ponente-Maestrale' },
  { compass: 'NW', name: 'Maestrale' },
  { compass: 'NNW', name: 'Maestrale-Tramontana' }
];

function getWindDirectionInfo(deg: number): { compass: string; name: string } {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_SECTORS[idx];
}

function extractCookies(headers: Headers): string {
  const anyHeaders = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof anyHeaders.getSetCookie === 'function') {
    const list = anyHeaders.getSetCookie();
    if (Array.isArray(list) && list.length > 0) {
      return list.map((c) => c.split(';')[0]).join('; ');
    }
  }
  const raw = headers.get('set-cookie') || '';
  return raw
    .split(/,(?=\s*[^;=,\s]+=)/)
    .map((c) => c.split(';')[0].trim())
    .filter(Boolean)
    .join('; ');
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS'
    }
  });
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

export async function onRequestGet(context: { request: Request }): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const force = reqUrl.searchParams.get('force') === 'true';
  const now = Date.now();

  if (!force && cachedPayload && now - cachedPayload.time < CACHE_TTL_MS) {
    return jsonResponse({ ...cachedPayload.data, cached: true }, 200);
  }

  try {
    const pageRes = await fetch(WEATHERCLOUD_CELICO_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      signal: AbortSignal.timeout(4500)
    });

    if (!pageRes.ok) {
      throw new Error(`Weathercloud page HTTP ${pageRes.status}`);
    }

    const cookie = extractCookies(pageRes.headers);
    const html = await pageRes.text();
    const tokenMatch = html.match(/WEATHERCLOUD_CSRF_TOKEN["']?\s*:\s*["']([^"']+)["']/);
    const csrf = tokenMatch ? tokenMatch[1] : '';

    if (!csrf) {
      throw new Error('CSRF token Weathercloud non trovato');
    }

    const statsUrl = `https://app.weathercloud.net/device/stats?code=${WEATHERCLOUD_CELICO_ID}&WEATHERCLOUD_CSRF_TOKEN=${encodeURIComponent(csrf)}`;
    const statsRes = await fetch(statsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Referer': WEATHERCLOUD_CELICO_URL,
        'X-Requested-With': 'XMLHttpRequest',
        'Cookie': cookie
      },
      signal: AbortSignal.timeout(4500)
    });

    if (!statsRes.ok) {
      throw new Error(`Weathercloud stats HTTP ${statsRes.status}`);
    }

    const data = (await statsRes.json()) as Record<string, any>;
    const temp = typeof data.temp_current?.[1] === 'number' ? data.temp_current[1] : null;
    if (temp === null) {
      throw new Error('Temperatura corrente Weathercloud non disponibile');
    }

    const humidity = typeof data.hum_current?.[1] === 'number' ? data.hum_current[1] : 70;
    const pressure = typeof data.bar_current?.[1] === 'number' ? data.bar_current[1] : 1013.0;

    // Weathercloud restituisce il vento in m/s -> conversione in km/h (* 3.6)
    const wspdMs = typeof data.wspd_current?.[1] === 'number' ? data.wspd_current[1] : 0;
    const wspdhiMs = typeof data.wspdhi_current?.[1] === 'number' ? data.wspdhi_current[1] : wspdMs;
    const wspdhiDayMaxMs = typeof data.wspdhi_day_max?.[1] === 'number' ? data.wspdhi_day_max[1] : wspdhiMs;
    const windSpeedKmh = Math.round(wspdMs * 3.6 * 10) / 10;
    const windGustKmh = Math.round(wspdhiMs * 3.6 * 10) / 10;
    const windGustMaxTodayKmh = Math.max(windGustKmh, Math.round(wspdhiDayMaxMs * 3.6 * 10) / 10);
    const winddir = typeof data.wdir_current?.[1] === 'number' ? data.wdir_current[1] : 270;

    const rainTotal = typeof data.rain_day_total?.[1] === 'number' ? data.rain_day_total[1] : (data.rain_current?.[1] || 0);
    const rainRate = typeof data.rainrate_current?.[1] === 'number' ? data.rainrate_current[1] : 0;

    const tempMaxToday = typeof data.temp_day_max?.[1] === 'number' ? data.temp_day_max[1] : temp;
    const tempMinToday = typeof data.temp_day_min?.[1] === 'number' ? data.temp_day_min[1] : temp;
    const humMax = typeof data.hum_day_max?.[1] === 'number' ? data.hum_day_max[1] : undefined;
    const humMin = typeof data.hum_day_min?.[1] === 'number' ? data.hum_day_min[1] : undefined;

    // Punto di rugiada (Magnus)
    const a = 17.27;
    const b = 237.7;
    const alpha = (a * temp) / (b + temp) + Math.log(Math.max(1, humidity) / 100);
    const dewpt = Math.round(((b * alpha) / (a - alpha)) * 10) / 10;

    // Wind chill
    let windChill = temp;
    if (temp <= 10 && windSpeedKmh > 4.8) {
      windChill =
        Math.round(
          (13.12 +
            0.6215 * temp -
            11.37 * Math.pow(windSpeedKmh, 0.16) +
            0.3965 * temp * Math.pow(windSpeedKmh, 0.16)) *
            10
        ) / 10;
    }

    const windInfo = getWindDirectionInfo(winddir);
    const lastUpdateMs = typeof data.last_update === 'number' ? data.last_update * 1000 : now;
    const lastUpdateDate = new Date(lastUpdateMs);
    const obsTimeLocal = lastUpdateDate.toLocaleTimeString('it-IT', {
      timeZone: 'Europe/Rome',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    const formatted = {
      stationId: 'ICELIC2',
      stationID: 'ICELIC2',
      obsTimeUtc: lastUpdateDate.toISOString(),
      obsTimeLocal,
      epoch: Math.floor(lastUpdateMs / 1000),
      neighborhood: 'Celico (820m s.l.m.)',
      elevationMeters: 820,
      lat: 39.311197,
      lon: 16.340556,
      temp,
      tempMinToday,
      tempMaxToday,
      heatIndex: temp,
      dewpt,
      windChill,
      humidity,
      humidityMinToday: humMin,
      humidityMaxToday: humMax,
      pressure,
      windSpeed: windSpeedKmh,
      windGust: windGustKmh,
      windGustMaxToday: windGustMaxTodayKmh,
      winddir,
      windDirectionCompass: windInfo.compass,
      windDirectionName: windInfo.name,
      precipRate: rainRate,
      precipTotal: rainTotal,
      precipTotalToday: rainTotal,
      precipRateMaxToday: rainRate,
      isOnline: true,
      cached: false,
      source: 'Weathercloud (ID: 2984012423)',
      isWeathercloudFallback: true,
      weathercloudStationId: WEATHERCLOUD_CELICO_ID,
      weathercloudUrl: WEATHERCLOUD_CELICO_URL,
      syncSource: 'Weathercloud'
    };

    cachedPayload = { data: formatted, time: now };
    return jsonResponse(formatted, 200);
  } catch (err: any) {
    return jsonResponse(
      { error: 'Weathercloud Celico non raggiungibile', message: err?.message || String(err) },
      502
    );
  }
}
