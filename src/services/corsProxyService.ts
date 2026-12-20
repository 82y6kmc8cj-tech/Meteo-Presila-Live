/**
 * SERVIZIO PROXY CORS PUBBLICO CON FALLBACK AUTOMATICO
 * Permette il download affidabile dello storico mensile e della telemetria 24h
 * da LineaMeteo e da servizi esterni anche in distribuzioni statiche (Netlify, GitHub Pages, Vercel).
 */

export interface CorsProxyDefinition {
  name: string;
  buildUrl: (url: string) => string;
  isJsonWrapper?: boolean;
}

export const CORS_PROXIES: CorsProxyDefinition[] = [
  {
    name: 'AllOrigins Raw',
    buildUrl: (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`
  },
  {
    name: 'CodeTabs',
    buildUrl: (url: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`
  },
  {
    name: 'CorsProxy.io',
    buildUrl: (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`
  },
  {
    name: 'ThingProxy',
    buildUrl: (url: string) => `https://thingproxy.freeboard.io/fetch/${url}`
  },
  {
    name: 'AllOrigins JSON',
    buildUrl: (url: string) => `https://api.allorigins.win/get?url=${encodeURIComponent(url)}&_t=${Date.now()}`,
    isJsonWrapper: true
  }
];

/**
 * Esegue una richiesta GET con timeout ed estrazione del testo,
 * provando prima la chiamata diretta e poi la cascata di proxy CORS pubblici
 * con log chiaro per ciascun fallback.
 */
export async function fetchTextWithCorsFallback(
  targetUrl: string,
  timeoutMs: number = 6500
): Promise<string> {
  // A. Tentativo diretto (funziona in locale o se il server target abilita Access-Control-Allow-Origin: *)
  try {
    const controller = new AbortController();
    const tId = setTimeout(() => controller.abort(), Math.min(timeoutMs, 2500));
    const directRes = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'Accept': 'text/html,text/plain,application/json,*/*'
      }
    });
    clearTimeout(tId);

    if (directRes.ok) {
      const text = await directRes.text();
      if (text && text.trim().length > 0 && !isProxyErrorResponse(text)) {
        return text;
      }
    }
  } catch (err: any) {
    // Normale su distribuzioni statiche (es. Netlify) a causa di restrizioni browser Same-Origin
    console.warn(`[CORS Proxy Fallback] Chiamata diretta a ${targetUrl} bloccata da CORS o timeout (${err?.message || err}). Avvio cascata proxy...`);
  }

  // B. Cascata dei proxy CORS pubblici con logging dettagliato
  for (const proxy of CORS_PROXIES) {
    try {
      const proxyUrl = proxy.buildUrl(targetUrl);
      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(proxyUrl, {
        signal: controller.signal,
        headers: {
          'Accept': 'text/html,text/plain,application/json,*/*'
        }
      });
      clearTimeout(tId);

      if (res.ok) {
        if (proxy.isJsonWrapper) {
          const json = await res.json();
          if (json?.contents && typeof json.contents === 'string' && json.contents.trim().length > 0 && !isProxyErrorResponse(json.contents)) {
            return json.contents;
          }
          throw new Error('Contenuto json.contents vuoto o non valido');
        } else {
          const text = await res.text();
          if (text && text.trim().length > 0 && !isProxyErrorResponse(text)) {
            return text;
          }
          throw new Error('Risposta proxy vuota o pagina di errore proxy');
        }
      } else {
        throw new Error(`HTTP status ${res.status} ${res.statusText}`);
      }
    } catch (err: any) {
      console.warn(`[CORS Proxy Fallback] Proxy "${proxy.name}" ha fallito per ${targetUrl}:`, err?.message || err);
    }
  }

  throw new Error(`Tutti i tentativi CORS pubblici sono falliti per l'URL: ${targetUrl}`);
}

export function isProxyErrorResponse(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('error code:') ||
    lower.includes('a valid api key is required') ||
    lower.includes('cors proxy error') ||
    lower.includes('keyless_legacy_url') ||
    (lower.includes('403 forbidden') && lower.includes('cloudflare')) ||
    lower.includes('500 internal server error') ||
    lower.includes('502 bad gateway') ||
    lower.includes('521 web server is down') ||
    lower.includes('522 connection timed out') ||
    lower.includes('oops... request timeout')
  );
}
