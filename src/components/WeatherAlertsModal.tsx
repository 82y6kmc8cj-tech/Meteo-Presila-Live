import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import {
  Bell,
  BellRing,
  CloudLightning,
  CloudRain,
  Flame,
  Snowflake,
  ShieldAlert,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  Sliders,
  Smartphone,
  Trash2,
  Send,
  Radio,
  Clock,
  Calendar,
  ExternalLink,
  Wifi,
  SendHorizontal,
  Sun,
  Moon,
  FileText
} from 'lucide-react';
import { WeatherAlert, WeatherAlertType, NotificationSettings } from '../types';
import {
  ProtezioneCivileAlertData,
  fetchProtezioneCivileAlerts,
  triggerDpcSystemNotification,
  createSyntheticDpcAlert,
  resetDpcNotificationState
} from '../services/protezioneCivileAlertsService';
import { openProtezioneCivilePdf } from './ProtezioneCivilePdfModal';
import {
  getNotificationSettings,
  saveNotificationSettings,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  getNotificationHistory,
  clearNotificationHistory,
  NotificationLogItem,
  playAlertChime,
  getAlertEmoji,
  subscribeToWebPushNotifications,
  unsubscribeFromWebPushNotifications,
  checkPushSubscriptionStatus,
  sendServerTestPush
} from '../services/notificationService';
import { triggerTestWeatherAlert, PRESET_WEATHER_ALERTS } from '../services/weatherAlertService';

interface WeatherAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeAlerts?: WeatherAlert[];
  onNavigateTab?: (tab: string) => void;
}

