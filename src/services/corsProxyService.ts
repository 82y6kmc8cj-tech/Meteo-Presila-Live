/**
 * SERVIZIO PROXY CORS PUBBLICO CON FALLBACK AUTOMATICO
 * Permette il download affidabile dello storico mensile e della telemetria 24h
 * da LineaMeteo e da servizi esterni anche in distribuzioni statiche (Netlify, GitHub Pages, Vercel).
 */

const CORS_PROXIES = [
  // 1. AllOrigins RAW (restituisce il corpo grezzo con header CORS standard)
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  // 2. CorsProxy.io
  (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  // 3. CodeTabs
  (url: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
  // 4. ThingProxy
  (url: string) => `https://thingproxy.freeboard.io/fetch/${url}`
];

/**
 * Esegue una richiesta GET con timeout ed estrazione del testo,
 * provando prima la chiamata diretta e poi la cascata di proxy CORS pubblici.
 */
export async function fetchTextWithCorsFallback(
  targetUrl: string,
  timeoutMs: number = 6500
): Promise<string> {
  // A. Tentativo diretto (funziona in locale, su proxy server-side o se il server target abilita CORS)
  try {
    const controller = new AbortController();
    const tId = setTimeout(() => controller.abort(), Math.min(timeoutMs, 3000));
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
  } catch {
    // Richiesta diretta fallita (blocco CORS previsto su Netlify/static hosting)
  }

  // B. Tentativo AllOrigins JSON proxy (.contents) specifico per aggirare blocchi Cloudflare
  try {
    const controller = new AbortController();
    const tId = setTimeout(() => controller.abort(), timeoutMs);
    const allOriginsJsonUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}&_t=${Date.now()}`;
    const aoRes = await fetch(allOriginsJsonUrl, { signal: controller.signal });
    clearTimeout(tId);

    if (aoRes.ok) {
      const json = await aoRes.json();
      if (json?.contents && typeof json.contents === 'string' && json.contents.trim().length > 0 && !isProxyErrorResponse(json.contents)) {
        return json.contents;
      }
    }
  } catch {
    // Continua con gli altri proxy
  }

  // C. Cascata dei proxy CORS pubblici
  for (const proxyBuilder of CORS_PROXIES) {
    try {
      const proxyUrl = proxyBuilder(targetUrl);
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
        const text = await res.text();
        if (text && text.trim().length > 0 && !isProxyErrorResponse(text)) {
          return text;
        }
      }
    } catch {
      // Prova il prossimo proxy
    }
  }

  throw new Error(`Tutti i tentativi CORS falliti per ${targetUrl}`);
}

function isProxyErrorResponse(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('error code:') ||
    lower.includes('a valid api key is required') ||
    lower.includes('cors proxy error') ||
    lower.includes('403 forbidden') && lower.includes('cloudflare')
  );
}
