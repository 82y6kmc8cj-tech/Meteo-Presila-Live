import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { PwsObservationData, PwsHourlyPoint, StandardWeatherRecord, WeatherAlertItem, RealTimeRainNowcast, WeatherAlert, WeatherAlertType } from '../types';
import { CELICO_ID, CASOLE_ID, fetchPwsCurrentData, fetchPwsHourlyHistory, fetchWeathercloudCelicoData } from '../services/pwsService';
import { OpenMeteoSynopticLive, getStoredSynopticData, fetchOpenMeteoSynoptic } from '../services/synoptic/openMeteoSynopticService';
import { fetchRealTimeRainNowcast } from '../services/rainRadarService';
import { checkEveningBulletinSchedule, subscribeToWebPushNotifications, sendWeatherNotification } from '../services/notificationService';
import {
  ProtezioneCivileAlertData,
  fetchProtezioneCivileAlerts,
  checkAndNotifyDpcAlertChange
} from '../services/protezioneCivileAlertsService';
import { validateAndPurgeStaleForecastCache, getRomeDateISO } from '../services/forecastCacheManager';

interface DataHubSnapshot {
  liveCelico: StandardWeatherRecord | null;
  liveCasole: StandardWeatherRecord | null;
  rawPwsCelico: PwsObservationData | null;
  rawPwsCasole: PwsObservationData | null;
  hourlyCelico: PwsHourlyPoint[];
  hourlyCasole: PwsHourlyPoint[];
  synopticLive: OpenMeteoSynopticLive | null;
  rainRadar: RealTimeRainNowcast | null;
  alerts: WeatherAlertItem[];
  dpcAlert: ProtezioneCivileAlertData | null;
  lastUpdateTimestamp: number;
  lastGlobalSyncTimestamp: number;
  celicoProvisionalToday?: any;
  casoleProvisionalToday?: any;
  [key: string]: any;
}

interface DataHubContextType {
  snapshot: DataHubSnapshot;
  isSyncing: boolean;
  systemClock: string;
  systemTimeOnly: string;
  freshnessCelico: string;
  freshnessCasole: string;
  refreshNow: (force?: boolean) => Promise<void>;
  toggleWeathercloudTest: () => Promise<void>;
  dismissAlert: (id: string) => void;
}

const DataHubContext = createContext<DataHubContextType | undefined>(undefined);

function convertPwsToRecord(pws: PwsObservationData, quota: number): StandardWeatherRecord {
  return {
    id: pws.stationId,
    stationId: pws.stationId,
    stationName: pws.neighborhood || (pws.stationId === CELICO_ID ? 'Celico' : 'Casole Bruzio'),
    quota_slm: quota,
    temperatura: pws.temp,
    umidita: pws.humidity,
    pressione: pws.pressure,
    punto_rugiada: pws.dewpt,
    vento_velocita: pws.windSpeed,
    vento_raffica: pws.windGust,
    vento_direzione: pws.windDirectionCompass || 'W',
    windDirectionCompass: pws.windDirectionCompass || 'W',
    windDirectionName: pws.windDirectionName,
    windSpeed: pws.windSpeed,
    windGust: pws.windGust,
    precipitazione_giornaliera: pws.precipTotal,
    rateo_precipitazione: pws.precipRate,
    radiazione_solare: pws.solarRadiation,
    indice_uv: pws.uv,
    aggiornato_alle: pws.obsTimeLocal || new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    timestamp: pws.epoch ? pws.epoch * 1000 : Date.now(),
    fonte: pws.isWeathercloudFallback ? 'Weathercloud' : 'Wunderground / LineaMeteo',
    isWeathercloudFallback: pws.isWeathercloudFallback,
    weathercloudStationId: pws.weathercloudStationId,
    weathercloudUrl: pws.weathercloudUrl,
    syncSource: pws.syncSource
  };
}

