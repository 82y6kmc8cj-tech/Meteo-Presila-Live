/**
 * SERVIZIO CARICAMENTO DINAMICO DELLE MAPPE PER IL QUADRO SINOTTICO
 * 
 * Implementa la logica di caricamento di tutte le mappe del Quadro Sinottico
 * con inserimento dinamico del parametro `?timestamp=` seguito dall'ora di sistema corrente
 * ad ogni URL delle immagini per forzare il refresh dai server e invalidare la cache HTTP.
 */

import { ActiveMapMode, SynopticDomain } from '../../types/synopticEngine';

/**
 * Genera l'URL completo per una mappa sinottica con il parametro cache-buster ?timestamp=
 * formattato con l'ora di sistema corrente (timestamp in millisecondi o ISO).
 * 
 * @param variable Modalità o variabile sinottica (es. combo_z500_t850, combo_slp_precip, combo_slp_wind850, combo_z500_wind300)
 * @param domain Dominio geografico (mediterranean, atlantic, europe, italy_calabria)
 * @param timeframeOffset Offset temporale rispetto a T0 (-72, -48, -24, 0, 24, 48, 72, 120)
 * @param systemTimestamp Ora di sistema corrente (default: Date.now())
 */
export function getSynopticMapImageUrl(
  variable: ActiveMapMode = 'combo_z500_t850',
  domain: SynopticDomain = 'calabria',
  timeframeOffset: number = 0,
  systemTimestamp: number | string = Date.now()
): string {
  const currentSystemTime = systemTimestamp || Date.now();
  const base = '/api/synoptic/map-image';
  const searchParams = new URLSearchParams();

  searchParams.set('variable', String(variable));
  searchParams.set('domain', String(domain));
  searchParams.set('timeframe', String(timeframeOffset));
  // Inserimento del parametro ?timestamp= con l'ora di sistema corrente per forzare il refresh dai server
  searchParams.set('timestamp', String(currentSystemTime));

  return `${base}?${searchParams.toString()}`;
}

/**
 * Precarica un'immagine di mappa sinottica forzando il download aggiornato dai server.
 */
export function preloadSynopticMapImage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      return resolve(url);
    }
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = (err) => {
      console.warn(`Avviso caricamento mappa sinottica da server (${url}):`, err);
      // Risolviamo comunque per non bloccare il rendering del canvas vettoriale
      resolve(url);
    };
    img.src = url;
  });
}