export const WeatherAlertsModal: React.FC<WeatherAlertsModalProps> = ({
  isOpen,
  onClose,
  activeAlerts = [],
  onNavigateTab
}) => {
  const { isDarkMode, themeMode, setThemeMode, solarTimes } = useTheme();
  const [settings, setSettings] = useState<NotificationSettings>(getNotificationSettings());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [history, setHistory] = useState<NotificationLogItem[]>([]);
  const [testingType, setTestingType] = useState<WeatherAlertType | null>(null);
  const [isSendingServerPush, setIsSendingServerPush] = useState<boolean>(false);
  const [pushStatus, setPushStatus] = useState<{
    isSubscribed: boolean;
    hasServiceWorker: boolean;
    serverSubscribersCount: number;
    isScheduledReady: boolean;
  }>({ isSubscribed: false, hasServiceWorker: false, serverSubscribersCount: 0, isScheduledReady: false });
  const [testSuccessMessage, setTestSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'test' | 'active' | 'settings' | 'history'>('test');
  const [dpcAlert, setDpcAlert] = useState<ProtezioneCivileAlertData | null>(null);

  // Calcolo unificato e reattivo di TUTTE le allerte meteo in corso (Protezione Civile + PWS terra)
  const hasActiveDpc = Boolean(dpcAlert && dpcAlert.level && dpcAlert.level !== 'VERDE');
  const dpcAlreadyInList = activeAlerts.some(a => a.id.startsWith('dpc-') || a.stationId === 'CALABRIA_DPC');

  const allEffectiveActiveAlerts: WeatherAlert[] = [...activeAlerts];
  if (hasActiveDpc && !dpcAlreadyInList && dpcAlert) {
    allEffectiveActiveAlerts.unshift({
      id: `dpc-${dpcAlert.bulletinNumber}-${dpcAlert.level}`,
      type: 'MALTEMPO',
      severity: dpcAlert.level === 'ROSSO' ? 'ESTREMA' : dpcAlert.level === 'ARANCIONE' ? 'ELEVATA' : 'MODERATA',
      title: `Allerta ${dpcAlert.level} Protezione Civile Calabria`,
      description: `${dpcAlert.riskType} · ${dpcAlert.validity}. Sotto-zone: Cala 1 (Presila) e Cala 2 (Sila).`,
      details: `${dpcAlert.riskType} con validità ${dpcAlert.validity}. Bollettino n. ${dpcAlert.bulletinNumber} del ${dpcAlert.documentDateFormatted}.`,
      recommendation: 'Attenersi alle norme di autoprotezione della Protezione Civile Regionale e consultare il bollettino ufficiale in PDF.',
      metricTrigger: `Cala 1: ${dpcAlert.targetZones?.cala1?.todayLevel || dpcAlert.level} • Cala 2: ${dpcAlert.targetZones?.cala2?.todayLevel || dpcAlert.level}`,
      timestamp: dpcAlert.documentDateFormatted || 'In corso',
      source: 'Protezione Civile Calabria (Cala 1 & Cala 2)',
      active: true
    });
  }

  const totalActiveAlertsCount = allEffectiveActiveAlerts.length;

  useEffect(() => {
    if (isOpen) {
      setSettings(getNotificationSettings());
      setPermission(getBrowserNotificationPermission());
      setHistory(getNotificationHistory());
      fetchProtezioneCivileAlerts().then(setDpcAlert).catch(() => {});
      checkPushSubscriptionStatus().then((status) => {
        setPushStatus(status);
        // Se i permessi sono concessi ma manca la sottoscrizione push, registriamola subito
        if (getBrowserNotificationPermission() === 'granted' && !status.isSubscribed) {
          subscribeToWebPushNotifications().then(() => {
            checkPushSubscriptionStatus().then(setPushStatus);
          });
        }
      });
    }
  }, [isOpen]);

  const handleTriggerDpcTest = (level: 'GIALLO' | 'ARANCIONE' | 'ROSSO') => {
    const alert = createSyntheticDpcAlert(level);
    triggerDpcSystemNotification(alert);
    setHistory(getNotificationHistory());
    setTestSuccessMessage(`Inviata simulazione allerta Protezione Civile ${level} (#${alert.colorHex}) con suono e notifica!`);
    setTimeout(() => setTestSuccessMessage(null), 4500);
  };

  const handleResetDpcStorage = () => {
    resetDpcNotificationState();
    setTestSuccessMessage('Stato notifiche Protezione Civile in localStorage resettato!');
    setTimeout(() => setTestSuccessMessage(null), 4000);
  };

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      const pushOk = await subscribeToWebPushNotifications();
      const updatedStatus = await checkPushSubscriptionStatus();
      setPushStatus(updatedStatus);
      setTestSuccessMessage(pushOk
        ? 'Notifiche e Web Push Server attivate con successo! Riceverai le previsioni per domani alle 20:00 anche ad app chiusa.'
        : 'Permesso notifiche accordato dal browser!');
      setTimeout(() => setTestSuccessMessage(null), 5000);
    }
  };

  const handleUpdateSetting = async <K extends keyof NotificationSettings>(key: K, value: NotificationSettings[K]) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    saveNotificationSettings(updated);

    if (key === 'eveningBulletinEnabled' || key === 'enabled') {
      if (value) {
        if (permission === 'granted') {
          await subscribeToWebPushNotifications();
          const s = await checkPushSubscriptionStatus();
          setPushStatus(s);
        }
      } else if (!updated.eveningBulletinEnabled && !updated.enabled) {
        await unsubscribeFromWebPushNotifications();
        const s = await checkPushSubscriptionStatus();
        setPushStatus(s);
      }
    }
  };

  const handleTriggerTest = async (type: WeatherAlertType) => {
    setTestingType(type);
    try {
      const dispatched = await triggerTestWeatherAlert(type);
      setHistory(getNotificationHistory());
      const emoji = getAlertEmoji(type);
      if (type === 'BOLLETTINO_SERALE') {
        setTestSuccessMessage(`${emoji} Notifica in-app "Meteo Presila: Previsioni per Domani" inviata con successo! Clicca la notifica per aprire il Bollettino.`);
      } else if (type === 'PLUVIOMETRO_CELICO') {
        setTestSuccessMessage(`💧 Notifica pluviometro Celico (820 m, ≥ 0.1 mm) inviata con successo!`);
      } else if (type === 'PLUVIOMETRO_CASOLE') {
        setTestSuccessMessage(`💧 Notifica pluviometro Casole Bruzio (671 m, ≥ 0.1 mm) inviata con successo!`);
      } else if (type === 'PIOGGIA_CELICO') {
        setTestSuccessMessage(`🌦️ Notifica possibilità pioggia Celico (820 m) inviata con successo!`);
      } else if (type === 'PIOGGIA_CASOLE') {
        setTestSuccessMessage(`🌦️ Notifica possibilità pioggia Casole Bruzio (671 m) inviata con successo!`);
      } else if (type === 'PLUVIOMETRO' || type === 'PLUVIOMETRO_01MM') {
        setTestSuccessMessage(`${emoji} Notifica pluviometro (≥ 0.1 mm) per Celico & Casole Bruzio inviata con successo!`);
      } else {
        setTestSuccessMessage(`${emoji} Notifica per "${PRESET_WEATHER_ALERTS[type]?.title || type}" inviata con successo!`);
      }
      setTimeout(() => setTestSuccessMessage(null), 5000);
    } catch (err) {
      console.error('Errore invio notifica test:', err);
    } finally {
      setTestingType(null);
    }
  };

  const handleTriggerServerPushTest = async () => {
    setIsSendingServerPush(true);
    try {
      // Assicura prima la sottoscrizione
      if (permission === 'granted' && !pushStatus.isSubscribed) {
        await subscribeToWebPushNotifications();
      }

      const result = await sendServerTestPush();
      const updatedStatus = await checkPushSubscriptionStatus();
      setPushStatus(updatedStatus);

      if (result.success) {
        setTestSuccessMessage(`🚀 Notifica push inviata dal server a ${result.sent} dispositivo/i! Arriverà nella tendina di sistema del tuo telefono/PC anche se chiudi l'app.`);
      } else {
        setTestSuccessMessage(`Avviso: ${result.message || 'Nessun dispositivo registrato al momento'}`);
      }
      setTimeout(() => setTestSuccessMessage(null), 6000);
    } catch (err: any) {
      setTestSuccessMessage(`Errore invio test push server: ${err?.message || err}`);
    } finally {
      setIsSendingServerPush(false);
    }
  };

  const handleClearHistory = () => {
    clearNotificationHistory();
    setHistory([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        id="weather-alerts-modal-content"
        className="w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-neutral-800 bg-neutral-950/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-neutral-100 flex items-center gap-2">
                <span>Notifiche Push & Allerte Meteo</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                  Live Presila
                </span>
              </h3>
              <p className="text-xs text-neutral-400">
                Avvisi in tempo reale per maltempo, temporali, forte caldo o gelate a Casole Bruzio (671m)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Browser Permission Banner & Web Push Status */}
        <div className="px-5 sm:px-6 py-3 border-b border-neutral-800/80 bg-neutral-950/40 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0">
                {permission === 'granted' ? (
                  <span className="flex h-3 w-3 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                ) : permission === 'denied' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                ) : (
                  <Bell className="w-4 h-4 text-amber-400" />
                )}
              </div>
              <div className="space-y-0.5">
                <div>
                  <span className="font-semibold text-neutral-200">
                    Stato Notifiche Sistema:{' '}
                  </span>
                  {permission === 'granted' ? (
                    <span className="text-emerald-400 font-bold">
                      Abilitate & Pronte (Web Push / PWA)
                    </span>
                  ) : permission === 'denied' ? (
                    <span className="text-rose-400 font-bold">
                      Bloccate nel browser (sblocca da impostazioni sito)
                    </span>
                  ) : permission === 'unsupported' ? (
                    <span className="text-neutral-400">
                      Notifiche in-app attive (Installa come PWA per push nativo)
                    </span>
                  ) : (
                    <span className="text-amber-400 font-bold">
                      In attesa di autorizzazione
                    </span>
                  )}
                </div>

                {permission === 'granted' && (
                  <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                    <Wifi className="w-3 h-3 text-cyan-400" />
                    <span>Push ad App Chiusa:</span>
                    {pushStatus.isSubscribed ? (
                      <span className="text-emerald-300 font-semibold flex items-center gap-1">
                        Sottoscritto (Server VAPID Attivo • Dispositivi registrati: {pushStatus.serverSubscribersCount})
                      </span>
                    ) : (
                      <span className="text-amber-300">
                        In fase di sincronizzazione con il server...
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {permission !== 'granted' && permission !== 'unsupported' && (
                <button
                  onClick={handleRequestPermission}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold transition-all shadow-sm cursor-pointer shrink-0"
                >
                  Abilita Notifiche Browser
                </button>
              )}
              {permission === 'granted' && !pushStatus.isSubscribed && (
                <button
                  onClick={async () => {
                    await subscribeToWebPushNotifications();
                    const s = await checkPushSubscriptionStatus();
                    setPushStatus(s);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer shrink-0"
                >
                  Sincronizza Push Server
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Feedback Message */}
        {testSuccessMessage && (
          <div className="mx-5 sm:mx-6 mt-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in duration-200">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {testSuccessMessage}
            </span>
            <button
              onClick={() => setTestSuccessMessage(null)}
              className="text-neutral-400 hover:text-neutral-200 text-xs"
            >
              Chiudi
            </button>
          </div>
        )}

        {/* Navigation Tabs inside modal - Barra Fissa e Immobile */}
        <div className="shrink-0 sticky top-0 z-30 px-3 sm:px-6 py-2.5 border-b border-neutral-800 bg-neutral-900/95 backdrop-blur-md shadow-md">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            <button
              onClick={() => setActiveTab('test')}
              className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                activeTab === 'test'
                  ? 'bg-neutral-800 text-amber-400 border-amber-500/50 shadow-md shadow-amber-500/10'
                  : 'text-neutral-400 hover:text-neutral-200 border-transparent hover:bg-neutral-800/60'
              }`}
            >
              <Send className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Test Notifiche</span>
            </button>

            <button
              onClick={() => setActiveTab('active')}
              className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                activeTab === 'active'
                  ? 'bg-neutral-800 text-neutral-100 border-neutral-700 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200 border-transparent hover:bg-neutral-800/60'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">Allerte in Corso ({totalActiveAlertsCount})</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                activeTab === 'settings'
                  ? 'bg-neutral-800 text-neutral-100 border-neutral-700 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200 border-transparent hover:bg-neutral-800/60'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">Soglie & Categorie</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                activeTab === 'history'
                  ? 'bg-neutral-800 text-neutral-100 border-neutral-700 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200 border-transparent hover:bg-neutral-800/60'
              }`}
            >
              <Info className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">Storico ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Body with generous top breathing room */}
        <div className="p-5 sm:p-7 pt-6 sm:pt-8 overflow-y-auto space-y-6 flex-1 text-xs">
          
          {/* TAB 1: TEST NOTIFICHE PUSH */}
          {activeTab === 'test' && (
            <div className="space-y-6">
              {/* Box Simulatore Notifiche Push ben distanziato ed evidenziato */}
              <div className="p-5 rounded-2xl bg-neutral-950/80 border border-neutral-800/90 text-neutral-300 space-y-2 shadow-lg mt-1">
                <h4 className="text-sm sm:text-base font-bold text-neutral-100 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                  <span>Simulatore Notifiche Push in Tempo Reale</span>
                </h4>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Fai clic su un pulsante di test per provare l&apos;invio della notifica Push con audio-chime meteorologico, banner di sistema e logging per ciascuna delle 4 condizioni critiche previste:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 1. RISCHIO TEMPORALI */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-950/40 to-neutral-900 border border-purple-500/40 flex flex-col justify-between space-y-3 shadow-md">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                        <CloudLightning className="w-4 h-4 text-amber-400 animate-pulse" />
                        Rischio Temporali
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30 font-bold">
                        Estrema
                      </span>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100">
                      Temporali Convettivi & Grandine
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.TEMPORALE.shortDescription}
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-neutral-400 font-mono">
                      {PRESET_WEATHER_ALERTS.TEMPORALE.metricTrigger}
                    </div>
                  </div>
                  <button
                    onClick={() => handleTriggerTest('TEMPORALE')}
                    disabled={testingType === 'TEMPORALE'}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-purple-600/30"
                  >
                    <CloudLightning className="w-4 h-4" />
                    <span>Invia Notifica Test Temporale</span>
                  </button>
                </div>

                {/* 2. IMMINENTE MALTEMPO */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-950/40 to-neutral-900 border border-blue-500/40 flex flex-col justify-between space-y-3 shadow-md">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                        <CloudRain className="w-4 h-4 text-blue-400" />
                        Imminente Maltempo
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-500/30 font-bold">
                        Elevata
                      </span>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100">
                      Saccatura Atlantica & Scirocco
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.MALTEMPO.shortDescription}
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-neutral-400 font-mono">
                      {PRESET_WEATHER_ALERTS.MALTEMPO.metricTrigger}
                    </div>
                  </div>
                  <button
                    onClick={() => handleTriggerTest('MALTEMPO')}
                    disabled={testingType === 'MALTEMPO'}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-blue-600/30"
                  >
                    <CloudRain className="w-4 h-4" />
                    <span>Invia Notifica Test Maltempo</span>
                  </button>
                </div>

                {/* 3. FORTE CALDO */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-950/40 to-neutral-900 border border-rose-500/40 flex flex-col justify-between space-y-3 shadow-md">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-rose-400 animate-pulse" />
                        Forte Caldo
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/30 font-bold">
                        Ondata Calore
                      </span>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100">
                      Avvezione Subtropicale & Afa
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.CALDO.shortDescription}
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-neutral-400 font-mono">
                      {PRESET_WEATHER_ALERTS.CALDO.metricTrigger}
                    </div>
                  </div>
                  <button
                    onClick={() => handleTriggerTest('CALDO')}
                    disabled={testingType === 'CALDO'}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-rose-600/30"
                  >
                    <Flame className="w-4 h-4" />
                    <span>Invia Notifica Test Forte Caldo</span>
                  </button>
                </div>

                {/* 4. FORTE FREDDO & GELATE */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-neutral-900 border border-cyan-500/40 flex flex-col justify-between space-y-3 shadow-md">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Snowflake className="w-4 h-4 text-cyan-300" />
                        Forte Freddo
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-500/30 font-bold">
                        Rischio Gelo
                      </span>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100">
                      Colata Artica & Gelate Presilane
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.FREDDO.shortDescription}
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-neutral-400 font-mono">
                      {PRESET_WEATHER_ALERTS.FREDDO.metricTrigger}
                    </div>
                  </div>
                  <button
                    onClick={() => handleTriggerTest('FREDDO')}
                    disabled={testingType === 'FREDDO'}
                    className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-neutral-950 font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-cyan-600/30"
                  >
                    <Snowflake className="w-4 h-4" />
                    <span>Invia Notifica Test Forte Freddo</span>
                  </button>
                </div>

                {/* 5. ALLERTA PLUVIOMETRO (≥ 0.1 MM) CELICO & CASOLE */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-neutral-900 border border-cyan-500/40 flex flex-col justify-between space-y-3 shadow-md md:col-span-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <CloudRain className="w-4 h-4 text-cyan-400" />
                        Scatto Pluviometro (≥ 0.1 mm)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-500/30 font-bold">
                        Soglia Minima Immediata (0.1 mm)
                      </span>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100">
                      Rilevamento Precipitazione al Suolo · Celico (820 m) &amp; Casole Bruzio (671 m)
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.PLUVIOMETRO.shortDescription} Notifica push immediata con audio-chime al primo scatto (0.1 mm) del basculante.
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-cyan-300 font-mono">
                      {PRESET_WEATHER_ALERTS.PLUVIOMETRO.metricTrigger}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={() => handleTriggerTest('PLUVIOMETRO_CELICO')}
                      disabled={testingType === 'PLUVIOMETRO_CELICO'}
                      className="w-full py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-neutral-950 font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-cyan-600/30 text-xs"
                    >
                      <CloudRain className="w-4 h-4" />
                      <span>Notifica Celico (820 m)</span>
                    </button>
                    <button
                      onClick={() => handleTriggerTest('PLUVIOMETRO_CASOLE')}
                      disabled={testingType === 'PLUVIOMETRO_CASOLE'}
                      className="w-full py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-neutral-950 font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-cyan-600/30 text-xs"
                    >
                      <CloudRain className="w-4 h-4" />
                      <span>Notifica Casole (671 m)</span>
                    </button>
                  </div>
                </div>


                {/* 6. BOLLETTINO PREVISIONALE SERALE (ORE 20:00) */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-neutral-900 border border-indigo-500/40 flex flex-col justify-between space-y-4 shadow-md md:col-span-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-400" />
                        Canale Programmato: Bollettino Serale
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/30 font-bold">
                          Ore 20:00 Ogni Sera
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                          Anche ad App Chiusa
                        </span>
                      </div>
                    </div>
                    <h5 className="font-bold text-sm text-neutral-100 flex items-center gap-2">
                      <span>Meteo Presila: Previsioni per Domani</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 font-mono">
                        Celico &amp; Casole Bruzio
                      </span>
                    </h5>
                    <p className="text-neutral-300 text-xs">
                      {PRESET_WEATHER_ALERTS.BOLLETTINO_SERALE.shortDescription} Include le temperature min/max previste e le condizioni meteorologiche attese per la giornata di domani. Al click reindirizza direttamente al modulo <strong>Previsioni &amp; Bollettino Presila</strong>.
                    </p>
                    <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 text-[11px] text-neutral-400 font-mono">
                      {PRESET_WEATHER_ALERTS.BOLLETTINO_SERALE.metricTrigger}
                    </div>

                    <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/40 text-[11px] text-indigo-200 flex items-center gap-2">
                      <Wifi className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span>
                        <strong>Ricezione ad App Chiusa:</strong> Lo scheduler sul server elabora il bollettino alle ore 20:00 e lo inoltra ai telefoni/PC iscritti tramite Web Push. Puoi testare la ricezione ad app chiusa con il pulsante dedicato sottostante.
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => handleTriggerTest('BOLLETTINO_SERALE')}
                      disabled={testingType === 'BOLLETTINO_SERALE'}
                      className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 border border-neutral-700 text-xs"
                    >
                      <Clock className="w-4 h-4 text-indigo-400" />
                      <span>Test Notifica In-App</span>
                    </button>

                    <button
                      onClick={handleTriggerServerPushTest}
                      disabled={isSendingServerPush}
                      className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-indigo-600/30 text-xs"
                    >
                      <SendHorizontal className="w-4 h-4 text-white" />
                      <span>{isSendingServerPush ? 'Invio Push in corso...' : 'Invia Push Server (Test App Chiusa)'}</span>
                    </button>
                  </div>
                </div>

                {/* 7. ALLERTE UFFICIALI PROTEZIONE CIVILE CALABRIA */}
                <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-700 space-y-3 shadow-md md:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-400" />
                      Allerte Ufficiali Protezione Civile Calabria (Cala 1 &amp; Cala 2)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
                      Zonizzazione Presila
                    </span>
                  </div>
                  <p className="text-neutral-300 text-xs">
                    Simula la ricezione di un avviso di criticità regionale per le sotto-zone <strong>Cala 1 (Bacino Crati/Presila)</strong> e <strong>Cala 2 (Sila - Celico &amp; Casole Bruzio)</strong>. La deduplicazione locale in <code>localStorage</code> impedisce notifiche ripetute ad ogni apertura dell&apos;app se il livello non varia.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                    <button
                      onClick={() => handleTriggerDpcTest('GIALLO')}
                      className="py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 text-neutral-950 transition-all cursor-pointer shadow-sm active:scale-95"
                      style={{ backgroundColor: '#EAB308' }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Test Giallo (#EAB308)</span>
                    </button>
                    <button
                      onClick={() => handleTriggerDpcTest('ARANCIONE')}
                      className="py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 text-white transition-all cursor-pointer shadow-sm active:scale-95"
                      style={{ backgroundColor: '#F97316' }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Test Arancione (#F97316)</span>
                    </button>
                    <button
                      onClick={() => handleTriggerDpcTest('ROSSO')}
                      className="py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 text-white transition-all cursor-pointer shadow-sm active:scale-95"
                      style={{ backgroundColor: '#EF4444' }}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Test Rosso (#EF4444)</span>
                    </button>
                    <button
                      onClick={handleResetDpcStorage}
                      className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Reset localStorage</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 2: ALLERTE IN CORSO (LIVE DETECTION) */}
          {activeTab === 'active' && (
            <div className="space-y-4">
              {/* SCHEDA UFFICIALE PROTEZIONE CIVILE CALABRIA */}
              {dpcAlert && (
                <div
                  className="p-4 sm:p-5 rounded-2xl border-2 transition-all shadow-md space-y-3"
                  style={{
                    backgroundColor: dpcAlert.level === 'GIALLO' ? '#EAB308' : dpcAlert.level === 'ARANCIONE' ? '#F97316' : dpcAlert.level === 'ROSSO' ? '#EF4444' : '#10B981',
                    color: dpcAlert.level === 'GIALLO' ? '#0f172a' : '#ffffff',
                    borderColor: dpcAlert.level === 'GIALLO' ? '#d97706' : dpcAlert.level === 'ARANCIONE' ? '#c2410c' : dpcAlert.level === 'ROSSO' ? '#b91c1c' : '#059669'
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 shrink-0" />
                      <span className="font-extrabold uppercase tracking-wider text-xs">
                        Bollettino Ufficiale Protezione Civile Calabria
                      </span>
                    </div>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider border shadow-xs"
                      style={{
                        backgroundColor: dpcAlert.level === 'GIALLO' ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.25)',
                        borderColor: dpcAlert.level === 'GIALLO' ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.35)',
                        color: dpcAlert.level === 'GIALLO' ? '#0f172a' : '#ffffff'
                      }}
                    >
                      ALLERTA {dpcAlert.level}
                    </span>
                  </div>

                  <div>
                    <h5 className="font-black text-base sm:text-lg leading-snug">
                      {dpcAlert.riskType}
                    </h5>
                    <p className="text-xs font-medium opacity-90 mt-0.5">
                      <strong>Validità:</strong> {dpcAlert.validity}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                    <div className="p-2.5 rounded-xl bg-black/15">
                      <div className="font-bold">Cala 1 (Bacino Crati / Presila):</div>
                      <div className="text-[11px] opacity-90 mt-0.5">
                        Oggi: <strong>{dpcAlert.targetZones.cala1.todayLevel}</strong> · Domani: <strong>{dpcAlert.targetZones.cala1.tomorrowLevel}</strong>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/15">
                      <div className="font-bold">Cala 2 (Sila - Celico &amp; Casole):</div>
                      <div className="text-[11px] opacity-90 mt-0.5">
                        Oggi: <strong>{dpcAlert.targetZones.cala2.todayLevel}</strong> · Domani: <strong>{dpcAlert.targetZones.cala2.tomorrowLevel}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] opacity-80">
                      {dpcAlert.bulletinNumber} · {dpcAlert.documentDateFormatted}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProtezioneCivilePdf(dpcAlert.pdfUrl || '/api/protezione-civile/bollettino-pdf')}
                        title="Consulta il riepilogo in-app del Bollettino Protezione Civile"
                        className="px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-transform active:scale-95"
                        style={{
                          backgroundColor: dpcAlert.level === 'GIALLO' ? '#0f172a' : '#ffffff',
                          color: dpcAlert.level === 'GIALLO' ? '#ffffff' : '#0f172a'
                        }}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Leggi In-App</span>
                      </button>
                      <a
                        href={dpcAlert.pdfUrl || '/api/protezione-civile/bollettino-pdf'}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Scarica / Apri file PDF Ufficiale"
                        className="px-2.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 shadow-md cursor-pointer transition-transform active:scale-95 border border-black/10 dark:border-white/20"
                        style={{
                          backgroundColor: dpcAlert.level === 'GIALLO' ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)',
                          color: dpcAlert.level === 'GIALLO' ? '#0f172a' : '#ffffff'
                        }}
                      >
                        <span>PDF</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
              {totalActiveAlertsCount > 0 ? (
                <div className="space-y-3">
                  <div className="text-xs text-neutral-400">
                    Rilevate <strong>{totalActiveAlertsCount} allert{totalActiveAlertsCount === 1 ? 'a meteo attiva' : 'e meteo attive'}</strong> in corso tra Protezione Civile Regionale e sensori di terra:
                  </div>

                  {allEffectiveActiveAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">
                            {alert.type === 'TEMPORALE'
                              ? '⚡'
                              : alert.type === 'MALTEMPO'
                              ? '🌧️'
                              : alert.type === 'CALDO'
                              ? '🔥'
                              : alert.type === 'FREDDO'
                              ? '❄️'
                              : '💧'}
                          </span>
                          <h5 className="font-bold text-sm text-neutral-100">
                            {alert.title}
                          </h5>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold">
                          {alert.timeFormatted || alert.timestamp}
                        </span>
                      </div>
                      <p className="text-neutral-300 text-xs">{alert.details || alert.description}</p>
                      {alert.recommendation && (
                        <div className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-[11px] text-amber-300 font-medium">
                          Raccomandazione: {alert.recommendation}
                        </div>
                      )}
                      <div className="text-[10px] text-neutral-500 flex items-center justify-between">
                        <span>Trigger: {alert.metricTrigger || (alert.metrics ? alert.metrics.map(m => `${m.label}: ${m.value}`).join(' · ') : 'Rilevamento Sensori')}</span>
                        <span>Fonte: {alert.source || alert.stationName || 'Stazioni Presila'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-neutral-950/60 border border-neutral-800 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-neutral-100">
                      Nessuna Allerta Critica Attiva
                    </h5>
                    <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
                      I parametri delle stazioni meteorologiche di Celico e Casole Bruzio e il bollettino regionale di Protezione Civile rientrano nei livelli di normalità (Verde).
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('test')}
                    className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                  >
                    Simula Allerta con i Test Push
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONFIGURAZIONE SOGLIE E CATEGORIE */}
          {activeTab === 'settings' && (
            <div className="space-y-5">
              {/* Gestione Tema Interfaccia & Ciclo Solare Presila */}
              <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
                      {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    </span>
                    <div>
                      <h5 className="font-bold text-sm text-neutral-100 flex items-center gap-2">
                        <span>Tema Interfaccia (Giorno / Notte)</span>
                        <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold uppercase tracking-wider">
                          {themeMode === 'auto' ? 'Automatico Solare' : themeMode === 'light' ? 'Chiaro Forzato' : 'Scuro Forzato'}
                        </span>
                      </h5>
                      <p className="text-[11px] text-neutral-400">
                        Casole Bruzio / Celico (39.30°N, 16.35°E · 750m s.l.m.)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Dati Astronomici Locali */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-neutral-900/70 border border-neutral-800 text-[11px]">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Alba Astronomica:</span>
                    <span className="font-bold text-amber-400 font-mono text-xs">☀️ {solarTimes.sunriseFormatted}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Tramonto Astronomico:</span>
                    <span className="font-bold text-indigo-400 font-mono text-xs">🌙 {solarTimes.sunsetFormatted}</span>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-neutral-400 block text-[10px]">Fase Attuale:</span>
                    <span className="font-bold text-emerald-400 text-xs">
                      {solarTimes.isDaytime ? '☀️ Ore Diurne' : '🌙 Ore Notturne'}
                    </span>
                  </div>
                </div>

                {/* Selettore Modalità a 3 vie */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-900 border border-neutral-800 text-xs">
                  <button
                    onClick={() => setThemeMode('auto')}
                    className={`py-2 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      themeMode === 'auto'
                        ? 'bg-amber-500 text-neutral-950 shadow-sm'
                        : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                    }`}
                    title="Passaggio automatico: Chiaro dall'Alba al Tramonto, Scuro dal Tramonto all'Alba"
                  >
                    <span>⏳ Auto Solare</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('light')}
                    className={`py-2 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      themeMode === 'light'
                        ? 'bg-amber-500 text-neutral-950 shadow-sm'
                        : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                    }`}
                    title="Forza Tema Giorno (sfondo bianco/chiaro #FFFFFF/#F5F7FA, testi scuri ad alto contrasto)"
                  >
                    <span>☀️ Giorno</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('dark')}
                    className={`py-2 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      themeMode === 'dark'
                        ? 'bg-amber-500 text-neutral-950 shadow-sm'
                        : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                    }`}
                    title="Forza Tema Notte (sfondo nero/antracite scuro #0F172A/#000000, testi chiari)"
                  >
                    <span>🌙 Notte</span>
                  </button>
                </div>
              </div>

              {/* Canali Notifiche: Due Interruttori Distinti */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Canali di Notifica Principali
                  </h5>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 font-mono">
                    2 Canali Separati
                  </span>
                </div>

                {/* 1. Allerte Meteo Live (Pioggia, Gelo, Vento) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  settings.enabled
                    ? 'bg-neutral-950/80 border-amber-500/40 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 opacity-75'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded-lg bg-amber-500/20 text-amber-400">
                          <Radio className="w-4 h-4" />
                        </span>
                        <h5 className="font-bold text-sm text-neutral-100 flex items-center gap-2">
                          <span>Allerte Meteo Live (Pioggia, Gelo, Vento)</span>
                          {settings.enabled ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold uppercase">
                              Attivo
                            </span>
                          ) : (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-bold uppercase">
                              Disattivato
                            </span>
                          )}
                        </h5>
                      </div>
                      <p className="text-neutral-400 text-xs pl-6">
                        Monitoraggio continuo delle stazioni meteo di Celico, Casole Bruzio e del radar. Invia notifiche istantanee su rovesci di pioggia, scatto pluviometro (≥0.1 mm), temporali, raffiche di burrasca e rischio gelate.
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={settings.enabled}
                        onChange={(e) => handleUpdateSetting('enabled', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>
                </div>

                {/* 2. Bollettino Previsionale Serale (Ore 20:00) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  settings.eveningBulletinEnabled
                    ? 'bg-neutral-950/80 border-indigo-500/40 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 opacity-75'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded-lg bg-indigo-500/20 text-indigo-400">
                          <Clock className="w-4 h-4" />
                        </span>
                        <h5 className="font-bold text-sm text-neutral-100 flex items-center gap-2">
                          <span>Bollettino Previsionale Serale (Ore 20:00)</span>
                          {settings.eveningBulletinEnabled ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold uppercase">
                              Attivo
                            </span>
                          ) : (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-bold uppercase">
                              Disattivato
                            </span>
                          )}
                        </h5>
                      </div>
                      <p className="text-neutral-400 text-xs pl-6">
                        Notifica programmata giornaliera inviata ogni sera alle 20:00 con la sintesi delle temperature min/max e delle condizioni previste per domani a Celico e Casole. Il tocco apre direttamente il modulo <em>Previsioni &amp; Bollettino Presila</em>. Grazie al protocollo Web Push Server, la ricezione è garantita anche a browser o app chiusa.
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={settings.eveningBulletinEnabled ?? true}
                        onChange={(e) => handleUpdateSetting('eveningBulletinEnabled', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Sound chime toggle */}
              <div className="p-4 rounded-2xl bg-neutral-950/60 border border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-cyan-400">
                    {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-neutral-500" />}
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-neutral-100">Suono Chime Acustico Meteo</h5>
                    <p className="text-neutral-400 text-xs">
                      Riproduce un segnale sonoro sintetico ad ogni notifica di allerta
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => playAlertChime('MALTEMPO')}
                    className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] font-medium cursor-pointer"
                  >
                    Ascolta Chime
                  </button>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.soundEnabled}
                      onChange={(e) => handleUpdateSetting('soundEnabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>
              </div>

              {/* Category Toggles & Thresholds */}
              <div className="space-y-3">
                <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Categorie Allerte & Parametri di Soglia
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* Caldo */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5 text-xs">
                        <Flame className="w-4 h-4 text-rose-400" />
                        Allerta Forte Caldo
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.alertCaldo}
                        onChange={(e) => handleUpdateSetting('alertCaldo', e.target.checked)}
                        className="rounded bg-neutral-800 text-rose-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-neutral-400 text-[11px] mb-1">
                        <span>Soglia Temperatura:</span>
                        <span className="font-bold text-neutral-200">{settings.heatThreshold.toFixed(1)} °C</span>
                      </div>
                      <input
                        type="range"
                        min="28"
                        max="40"
                        step="0.5"
                        value={settings.heatThreshold}
                        onChange={(e) => handleUpdateSetting('heatThreshold', parseFloat(e.target.value))}
                        className="w-full accent-rose-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Freddo */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5 text-xs">
                        <Snowflake className="w-4 h-4 text-cyan-400" />
                        Allerta Forte Freddo
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.alertFreddo}
                        onChange={(e) => handleUpdateSetting('alertFreddo', e.target.checked)}
                        className="rounded bg-neutral-800 text-cyan-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-neutral-400 text-[11px] mb-1">
                        <span>Soglia Rischio Gelo:</span>
                        <span className="font-bold text-neutral-200">{settings.coldThreshold.toFixed(1)} °C</span>
                      </div>
                      <input
                        type="range"
                        min="-5"
                        max="8"
                        step="0.5"
                        value={settings.coldThreshold}
                        onChange={(e) => handleUpdateSetting('coldThreshold', parseFloat(e.target.value))}
                        className="w-full accent-cyan-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Temporale */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5 text-xs">
                        <CloudLightning className="w-4 h-4 text-amber-400" />
                        Rischio Temporale & Grandine
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.alertTemporale}
                        onChange={(e) => handleUpdateSetting('alertTemporale', e.target.checked)}
                        className="rounded bg-neutral-800 text-amber-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-neutral-400 text-[11px] mb-1">
                        <span>Rain Rate Nubifragio:</span>
                        <span className="font-bold text-neutral-200">{settings.rainRateThreshold.toFixed(1)} mm/h</span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="25"
                        step="1"
                        value={settings.rainRateThreshold}
                        onChange={(e) => handleUpdateSetting('rainRateThreshold', parseFloat(e.target.value))}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Maltempo */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5 text-xs">
                        <CloudRain className="w-4 h-4 text-blue-400" />
                        Imminente Maltempo & Burrasca
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.alertMaltempo}
                        onChange={(e) => handleUpdateSetting('alertMaltempo', e.target.checked)}
                        className="rounded bg-neutral-800 text-blue-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-neutral-400 text-[11px] mb-1">
                        <span>Soglia Raffiche di Vento:</span>
                        <span className="font-bold text-neutral-200">{settings.windThreshold.toFixed(0)} km/h</span>
                      </div>
                      <input
                        type="range"
                        min="30"
                        max="80"
                        step="5"
                        value={settings.windThreshold}
                        onChange={(e) => handleUpdateSetting('windThreshold', parseFloat(e.target.value))}
                        className="w-full accent-blue-500 cursor-pointer"
                      />
                    </div>
                  </div>


                  {/* Allerta Immediata Pluviometro 0.1mm */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-cyan-500/30 space-y-3 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded bg-cyan-500/20 text-cyan-400">
                          <CloudRain className="w-4 h-4" />
                        </span>
                        <div>
                          <span className="font-bold text-neutral-200 text-xs block">
                            Allerta Immediata Pluviometro (Soglia 0.1 mm)
                          </span>
                          <span className="text-[11px] text-neutral-400 block">
                            Invia notifica immediata appena il pluviometro di Celico o Casole Bruzio registra anche solo 0.1 mm di pioggia.
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.alertPluviometro01mm ?? true}
                        onChange={(e) => handleUpdateSetting('alertPluviometro01mm', e.target.checked)}
                        className="rounded bg-neutral-800 text-cyan-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Allerta Minaccia Temporale Radar & Satellite */}
                  <div className="p-4 rounded-xl bg-neutral-950/60 border border-purple-500/30 space-y-3 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded bg-purple-500/20 text-purple-400">
                          <CloudLightning className="w-4 h-4" />
                        </span>
                        <div>
                          <span className="font-bold text-neutral-200 text-xs block">
                            Minaccia Temporale da Radar e Satellite
                          </span>
                          <span className="text-[11px] text-neutral-400 block">
                            Invia notifica tempestiva quando radar (riflettività dBZ) o satellite (convezione CAPE) segnalano celle temporalesche in transito verso Celico e Casole.
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.alertRadarTemporali ?? true}
                        onChange={(e) => handleUpdateSetting('alertRadarTemporali', e.target.checked)}
                        className="rounded bg-neutral-800 text-purple-500 focus:ring-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Zonizzazione Ufficiale Protezione Civile Calabria */}
                  <div className="p-4 rounded-xl bg-neutral-950/80 border border-amber-500/30 space-y-3 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                          <ShieldAlert className="w-4 h-4" />
                        </span>
                        <div>
                          <h6 className="font-bold text-neutral-100 text-xs">
                            Zonizzazione Ufficiale Protezione Civile Calabria (CFD)
                          </h6>
                          <p className="text-[11px] text-neutral-400">
                            Riferimento territoriale per i Comuni di Casole Bruzio (Casali del Manco) e Celico
                          </p>
                        </div>
                      </div>
                      <a
                        href="/api/protezione-civile/bollettino-pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Scarica / Apri file PDF Ufficiale"
                        className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ultimo PDF</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
                        <div className="font-bold text-amber-300">Sotto-zona Cala 1:</div>
                        <div className="text-neutral-300 mt-0.5">
                          Alto Tirreno e Bacino del Fiume Crati (fondovalle, versanti occidentali e sbocco verso Cosenza).
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
                        <div className="font-bold text-amber-300">Sotto-zona Cala 2:</div>
                        <div className="text-neutral-300 mt-0.5">
                          Sila e Presila Greca/Cosentina (altopiano e dorsali montane di Celico 820m e Casole Bruzio 671m).
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                      <span className="px-2 py-0.5 rounded font-black text-emerald-950 bg-emerald-400">
                        VERDE: Nessuna allerta
                      </span>
                      <span className="px-2 py-0.5 rounded font-black text-neutral-950 bg-[#EAB308]">
                        GIALLO (#EAB308): Ordinaria
                      </span>
                      <span className="px-2 py-0.5 rounded font-black text-white bg-[#F97316]">
                        ARANCIONE (#F97316): Moderata
                      </span>
                      <span className="px-2 py-0.5 rounded font-black text-white bg-[#EF4444]">
                        ROSSO (#EF4444): Elevata
                      </span>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          )}

          {/* TAB 4: STORICO NOTIFICHE */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-neutral-400 text-xs">
                  Ultime <strong>{history.length}</strong> notifiche inviate o simulate:
                </span>
                {history.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-xs cursor-pointer font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Svuota storico</span>
                  </button>
                )}
              </div>

              {history.length > 0 ? (
                <div className="space-y-2">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-neutral-950/60 border border-neutral-800 flex items-start justify-between gap-3 hover:border-neutral-700 transition-colors"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-base mt-0.5">
                          {getAlertEmoji(item.type)}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-neutral-200 text-xs">
                              {item.title}
                            </span>
                            {item.isTest && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400 font-mono">
                                Test
                              </span>
                            )}
                            {item.type === 'BOLLETTINO_SERALE' && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                                Serale 20:00
                              </span>
                            )}
                          </div>
                          <p className="text-neutral-400 text-[11px] mt-0.5 whitespace-pre-line">
                            {item.body}
                          </p>
                          {item.type === 'BOLLETTINO_SERALE' && onNavigateTab && (
                            <button
                              onClick={() => {
                                onNavigateTab('bulletin');
                                window.location.hash = '#tab=bulletin&section=bollettino-domani';
                                onClose();
                              }}
                              className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[10px] font-semibold transition-colors cursor-pointer border border-indigo-500/30"
                            >
                              <span>Apri Previsioni &amp; Bollettino Presila</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-neutral-500 font-mono shrink-0">
                        {item.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-neutral-950/40 border border-neutral-800/80 text-center text-neutral-500">
                  Nessuna notifica nello storico locale.
                </div>
              )}
            </div>
          )}

          {/* Guida iPhone 17 & Android per Notifiche Push in background */}
          <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800/80 text-neutral-400 space-y-2">
            <h5 className="font-bold text-xs text-neutral-200 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-amber-400" />
              <span>Notifiche Push su iPhone 17 (iOS 16.4+) e Android</span>
            </h5>
            <p className="text-[11px] leading-relaxed">
              Su <strong>iPhone 17</strong>, per ricevere le notifiche Push anche ad app chiusa: apri l&apos;app in Safari, tocca il tasto Condividi (icona quadrata con freccia verso l&apos;alto), seleziona <strong>&quot;Aggiungi alla schermata Home&quot;</strong> e apri l&apos;app installata. Alla prima apertura, tocca <strong>&quot;Abilita Notifiche Browser&quot;</strong> per consentire a iOS di recapitare gli avvisi meteorologici sul blocco schermo.
            </p>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-neutral-800 bg-neutral-950/60 flex items-center justify-between">
          <div className="text-[11px] text-neutral-500 hidden sm:block">
            Meteo Casole Bruzio • Sistema Notifiche Web Push v2.0
          </div>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold transition-colors cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
