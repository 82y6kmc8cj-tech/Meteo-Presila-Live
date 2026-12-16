import React, { useState, useEffect } from 'react';
import {
  MessageSquarePlus,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  MapPin,
  Sparkles,
  ShieldCheck,
  Clock
} from 'lucide-react';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type FeedbackCategory =
  | 'microclimate' // 1. Segnalazione Meteo / Microclima
  | 'feature'      // 2. Proponi una Funzionalità
  | 'bug';         // 3. Segnala un Problema Tecnico

export type FeedbackLocation =
  | 'Celico (820 m)'
  | 'Casole Bruzio (671 m)'
  | 'Altro / Comprensorio Presila';

const RATE_LIMIT_STORAGE_KEY = 'meteo_presila_feedback_last_sent';
const RATE_LIMIT_SECONDS = 180; // 3 minuti

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [category, setCategory] = useState<FeedbackCategory>('microclimate');
  const [location, setLocation] = useState<FeedbackLocation>('Celico (820 m)');
  const [message, setMessage] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  // Controllo antispam (1 invio ogni 3 minuti)
  useEffect(() => {
    if (!isOpen) return;

    const checkCooldown = () => {
      try {
        const lastSentStr = localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
        if (lastSentStr) {
          const lastSentTime = parseInt(lastSentStr, 10);
          const elapsedSec = Math.floor((Date.now() - lastSentTime) / 1000);
          if (elapsedSec < RATE_LIMIT_SECONDS) {
            setCooldownRemaining(RATE_LIMIT_SECONDS - elapsedSec);
            return;
          }
        }
      } catch {}
      setCooldownRemaining(0);
    };

    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Reset scroll al montaggio e apertura
  useEffect(() => {
    if (isOpen) {
      setSubmitted(false);
      setErrorMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 5) {
      setErrorMessage('Inserisci un messaggio dettagliato (almeno 5 caratteri).');
      return;
    }

    if (cooldownRemaining > 0) {
      setErrorMessage(`Per prevenire lo spam, attendi ancora ${cooldownRemaining} secondi prima di inviare un'altra segnalazione.`);
      return;
    }

    setSubmitting(true);
    try {
      const categoryLabels: Record<FeedbackCategory, string> = {
        microclimate: 'Meteo / Microclima',
        feature: 'Proposta Funzionalità',
        bug: 'Segnalazione Problema Tecnico'
      };
      const categoria = categoryLabels[category] || category;
      const localita = location;
      const messaggio = trimmedMsg;
      const contatto = contact.trim();
      const orario = new Date().toLocaleString('it-IT');

      const telegramPayload = {
        chat_id: '815007823',
        text: `📩 *NUOVA SEGNALAZIONE METEO PRESEILA*\n\n🏷️ *Categoria:* ${categoria}\n📍 *Località:* ${localita}\n💬 *Messaggio:* ${messaggio}\n👤 *Contatto:* ${contatto || 'Non fornito'}\n⏰ *Ora:* ${orario}`,
        parse_mode: 'Markdown'
      };

      const response = await fetch(
        'https://api.telegram.org/bot9033977064:AAHs2PN12zu11-X4eX0bTj1mIef6xPLI1VY/sendMessage',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(telegramPayload)
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Errore risposta Telegram API:', response.status, errorData);
        throw new Error(errorData.description || `Errore comunicazione Telegram (HTTP ${response.status})`);
      }

      // Archiviazione secondaria non-bloccante sul server locale
      try {
        fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category,
            location: localita,
            message: trimmedMsg,
            contact: contatto || undefined,
            clientTimestamp: new Date().toISOString()
          })
        }).catch(() => {});
      } catch {}

      // Memorizza timestamp invio per antispam (1 invio ogni 3 minuti)
      try {
        localStorage.setItem(RATE_LIMIT_STORAGE_KEY, Date.now().toString());
        setCooldownRemaining(RATE_LIMIT_SECONDS);
      } catch {}

      setSubmitted(true);
      setMessage('');
      setContact('');
    } catch (err: any) {
      console.error('Errore invio segnalazione a Telegram:', err);
      setErrorMessage(err.message || 'Si è verificato un errore di rete durante l\'invio a Telegram. Verifica la connessione e riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-[#0f172a] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Aiutaci a migliorare Meteo Presila
              </h2>
              <p className="text-[11px] text-slate-400">
                Crowdsourcing, suggerimenti e segnalazioni microclimatiche
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Chiudi finestra"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {submitted ? (
            <div className="py-8 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-950/40">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-lg font-bold text-white">Segnalazione Inviata!</h3>
                <p className="text-xs sm:text-sm text-emerald-300 font-medium leading-relaxed">
                  Grazie! La tua segnalazione è stata inviata con successo.
                </p>
                <p className="text-[11px] text-slate-400 pt-2">
                  La notifica è stata recapitata al canale Telegram ufficiale di Meteo Presila per l'analisi immediata.
                </p>
              </div>
              <div className="pt-4 flex justify-center">
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-cyan-900/30"
                >
                  Chiudi Finestra
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Categoria Segnalazione */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-200">
                  1. Categoria Segnalazione:
                </label>
                <div className="grid grid-cols-1 gap-2">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      category === 'microclimate'
                        ? 'bg-cyan-500/10 border-cyan-500/50 text-white shadow-sm'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="feedback-cat"
                      checked={category === 'microclimate'}
                      onChange={() => setCategory('microclimate')}
                      className="mt-0.5 text-cyan-500 focus:ring-cyan-500"
                    />
                    <div>
                      <span className="text-xs font-bold block text-cyan-300">
                        🌤️ Segnalazione Meteo / Microclima
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        Inversioni termiche, nebbia da irraggiamento, piogge/raffiche non rilevate o scarti termici.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      category === 'feature'
                        ? 'bg-purple-500/10 border-purple-500/50 text-white shadow-sm'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="feedback-cat"
                      checked={category === 'feature'}
                      onChange={() => setCategory('feature')}
                      className="mt-0.5 text-purple-500 focus:ring-purple-500"
                    />
                    <div>
                      <span className="text-xs font-bold block text-purple-300">
                        💡 Proponi una Funzionalità
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        Suggerimenti per nuovi grafici, indici sinottici o miglioramenti d'uso della PWA.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      category === 'bug'
                        ? 'bg-amber-500/10 border-amber-500/50 text-white shadow-sm'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="feedback-cat"
                      checked={category === 'bug'}
                      onChange={() => setCategory('bug')}
                      className="mt-0.5 text-amber-500 focus:ring-amber-500"
                    />
                    <div>
                      <span className="text-xs font-bold block text-amber-300">
                        ⚠️ Segnala un Problema Tecnico
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        Bug visivi, dati non aggiornati, problemi di caricamento o malfunzionamenti.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Località */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  <span>2. Località di Riferimento:</span>
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value as FeedbackLocation)}
                  className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 cursor-pointer"
                >
                  <option value="Celico (820 m)">Celico (820 m s.l.m.)</option>
                  <option value="Casole Bruzio (671 m)">Casole Bruzio (671 m s.l.m. / Casali del Manco)</option>
                  <option value="Altro / Comprensorio Presila">Altra località della Presila / Sila Occidentale</option>
                </select>
              </div>

              {/* Messaggio */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200">
                  3. Descrizione / Messaggio: <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Descrivi dettagliatamente l'osservazione o il suggerimento (es: 'Stamattina a Casole si è registrata nebbia fitta con minima più fredda rispetto a Celico...')"
                  rows={4}
                  required
                  className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 resize-y placeholder:text-slate-500 leading-relaxed font-sans"
                />
              </div>

              {/* Contatto Facoltativo */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  4. Email / Recapito <span className="text-slate-500 font-normal">(Facoltativo, per eventuali chiarimenti):</span>
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="tua-email@esempio.it o contatto Telegram"
                  className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 placeholder:text-slate-500"
                />
              </div>

              {/* Messaggio Errore o Cooldown */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {cooldownRemaining > 0 && (
                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-[11px] text-slate-400 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Antispam attivo: prossimo invio disponibile tra <strong>{cooldownRemaining}s</strong></span>
                </div>
              )}

              {/* Azioni */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={submitting || cooldownRemaining > 0 || message.trim().length < 5}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-cyan-900/30 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Invio in corso...' : 'Invia Segnalazione'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
