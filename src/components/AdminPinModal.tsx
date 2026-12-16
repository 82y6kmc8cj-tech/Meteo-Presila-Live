import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  Lock,
  Unlock,
  X,
  Delete,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { authenticateWithPin } from '../services/adminAuthService';

export interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onAuthenticated?: () => void;
  targetModuleName?: string;
  targetModule?: string;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onAuthenticated,
  targetModuleName,
  targetModule
}) => {
  const effectiveModuleName = targetModuleName || targetModule;
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setErrorMsg(null);
      setIsSuccess(false);
      setIsShaking(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen]);

  // Gestione tastiera fisica (numeri, Backspace, Enter, Esc)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Backspace') {
        setPin(prev => prev.slice(0, -1));
        setErrorMsg(null);
        return;
      }

      if (e.key === 'Enter') {
        if (pin.length >= 4) {
          handleVerify(pin);
        }
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        if (pin.length < 6) {
          const next = pin + e.key;
          setPin(next);
          setErrorMsg(null);
          if (next.length === 4) {
            handleVerify(next);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, pin]);

  if (!isOpen) return null;

  const handleDigitPress = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setErrorMsg(null);
    if (next.length === 4) {
      handleVerify(next);
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg(null);
  };

  const handleVerify = (code: string) => {
    const res = authenticateWithPin(code);
    if (res.success) {
      setIsSuccess(true);
      setErrorMsg(null);
      setTimeout(() => {
        if (onSuccess) onSuccess();
        if (onAuthenticated) onAuthenticated();
        onClose();
      }, 650);
    } else {
      setIsShaking(true);
      setErrorMsg(res.message);
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
      }, 600);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className={`w-full max-w-sm rounded-3xl bg-[#0b1120] border border-cyan-500/30 p-6 shadow-2xl relative transition-transform ${
          isShaking ? 'animate-shake ring-2 ring-rose-500' : ''
        }`}
      >
        {/* Pulsante chiusura */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
          title="Chiudi"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Icona e Intestazione */}
        <div className="text-center space-y-2 pt-2">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center border transition-all ${
              isSuccess
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 scale-110 shadow-lg shadow-emerald-500/20'
                : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
            }`}
          >
            {isSuccess ? (
              <Unlock className="w-7 h-7 animate-bounce text-emerald-400" />
            ) : (
              <Lock className="w-7 h-7" />
            )}
          </div>

          <h2 className="text-xl font-black text-white tracking-tight">
            Area Riservata
          </h2>

          <p className="text-xs text-neutral-400 max-w-[260px] mx-auto leading-relaxed">
            {effectiveModuleName ? (
              <span>
                Il modulo <strong className="text-neutral-200">{effectiveModuleName}</strong> è riservato. Inserisci il PIN di sicurezza per visualizzarlo.
              </span>
            ) : (
              <span>
                I moduli <strong className="text-neutral-200">Climatologia ERA5</strong> ed <strong className="text-neutral-200">Archivio Storico</strong> sono protetti da PIN.
              </span>
            )}
          </p>
        </div>

        {/* Indicatore visivo cifre PIN */}
        <div className="my-6">
          <div className="flex items-center justify-center gap-3.5">
            {[0, 1, 2, 3].map(idx => {
              const hasDigit = pin.length > idx;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-200 ${
                    isSuccess
                      ? 'bg-emerald-400 scale-110'
                      : hasDigit
                      ? 'bg-cyan-400 scale-125 shadow-md shadow-cyan-400/50'
                      : 'bg-neutral-800 border border-neutral-700'
                  }`}
                />
              );
            })}
          </div>

          {/* Feedback Messaggio Errore o Successo */}
          <div className="h-6 mt-3 text-center">
            {isSuccess && (
              <span className="text-xs text-emerald-400 font-bold flex items-center justify-center gap-1.5 animate-fade-in">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Accesso autorizzato!
              </span>
            )}
            {errorMsg && !isSuccess && (
              <span className="text-xs text-rose-400 font-semibold flex items-center justify-center gap-1.5 animate-fade-in">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {errorMsg}
              </span>
            )}
          </div>
        </div>

        {/* Tastierino Numerico Soft touch */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto select-none">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigitPress(num)}
              className="h-12 rounded-2xl bg-neutral-900/90 hover:bg-neutral-800 active:bg-cyan-600/30 border border-white/5 active:border-cyan-500/50 text-lg font-bold text-white flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95"
            >
              {num}
            </button>
          ))}

          {/* Cancella tutto */}
          <button
            type="button"
            onClick={handleClear}
            className="h-12 rounded-2xl bg-neutral-900/50 hover:bg-neutral-800 text-xs font-semibold text-neutral-400 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 border border-white/5"
            title="Azzera"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Cifra 0 */}
          <button
            type="button"
            onClick={() => handleDigitPress('0')}
            className="h-12 rounded-2xl bg-neutral-900/90 hover:bg-neutral-800 active:bg-cyan-600/30 border border-white/5 active:border-cyan-500/50 text-lg font-bold text-white flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95"
          >
            0
          </button>

          {/* Backspace */}
          <button
            type="button"
            onClick={handleBackspace}
            className="h-12 rounded-2xl bg-neutral-900/50 hover:bg-neutral-800 text-xs font-semibold text-neutral-400 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 border border-white/5"
            title="Cancella ultima cifra"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        {/* Input invisibile per accessibilità e cattura focus */}
        <input
          ref={inputRef}
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={e => {
            const val = e.target.value.replace(/[^0-9]/g, '');
            setPin(val);
            if (val.length === 4) handleVerify(val);
          }}
          className="opacity-0 absolute -z-10 pointer-events-none"
        />

        {/* Nota di supporto */}
        <p className="text-[10px] text-center text-neutral-500 mt-5">
          Accesso riservato all'amministratore del sistema meteorologico.
        </p>
      </div>
    </div>
  );
};
