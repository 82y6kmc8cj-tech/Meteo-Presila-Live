/**
 * SERVIZIO DI PROTEZIONE PRIVACY & AUTENTICAZIONE TRAMITE PIN
 *
 * Gestisce l'accesso riservato ai moduli "Climatologia ERA5" ed "Archivio Storico LineaMeteo".
 * Lo stato di autenticazione è mantenuto in sessionStorage per sessione (viene automaticamente
 * revocato alla chiusura della scheda/PWA o al logout esplicito).
 */

const SESSION_KEY = 'meteo_presila_pin_session';
const CUSTOM_PIN_KEY = 'meteo_presila_custom_pin';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 ore di sessione massima

// PIN di sicurezza ammessi (predefiniti + eventuale PIN personalizzato)
const MASTER_PINS = ['1989', '2026', '1234'];

export interface AdminAuthSession {
  authenticated: boolean;
  timestamp: number;
}

/**
 * Verifica se l'utente è attualmente autenticato tramite PIN.
 */
export function getIsPinAuthenticated(): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return false;
  }

  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;

    const session: AdminAuthSession = JSON.parse(raw);
    const now = Date.now();

    // Verifica scadenza temporale della sessione
    if (session.authenticated && session.timestamp && (now - session.timestamp < SESSION_TTL_MS)) {
      return true;
    }

    // Se scaduta, rimuovi la sessione
    sessionStorage.removeItem(SESSION_KEY);
    return false;
  } catch {
    return false;
  }
}

/**
 * Autentica l'utente con il PIN fornito.
 */
export function authenticateWithPin(enteredPin: string): { success: boolean; message: string } {
  const cleanPin = (enteredPin || '').trim();

  // Verifica se corrisponde a uno dei master PIN
  let isValid = MASTER_PINS.includes(cleanPin);

  // Verifica eventuale PIN personalizzato salvato in localStorage
  if (!isValid && typeof window !== 'undefined' && window.localStorage) {
    const customPin = localStorage.getItem(CUSTOM_PIN_KEY);
    if (customPin && customPin.trim() === cleanPin) {
      isValid = true;
    }
  }

  if (isValid) {
    try {
      const session: AdminAuthSession = {
        authenticated: true,
        timestamp: Date.now()
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

      // Notifica tutti i componenti dell'avvenuta autenticazione
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('admin-auth-changed', { detail: { authenticated: true } }));
      }

      return { success: true, message: 'Autenticazione riuscita. Moduli riservati sbloccati.' };
    } catch {
      return { success: true, message: 'Autenticato per la sessione corrente.' };
    }
  }

  return { success: false, message: 'PIN di sicurezza non corretto. Riprova.' };
}

/**
 * Disconnette l'utente e revoca l'accesso ai moduli riservati.
 */
export function logoutAdminPin(): void {
  if (typeof window === 'undefined') return;

  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }

  // Notifica la revoca dell'autenticazione
  window.dispatchEvent(new CustomEvent('admin-auth-changed', { detail: { authenticated: false } }));
}

/**
 * Sottoscrizione alle variazioni di stato dell'autenticazione PIN.
 */
export function subscribeAdminAuth(callback: (isAuth: boolean) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handler = (e: any) => {
    callback(Boolean(e?.detail?.authenticated));
  };

  window.addEventListener('admin-auth-changed', handler);
  return () => {
    window.removeEventListener('admin-auth-changed', handler);
  };
}