export const DataHubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<DataHubSnapshot>({
    liveCelico: null,
    liveCasole: null,
    rawPwsCelico: null,
    rawPwsCasole: null,
    hourlyCelico: [],
    hourlyCasole: [],
    synopticLive: null,
    rainRadar: null,
    alerts: [],
    dpcAlert: null,
    lastUpdateTimestamp: Date.now(),
    lastGlobalSyncTimestamp: Date.now()
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const evaluateAlerts = useCallback((
    celico: PwsObservationData | null,
    casole: PwsObservationData | null,
    radar?: RealTimeRainNowcast | null,
    synoptic?: OpenMeteoSynopticLive | null
  ): WeatherAlertItem[] => {
    const list: WeatherAlertItem[] = [];
    const now = Date.now();
    const timeFormatted = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

    // 1. Allerta Pluviometro Celico (0.1 mm o tasso istantaneo attivo)
    const celicoAccum = Math.max(celico?.precipTotalToday ?? 0, celico?.precipTotal ?? 0);
    const celicoRate = celico?.precipRate ?? 0;
    if (celico && (celicoRate > 0 || celicoAccum >= 0.1)) {
      list.push({
        id: `pluvio-celico-${Math.floor(now / 300000)}`,
        type: 'PIOGGIA',
        severity: celicoRate > 15 ? 'high' : 'moderate',
        title: '💧 Allerta Pluviometro: Pioggia Rilevata a Celico (820 m)',
        description: `Accumulo registrato di ${celicoAccum.toFixed(1)} mm con intensità istantanea di ${celicoRate.toFixed(1)} mm/h.`,
        timestamp: now,
        timeFormatted,
        stationId: CELICO_ID,
        stationName: 'Celico (820 m)',
        metrics: [
          { label: 'Cumulato', value: `${celicoAccum.toFixed(1)} mm` },
          { label: 'Rateo', value: `${celicoRate.toFixed(1)} mm/h` }
        ],
        active: true
      });
    }

    // 2. Allerta Pluviometro Casole Bruzio (0.1 mm o tasso istantaneo attivo)
    const casoleAccum = Math.max(casole?.precipTotalToday ?? 0, casole?.precipTotal ?? 0);
    const casoleRate = casole?.precipRate ?? 0;
    if (casole && (casoleRate > 0 || casoleAccum >= 0.1)) {
      list.push({
        id: `pluvio-casole-${Math.floor(now / 300000)}`,
        type: 'PIOGGIA',
        severity: casoleRate > 15 ? 'high' : 'moderate',
        title: '💧 Allerta Pluviometro: Pioggia Rilevata a Casole Bruzio (671 m)',
        description: `Accumulo registrato di ${casoleAccum.toFixed(1)} mm con intensità di ${casoleRate.toFixed(1)} mm/h.`,
        timestamp: now,
        timeFormatted,
        stationId: CASOLE_ID,
        stationName: 'Casole Bruzio (671 m)',
        metrics: [
          { label: 'Cumulato', value: `${casoleAccum.toFixed(1)} mm` },
          { label: 'Rateo', value: `${casoleRate.toFixed(1)} mm/h` }
        ],
        active: true
      });
    }

    // 4. Allerte Termiche (Gelo / Basse Temperature)
    if (celico && celico.temp <= 2.0) {
      list.push({
        id: `frost-celico-${Math.floor(now / 300000)}`,
        type: 'FROST',
        severity: celico.temp <= 0 ? 'high' : 'moderate',
        title: 'Rischio Gelo / Basse Temperature a Celico',
        description: `Temperatura scesa a ${celico.temp.toFixed(1)}°C (UR ${celico.humidity}%). Attenzione a possibili formazioni di ghiaccio.`,
        timestamp: now,
        timeFormatted,
        stationId: CELICO_ID,
        stationName: 'Celico',
        metrics: [{ label: 'Temperatura', value: `${celico.temp.toFixed(1)}°C` }],
        active: true
      });
    }
    if (casole && casole.temp <= 2.0) {
      list.push({
        id: `frost-casole-${Math.floor(now / 300000)}`,
        type: 'FROST',
        severity: casole.temp <= 0 ? 'high' : 'moderate',
        title: 'Rischio Gelo / Inversione Termica a Casole',
        description: `Temperatura scesa a ${casole.temp.toFixed(1)}°C a Casole Bruzio per inversione termica notturna.`,
        timestamp: now,
        timeFormatted,
        stationId: CASOLE_ID,
        stationName: 'Casole Bruzio',
        metrics: [{ label: 'Temperatura', value: `${casole.temp.toFixed(1)}°C` }],
        active: true
      });
    }

    // 5. Allerte Burrasca / Vento
    if (celico && celico.windGust >= 45.0) {
      list.push({
        id: `gale-celico-${Math.floor(now / 300000)}`,
        type: 'GALE',
        severity: celico.windGust >= 60 ? 'high' : 'moderate',
        title: 'Burrasca / Vento Forte sul Cannavino',
        description: `Raffica massima registrata a Celico pari a ${celico.windGust.toFixed(1)} km/h da ${celico.windDirectionCompass || 'W'}.`,
        timestamp: now,
        timeFormatted,
        stationId: CELICO_ID,
        stationName: 'Celico',
        metrics: [{ label: 'Raffica', value: `${celico.windGust.toFixed(1)} km/h` }],
        active: true
      });
    }
    if (casole && casole.windGust >= 40.0) {
      list.push({
        id: `gale-casole-${Math.floor(now / 300000)}`,
        type: 'GALE',
        severity: casole.windGust >= 55 ? 'high' : 'moderate',
        title: 'Vento Forte a Casole Bruzio',
        description: `Raffica registrata a Casole pari a ${casole.windGust.toFixed(1)} km/h.`,
        timestamp: now,
        timeFormatted,
        stationId: CASOLE_ID,
        stationName: 'Casole Bruzio',
        metrics: [{ label: 'Raffica', value: `${casole.windGust.toFixed(1)} km/h` }],
        active: true
      });
    }

    return list;
  }, []);

  const refreshNow = useCallback(async (force = false) => {
    setIsSyncing(true);
    try {
      const [celicoPws, casolePws, celicoHourly, casoleHourly, synoptic, rainRadarRes, dpcRes] = await Promise.allSettled([
        fetchPwsCurrentData(CELICO_ID, force),
        fetchPwsCurrentData(CASOLE_ID, force),
        fetchPwsHourlyHistory(CELICO_ID, force),
        fetchPwsHourlyHistory(CASOLE_ID, force),
        fetchOpenMeteoSynoptic(force),
        fetchRealTimeRainNowcast(force),
        fetchProtezioneCivileAlerts(force)
      ]);

      setSnapshot(prev => {
        const rawCelico = celicoPws.status === 'fulfilled' && celicoPws.value ? celicoPws.value : prev.rawPwsCelico;
        const rawCasole = casolePws.status === 'fulfilled' && casolePws.value ? casolePws.value : prev.rawPwsCasole;
        const hCelico = celicoHourly.status === 'fulfilled' && celicoHourly.value ? celicoHourly.value : prev.hourlyCelico;
        const hCasole = casoleHourly.status === 'fulfilled' && casoleHourly.value ? casoleHourly.value : prev.hourlyCasole;
        const syn = synoptic.status === 'fulfilled' && synoptic.value ? synoptic.value : (prev.synopticLive || getStoredSynopticData());
        const radar = rainRadarRes.status === 'fulfilled' && rainRadarRes.value ? rainRadarRes.value : prev.rainRadar;
        const dpc = dpcRes.status === 'fulfilled' && dpcRes.value ? dpcRes.value : prev.dpcAlert;

        const recordCelico = rawCelico ? convertPwsToRecord(rawCelico, 820) : prev.liveCelico;
        const recordCasole = rawCasole ? convertPwsToRecord(rawCasole, 671) : prev.liveCasole;

        const newAlerts = evaluateAlerts(rawCelico, rawCasole, radar, syn);

        // Se è attiva un'allerta ufficiale di Protezione Civile Calabria (Giallo/Arancione/Rosso), integrala
        if (dpc && dpc.isCritical) {
          checkAndNotifyDpcAlertChange(dpc);
          newAlerts.unshift({
            id: `dpc-${dpc.bulletinNumber}-${dpc.level}`,
            type: 'MALTEMPO',
            severity: dpc.level === 'ROSSO' ? 'extreme' : (dpc.level === 'ARANCIONE' ? 'high' : 'moderate'),
            title: `Allerta ${dpc.level} Protezione Civile Calabria`,
            description: `${dpc.riskType} · ${dpc.validity}. Sotto-zone: Cala 1 (Presila) e Cala 2 (Sila).`,
            timestamp: Date.now(),
            timeFormatted: dpc.documentDateFormatted,
            stationId: 'CALABRIA_DPC',
            stationName: 'Protezione Civile Calabria (Cala 1 & Cala 2)',
            metrics: [
              { label: 'Livello', value: dpc.level },
              { label: 'Rischio', value: dpc.riskType }
            ],
            active: true
          });
        }

        // Invia notifiche push automatiche per le allerte in atto (Pluviometri separati Celico/Casole, pioggia minima, DPC)
        newAlerts.forEach(alertItem => {
          if (alertItem.active) {
            const alertType = alertItem.type === 'RAIN' ? 'PIOGGIA' : alertItem.type;
            const weatherAlert: WeatherAlert = {
              id: alertItem.id,
              type: alertType as WeatherAlertType,
              severity: typeof alertItem.severity === 'string' ? alertItem.severity.toUpperCase() : 'MODERATA',
              title: alertItem.title,
              shortDescription: alertItem.description || alertItem.title,
              details: alertItem.description || '',
              recommendation: 'Monitorare la situazione meteo e i pluviometri in tempo reale.',
              metricTrigger: alertItem.metrics?.map(m => `${m.label}: ${m.value}`).join(' • ') || '',
              timestamp: alertItem.timeFormatted || new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
              isActive: true,
              source: alertItem.stationName || 'Meteo Presila',
              stationId: alertItem.stationId
            };
            sendWeatherNotification(weatherAlert).catch(err => {
              console.warn('Errore invio notifica automatica:', err);
            });
          }
        });

        return {
          liveCelico: recordCelico,
          liveCasole: recordCasole,
          rawPwsCelico: rawCelico,
          rawPwsCasole: rawCasole,
          hourlyCelico: hCelico,
          hourlyCasole: hCasole,
          synopticLive: syn,
          rainRadar: radar,
          alerts: newAlerts,
          dpcAlert: dpc,
          lastUpdateTimestamp: Date.now(),
          lastGlobalSyncTimestamp: Date.now()
        };
      });
    } catch (err) {
      console.warn('Errore refresh DataHub:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [evaluateAlerts]);

  const toggleWeathercloudTest = useCallback(async () => {
    setIsSyncing(true);
    try {
      const currentIsWc = snapshot.rawPwsCelico?.isWeathercloudFallback;
      if (currentIsWc) {
        // Ripristina primaria
        await refreshNow(true);
      } else {
        // Attiva test Weathercloud
        const wcData = await fetchWeathercloudCelicoData(true);
        const record = convertPwsToRecord(wcData, 820);
        setSnapshot(prev => ({
          ...prev,
          rawPwsCelico: wcData,
          liveCelico: record,
          lastUpdateTimestamp: Date.now(),
          lastGlobalSyncTimestamp: Date.now()
        }));
      }
    } catch (err) {
      console.warn('Errore toggle Weathercloud test:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [snapshot.rawPwsCelico, refreshNow]);

  const dismissAlert = useCallback((id: string) => {
    setSnapshot(prev => ({
      ...prev,
      alerts: prev.alerts.filter(a => a.id !== id)
    }));
  }, []);

  const lastKnownRomeDateRef = useRef<string>(getRomeDateISO());
  const lastResumeTimestampRef = useRef<number>(Date.now());

  // Controllo automatico freschezza data e purge al resume / re-open dell'app (smartphone/browser)
  useEffect(() => {
    // Verifica iniziale immediata delle date salvate in localStorage
    validateAndPurgeStaleForecastCache();

    const handleAppResume = () => {
      // Ignora se la pagina sta diventando nascosta (background)
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }

      const now = Date.now();
      const currentRomeDate = getRomeDateISO();
      const dateChanged = currentRomeDate !== lastKnownRomeDateRef.current;
      const elapsedSinceResume = now - lastResumeTimestampRef.current;

      // Se la data odierna è cambiata rispetto all'ultima nota (es. transizione di mezzanotte),
      // oppure se l'app è stata riaperta dopo più di 60 secondi di inattività:
      if (dateChanged || elapsedSinceResume > 60000) {
        console.info(
          `[PWA LifeCycle Resume] Riapertura PWA rilevata. Data odierna: ${currentRomeDate} (precedente: ${lastKnownRomeDateRef.current}). Cambio data: ${dateChanged}. Tempo trascorso: ${Math.round(elapsedSinceResume / 1000)}s.`
        );

        // 1. Controllo validità data in localStorage: se data_previsione_salvata < data_odierna_corrente, invalida e cancella
        const purgeInfo = validateAndPurgeStaleForecastCache();

        lastKnownRomeDateRef.current = currentRomeDate;
        lastResumeTimestampRef.current = now;

        // 2. Forza refresh da rete con bypass cache
        refreshNow(true);

        // 3. Emetti l'evento personalizzato 'app-resumed' per notificare la vista Bollettino e Domani
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('app-resumed', {
              detail: {
                dateChanged,
                currentRomeDate,
                purgedKeys: purgeInfo.purgedKeys,
                timestamp: now
              }
            })
          );
        }
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleAppResume);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleAppResume);
      window.addEventListener('pageshow', handleAppResume);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleAppResume);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleAppResume);
        window.removeEventListener('pageshow', handleAppResume);
      }
    };
  }, [refreshNow]);

  useEffect(() => {
    refreshNow(false);
    const interval = setInterval(() => refreshNow(false), 60000);
    return () => clearInterval(interval);
  }, [refreshNow]);

  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    // Sincronizzazione automatica Web Push se i permessi sono già accordati
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      subscribeToWebPushNotifications().catch(() => {});
    }

    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      // Verifica schedulata per il bollettino serale (attiva solo nella fascia 20:00 - 20:45)
      if (now.getSeconds() === 0) {
        checkEveningBulletinSchedule();
      }
    }, 1000);

    // Controllo sul mount (solo se siamo effettivamente nella finestra 20:00 - 20:45)
    checkEveningBulletinSchedule();

    return () => clearInterval(timer);
  }, []);

  const systemClock = currentTime.toLocaleTimeString('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const systemTimeOnly = currentTime.toLocaleTimeString('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit'
  });

  const freshnessCelico = snapshot.rawPwsCelico?.epoch
    ? `${Math.max(1, Math.round((currentTime.getTime() - snapshot.rawPwsCelico.epoch * 1000) / 60000))} min fa`
    : 'in tempo reale';

  const freshnessCasole = snapshot.rawPwsCasole?.epoch
    ? `${Math.max(1, Math.round((currentTime.getTime() - snapshot.rawPwsCasole.epoch * 1000) / 60000))} min fa`
    : 'in tempo reale';

  return (
    <DataHubContext.Provider
      value={{
        snapshot,
        isSyncing,
        systemClock,
        systemTimeOnly,
        freshnessCelico,
        freshnessCasole,
        refreshNow,
        toggleWeathercloudTest,
        dismissAlert
      }}
    >
      {children}
    </DataHubContext.Provider>
  );
};

export const useDataHub = () => {
  const context = useContext(DataHubContext);
  if (!context) {
    throw new Error('useDataHub must be used within a DataHubProvider');
  }
  return context;
};
