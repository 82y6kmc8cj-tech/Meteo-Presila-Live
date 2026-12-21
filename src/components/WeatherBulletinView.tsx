import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileText,
  Calendar,
  Clock,
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  CloudLightning,
  Snowflake,
  Wind,
  Thermometer,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  RefreshCw,
  Copy,
  Check,
  Printer,
  ChevronDown,
  ChevronUp,
  Radio,
  Sparkles,
  Mountain,
  Droplets,
  ExternalLink,
  Compass,
  Navigation
} from 'lucide-react';
import { WeatherConditionIcon } from './bulletin/WeatherConditionIcon';
import { enforceRainCoherence } from '../utils/rainCoherence';
import {
  WeatherBulletinData,
  PwsObservationData,
  ThreeDayForecastDay,
  TomorrowBulletinDetails
} from '../types';
import { PresilaMorningBulletinData } from '../types/presilaMorningBulletin';
import {
  fetchWeatherBulletin,
  formatBulletinForSharing
} from '../services/weatherBulletinService';
import { generatePresilaMorningBulletin } from '../services/presilaMorningBulletinEngine';
import { useDataHub } from '../context/DataHubContext';
import { useTheme } from '../context/ThemeContext';

interface WeatherBulletinViewProps {
  pws?: PwsObservationData | null;
  onNavigateToRadar?: () => void;
  onNavigateToAlerts?: () => void;
}

export const WeatherBulletinView: React.FC<WeatherBulletinViewProps> = ({
  pws,
  onNavigateToRadar,
  onNavigateToAlerts
}) => {
  const { snapshot, systemClock, refreshNow, isSyncing } = useDataHub();
  const { isDarkMode } = useTheme();
  const [bulletin, setBulletin] = useState<WeatherBulletinData | null>(null);
  const [morningBulletin, setMorningBulletin] = useState<PresilaMorningBulletinData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState<boolean>(false);
  const [isSectionHighlighted, setIsSectionHighlighted] = useState<boolean>(false);
  const tomorrowSectionRef = useRef<HTMLDivElement | null>(null);

  const loadData = async (force = false) => {
    setLoading(true);
    try {
      const [bulletinData, morningData] = await Promise.all([
        fetchWeatherBulletin(snapshot.rawPwsCasole || pws, force),
        generatePresilaMorningBulletin(
          snapshot.rawPwsCasole || pws,
          snapshot.rawPwsCelico,
          new Date(),
          null,
          force
        )
      ]);
      setBulletin(bulletinData);
      setMorningBulletin(morningData);
    } catch (err) {
      console.error('Errore caricamento Bollettino Presila:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [pws, snapshot.lastGlobalSyncTimestamp, snapshot.lastUpdateTimestamp]);

  // Ascolto evento di ripresa/resume dell'app (per ricaricare istantaneamente se l'app si riapre o la data cambia)
  useEffect(() => {
    const handleResume = () => {
      console.info('[WeatherBulletinView] Riapertura PWA rilevata: forzo ricaricamento del bollettino e delle previsioni');
      loadData(true);
    };
    window.addEventListener('app-resumed', handleResume);
    return () => window.removeEventListener('app-resumed', handleResume);
  }, []);

  // Check if opened with section anchor (#bollettino-domani)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const checkAndScroll = () => {
        const hash = window.location.hash;
        if (hash.includes('bollettino-domani') || hash.includes('section=bollettino-domani')) {
          setTimeout(() => {
            if (tomorrowSectionRef.current) {
              tomorrowSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setIsSectionHighlighted(true);
              setTimeout(() => setIsSectionHighlighted(false), 3500);
            }
          }, 200);
        }
      };

      checkAndScroll();
      window.addEventListener('hashchange', checkAndScroll);
      return () => window.removeEventListener('hashchange', checkAndScroll);
    }
  }, [bulletin, morningBulletin]);

  const handleCopyText = async () => {
    if (!bulletin) return;
    const text = formatBulletinForSharing(bulletin);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getWeatherIcon = (iconType: string, className = 'w-6 h-6') => {
    switch (iconType) {
      case 'clear':
        return <Sun className={`${className} text-amber-400`} />;
      case 'partlyCloudy':
        return <CloudSun className={`${className} text-amber-300`} />;
      case 'cloudy':
        return <Cloud className={`${className} text-neutral-300`} />;
      case 'rain':
        return <CloudRain className={`${className} text-cyan-400`} />;
      case 'thunderstorm':
        return <CloudLightning className={`${className} text-purple-400`} />;
      case 'snow':
        return <Snowflake className={`${className} text-cyan-200`} />;
      default:
        return <CloudSun className={`${className} text-amber-300`} />;
    }
  };

  const tomorrow = bulletin?.tomorrowBulletin;

  const getWindArrow = (compassOrDeg: string | number) => {
    let deg = 270;
    if (typeof compassOrDeg === 'number') {
      deg = compassOrDeg;
    } else {
      const map: Record<string, number> = {
        N: 0, NNE: 22.5, NE: 45, ENE: 67.5,
        E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
        S: 180, SSW: 202.5, SW: 225, WSW: 247.5,
        W: 270, WNW: 292.5, NW: 315, NNW: 337.5
      };
      deg = map[String(compassOrDeg).toUpperCase()] ?? 270;
    }
    return (
      <Navigation
        className="w-3.5 h-3.5 inline-block shrink-0 text-teal-400 transition-transform duration-300"
        style={{ transform: `rotate(${deg}deg)` }}
      />
    );
  };

  const tomorrowPhases = useMemo(() => {
    if (!tomorrow) return [];

    const hourly = tomorrow.hourlyBreakdown || [];

    const mSteps = hourly.filter(s => s.hour >= 8 && s.hour <= 12);
    const aSteps = hourly.filter(s => s.hour >= 13 && s.hour <= 17);
    const eSteps = hourly.filter(s => s.hour >= 18 && s.hour <= 22);
    const nSteps = hourly.filter(s => s.hour >= 23 || s.hour <= 7);

    const aggregatePhase = (
      id: string,
      title: string,
      timeSlot: string,
      steps: typeof hourly,
      defaultTemp: number,
      defaultCond: string,
      defaultIcon: string,
      defaultWindSpeed: number,
      defaultGust: number,
      defaultCompass: string,
      defaultRainMm: number,
      defaultRainProb: number
    ) => {
      const hasSteps = steps.length > 0;
      const avgTemp = hasSteps
        ? Number((steps.reduce((a, b) => a + b.temp, 0) / steps.length).toFixed(1))
        : defaultTemp;
      const rawRainMm = hasSteps
        ? Number(steps.reduce((a, b) => a + (b.rainMm || 0), 0).toFixed(1))
        : defaultRainMm;
      const rawRainProb = hasSteps
        ? Math.max(...steps.map(s => s.rainProb || 0))
        : defaultRainProb;
      const coherentPhaseRain = enforceRainCoherence(rawRainMm, rawRainProb);
      const rainMm = coherentPhaseRain.rainMm;
      const rainProb = coherentPhaseRain.rainProb;
      const rainProbDisplay = coherentPhaseRain.rainProbDisplay;
      const windSpeed = hasSteps
        ? Math.round(steps.reduce((a, b) => a + b.windSpeed, 0) / steps.length)
        : defaultWindSpeed;
      const windGust = hasSteps
        ? Math.round(Math.max(...steps.map(s => s.windGust ?? (s.windSpeed * 1.4))))
        : defaultGust;
      const midStep = hasSteps ? steps[Math.floor(steps.length / 2)] : null;
      const compass = midStep?.windDirCompass || defaultCompass;
      const deg = midStep?.windDirDeg ?? 270;
      const condText = midStep?.conditionText || defaultCond;
      const iconType = (rainMm > 1.0 || rainProb >= 40)
        ? 'rain'
        : (midStep?.cloudCover && midStep.cloudCover > 60 ? 'cloudy' : defaultIcon);

      const snowLine = tomorrow.celico?.snowLineText
        ? tomorrow.celico.snowLineText
        : (avgTemp <= 2.5 ? 'Quota neve ~1100m' : (avgTemp <= 5 ? 'Quota neve ~1400m' : 'Oltre 1800m'));

      return {
        id,
        title,
        timeSlot,
        temp: avgTemp,
        rainMm,
        rainProb,
        rainProbDisplay,
        windSpeed,
        windGust,
        compass,
        deg,
        condText,
        iconType,
        snowLine
      };
    };

    const tMin = typeof tomorrow.tempMin === 'number' ? tomorrow.tempMin : 8.0;
    const tMax = typeof tomorrow.tempMax === 'number' ? tomorrow.tempMax : 16.5;
    const baseRain = typeof tomorrow.rainSumMm === 'number' ? tomorrow.rainSumMm : 0;
    const baseProb = tomorrow.rainProbMax ?? 15;
    const baseWind = tomorrow.celico?.windSpeed ?? (tomorrow.windSpeedMax ?? 10);
    const baseGust = tomorrow.celico?.windGust ?? (tomorrow.windGustMax ?? Math.round(baseWind * 1.45));
    const baseCompass = tomorrow.windDirCompass || 'W';
    const baseIcon = tomorrow.iconType || 'partlyCloudy';

    return [
      aggregatePhase(
        'mattino',
        'Mattino',
        '08:00 – 13:00',
        mSteps,
        Number((tMin + (tMax - tMin) * 0.55).toFixed(1)),
        tomorrow.celico?.morning?.skyCondition || 'Poco o parzialmente nuvoloso',
        baseIcon,
        baseWind,
        baseGust,
        'E/NE',
        Number((baseRain * 0.2).toFixed(1)),
        baseProb
      ),
      aggregatePhase(
        'pomeriggio',
        'Pomeriggio',
        '13:00 – 18:00',
        aSteps,
        tMax,
        tomorrow.celico?.afternoon?.skyCondition || 'Addensamenti orografici a ridosso della Sila',
        baseIcon,
        baseWind + 3,
        baseGust + 5,
        baseCompass,
        Number((baseRain * 0.5).toFixed(1)),
        baseProb
      ),
      aggregatePhase(
        'sera',
        'Sera',
        '18:00 – 23:00',
        eSteps,
        Number((tMin + (tMax - tMin) * 0.3).toFixed(1)),
        tomorrow.celico?.eveningNight?.skyCondition || 'Schiarite ampie con aria fresca',
        'partlyCloudy',
        Math.max(4, baseWind - 2),
        Math.max(6, baseGust - 3),
        'W/NW',
        Number((baseRain * 0.15).toFixed(1)),
        Math.round(baseProb * 0.6)
      ),
      aggregatePhase(
        'notte',
        'Notte',
        '23:00 – 08:00',
        nSteps,
        tMin,
        'Cielo sereno con inversione termica attiva nel fondovalle',
        'clear',
        Math.max(3, Math.round(baseWind * 0.5)),
        Math.max(5, Math.round(baseGust * 0.5)),
        'Calma/E',
        Number((baseRain * 0.15).toFixed(1)),
        Math.round(baseProb * 0.5)
      )
    ];
  }, [tomorrow]);

  const threeDayOutlookList = useMemo(() => {
    const list = bulletin?.threeDayForecast || [];
    if (list.length === 0) return [];

    return list.slice(0, 3).map((item, idx) => {
      const badge = idx === 0 ? 'Oggi' : idx === 1 ? 'Domani' : 'Dopodomani';
      const dayName = item.dayName;
      const dateFormatted = item.dateFormatted || item.fullDateStr || '';

      const isUnavail = item.isUnavailable || (item.tMin == null && item.casole?.tempMin == null);
      if (isUnavail) {
        return {
          badge,
          dayName,
          dateFormatted,
          iconType: 'cloudy',
          conditionText: 'Previsioni in aggiornamento / non disponibili',
          tMin: 'N/D',
          tMax: 'N/D',
          notes: 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.',
          isUnavailable: true
        };
      }

      const iconType = item.iconType || item.casole?.iconType || item.celico?.iconType || 'partlyCloudy';
      const conditionText = item.conditionText || item.casole?.conditionText || item.celico?.conditionText || 'Variabile';
      const tMinNum = item.tMin ?? item.casole?.tempMin ?? item.celico?.tempMin ?? 0;
      const tMaxNum = item.tMax ?? item.casole?.tempMax ?? item.celico?.tempMax ?? 0;
      const tMin = tMinNum.toFixed(1);
      const tMax = tMaxNum.toFixed(1);

      // Notes are taken directly from item.synopticTrend (strictly derived from the exact same tMin and tMax)
      const notes = item.synopticTrend || `Cielo ${conditionText.toLowerCase()}. Temperature tra ${tMin}°C e ${tMax}°C.`;

      return {
        badge,
        dayName,
        dateFormatted,
        iconType,
        conditionText,
        tMin,
        tMax,
        notes,
        isUnavailable: false
      };
    });
  }, [bulletin]);

  if (loading && !bulletin) {
    return (
      <div className="p-12 rounded-3xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center gap-4 text-center">
        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
        <div>
          <h3 className="font-bold text-neutral-100 text-lg">
            Elaborazione Bollettino Presila in corso...
          </h3>
          <p className="text-xs text-neutral-400 mt-1 max-w-md">
            Previsioni giornaliere dettagliate per fasce orarie e tendenza a 3 giorni per Celico (820m) e Casole Bruzio (671m).
          </p>
        </div>
      </div>
    );
  }

  if (!bulletin) return null;

  return (
    <div className="space-y-8 animate-in fade-in duration-300 pb-16">
      {/* ========================================================================= */}
      {/* TESTATA PRINCIPALE: BOLLETTINO PRESILA                                   */}
      {/* ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-3xl bg-neutral-900/90 border border-neutral-800 shadow-xl backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Bollettino Presila
            </h1>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={async () => {
                await refreshNow(true);
                await loadData(true);
              }}
              disabled={loading || isSyncing}
              style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
              className="px-3.5 py-2 min-w-[125px] min-h-[36px] rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-opacity duration-200 cursor-pointer shadow-sm disabled:opacity-50"
              title="Aggiorna i dati meteo e ricalcola il bollettino"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading || isSyncing ? 'animate-spin' : ''}`} />
              <span>{loading || isSyncing ? 'Aggiornamento...' : 'Aggiorna Live'}</span>
            </button>

            <button
              onClick={handleCopyText}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
              title="Copia il testo formattato del bollettino"
            >
              {copied ? <Check className="w-4 h-4 text-neutral-950" /> : <Copy className="w-4 h-4 text-neutral-950" />}
              <span>{copied ? 'Copiato!' : 'Copia Bollettino'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* AVVISI (SPOSTATI IN ALTO AL MODULO)                                       */}
      {/* ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-neutral-900 border border-neutral-800 space-y-4 shadow-xl">
        {(() => {
          const dpc = snapshot.dpcAlert;
          const isDpcUnavailable = !dpc || dpc.isUnavailable;
          const isDpcCritical = Boolean(dpc && !dpc.isUnavailable && dpc.isCritical);
          const hasMorningAlerts = Boolean(morningBulletin?.weatherAlerts?.activeAlerts && morningBulletin.weatherAlerts.activeAlerts.length > 0);
          const hasSnapshotAlerts = snapshot.alerts.length > 0;
          const effectiveTier = isDpcCritical
            ? dpc!.level
            : hasMorningAlerts
            ? morningBulletin!.weatherAlerts.overallRiskTier
            : hasSnapshotAlerts
            ? 'GIALLA'
            : isDpcUnavailable
            ? 'N/D'
            : dpc!.level;
          const isSafe = !isDpcUnavailable && !isDpcCritical && !hasMorningAlerts && !hasSnapshotAlerts;

          return (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`w-5 h-5 ${
                    isSafe
                      ? 'text-emerald-400'
                      : isDpcUnavailable && !hasMorningAlerts && !hasSnapshotAlerts
                      ? 'text-slate-400'
                      : 'text-amber-400'
                  }`} />
                  <h3 className="text-base font-bold text-neutral-100">
                    Avvisi
                  </h3>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-xl border ${
                  isSafe
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : isDpcUnavailable && !hasMorningAlerts && !hasSnapshotAlerts
                    ? 'bg-slate-500/20 text-slate-300 border-slate-500/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}>
                  Livello Generale: {effectiveTier}
                </span>
              </div>

              {isDpcCritical && dpc && (
                <div className="p-3.5 rounded-2xl bg-neutral-950 border border-amber-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base">⚠️</span>
                      <span className="font-bold text-amber-300">
                        {dpc.estimatedByModel ? 'Allerta Gialla stimata da modello' : `Allerta ${dpc.level} — ${dpc.bulletinNumber}`}
                      </span>
                      <span className="text-[10px] text-neutral-400">· {dpc.validity}</span>
                    </div>
                    <p className="text-neutral-200 text-[11px] leading-relaxed">{dpc.riskType}</p>
                    {dpc.modelMetricsSummary && (
                      <p className="text-[10px] text-amber-200/80 font-mono">{dpc.modelMetricsSummary}</p>
                    )}
                    <p className="text-[10px] text-neutral-500 font-mono">Fonte: {dpc.source}</p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <span className="text-[11px] font-mono font-bold text-amber-400 block">
                      Cala 1: {dpc.targetZones.cala1.maxLevel} · Cala 2: {dpc.targetZones.cala2.maxLevel}
                    </span>
                    <span className="text-[10px] text-neutral-400">Presila Cosentina</span>
                  </div>
                </div>
              )}

              {hasMorningAlerts ? (
                <div className="space-y-2.5 text-xs">
                  {morningBulletin!.weatherAlerts.activeAlerts.map(alert => (
                    <div
                      key={alert.id}
                      className="p-3.5 rounded-2xl bg-neutral-950 border border-amber-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{alert.icon}</span>
                          <span className="font-bold text-amber-300">{alert.title}</span>
                          <span className="text-[10px] text-neutral-500">· {alert.timeWindow}</span>
                        </div>
                        <p className="text-neutral-300 text-[11px] leading-relaxed">
                          {alert.riskInterpretation}
                        </p>
                        <p className="text-[10px] text-neutral-500 font-mono">
                          Soglia: {alert.thresholdExceeded}
                        </p>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <span className="text-[11px] font-mono font-bold text-amber-400 block">
                          {alert.forecastValue}
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          Aree: {alert.affectedLocations.join(', ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : hasSnapshotAlerts ? (
                <div className="space-y-2.5 text-xs">
                  {snapshot.alerts.map((al, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-neutral-950 border border-amber-800/40 space-y-1">
                      <div className="flex items-center gap-2 font-bold text-amber-300">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        <span>{al.event || al.headline || al.title || 'Avviso'}</span>
                      </div>
                      <p className="text-neutral-300 text-[11px]">{al.description || al.shortDescription}</p>
                    </div>
                  ))}
                </div>
              ) : !isDpcCritical && (
                isDpcUnavailable ? (
                  <div className="p-3.5 rounded-2xl bg-neutral-950/60 border border-slate-700/60 text-xs text-slate-300">
                    Stato allerta non disponibile: impossibile raggiungere il bollettino ufficiale Protezione Civile / ARPACAL Calabria e i modelli numerici locali.
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-neutral-950/60 border border-emerald-800/40 text-xs text-emerald-200 space-y-1">
                    <p>{dpc!.riskType}</p>
                    {dpc!.modelMetricsSummary && (
                      <p className="text-[10px] text-neutral-400 font-mono">{dpc!.modelMetricsSummary}</p>
                    )}
                    <p className="text-[10px] text-neutral-500 font-mono">Fonte: {dpc!.source} · {dpc!.validity}</p>
                  </div>
                )
              )}
            </>
          );
        })()}
      </div>

      {/* ========================================================================= */}
      {/* 1. HIGHLIGHT DOMANI IN PRIMO PIANO: DETTAGLIO GIORNATA DI DOMANI          */}
      {/* ========================================================================= */}
      <section
        id="bollettino-domani"
        ref={tomorrowSectionRef}
        className={`p-6 sm:p-7 rounded-3xl border transition-all duration-500 scroll-mt-20 ${
          isDarkMode
            ? isSectionHighlighted
              ? 'bg-gradient-to-br from-indigo-950/70 via-neutral-900 to-neutral-950 border-indigo-500 shadow-2xl shadow-indigo-500/30 ring-2 ring-indigo-500/50'
              : 'bg-gradient-to-br from-neutral-900 via-neutral-900/90 to-neutral-950 border-neutral-800 shadow-xl'
            : isSectionHighlighted
              ? 'bg-white border-indigo-500 shadow-2xl shadow-indigo-500/20 ring-2 ring-indigo-400/50'
              : 'bg-white border-slate-200/90 shadow-lg'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-neutral-800/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 flex items-center gap-1">
                <Clock className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                <span>In Primo Piano · Domani</span>
              </span>
              <span className="text-slate-400 dark:text-neutral-500 hidden sm:inline">·</span>
              <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium">Timeline Oraria 4 Fasce &amp; Microclima</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>Dettaglio Giornata di Domani</span>
              {tomorrow && (
                <span className="text-sm sm:text-base font-semibold text-indigo-600 dark:text-indigo-300">
                  — {tomorrow.targetDateFormatted}
                </span>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{tomorrow?.modelSourceLabel || 'Open-Meteo High-Res · Casole/Celico'}</span>
            </span>
          </div>
        </div>

        {/* Sintesi in 1 riga coerente con i dati orari */}
        {tomorrow && (
          <div className="mt-4 p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200/90 text-slate-800 font-medium dark:bg-indigo-950/30 dark:border-indigo-500/20 dark:text-neutral-200 dark:font-normal text-xs sm:text-sm italic leading-relaxed">
            "{tomorrow.isUnavailable
              ? 'Previsioni in aggiornamento / non disponibili temporaneamente dai modelli numerici.'
              : (tomorrow.summarySentence || tomorrow.synopticNarrative)}"
          </div>
        )}

        {/* TIMELINE ORARIA A 4 FASCE (MATTINO, POMERIGGIO, SERA, NOTTE) */}
        <div className="mt-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] uppercase font-mono font-bold text-slate-600 dark:text-neutral-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Evoluzione Oraria Prevista (4 Fasce)
            </span>
            <span className="text-[10px] text-slate-500 dark:text-neutral-500 font-mono">
              Fascia diurna &amp; notturna
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {tomorrowPhases.map((phase) => (
              <div
                key={phase.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 hover:border-indigo-400 shadow-sm dark:bg-neutral-950 dark:border-neutral-800 dark:hover:border-indigo-500/40 dark:shadow-md transition-colors space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-neutral-850">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white text-sm block">{phase.title}</span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-neutral-400">{phase.timeSlot}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white border border-slate-200 dark:bg-neutral-900 dark:border-neutral-800 shadow-xs">
                      {getWeatherIcon(phase.iconType, 'w-6 h-6')}
                    </div>
                  </div>

                  {/* Temperatura prevista */}
                  <div className="pt-2 flex items-baseline justify-between font-mono">
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400 uppercase">Temperatura</span>
                    <span className="text-lg font-black text-amber-600 dark:text-amber-300">
                      {phase.temp}°C
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-neutral-300 leading-snug pt-1 min-h-[32px]">
                    {phase.condText}
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-neutral-900 text-[11px] font-mono">
                  {/* Vento medio + Raffica con freccia */}
                  <div className="flex items-center justify-between text-slate-700 dark:text-neutral-300">
                    <span className="text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                      <Wind className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                      Vento &amp; Raffica:
                    </span>
                    <span className="font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1">
                      {getWindArrow(phase.compass)}
                      {phase.windSpeed} km/h (max {phase.windGust})
                    </span>
                  </div>

                  {/* mm di pioggia / quota neve stimata */}
                  <div className="flex items-center justify-between text-slate-700 dark:text-neutral-300">
                    <span className="text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                      <CloudRain className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      Pioggia:
                    </span>
                    <span className="font-bold text-cyan-700 dark:text-cyan-300">
                      {phase.rainMm} mm ({phase.rainProbDisplay})
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-500 dark:text-neutral-400 text-[10px] pt-0.5">
                    <span className="flex items-center gap-1">
                      <Snowflake className="w-3 h-3 text-cyan-600 dark:text-cyan-200" />
                      Quota Neve:
                    </span>
                    <span className="text-slate-700 dark:text-neutral-300 truncate max-w-[120px]">
                      {phase.snowLine}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nota sintetica differenziale Celico vs Casole per domani */}
        {tomorrow && (
          <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 dark:bg-neutral-950/70 dark:border-neutral-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mountain className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-slate-700 dark:text-neutral-300 leading-relaxed">
                {tomorrow.orographicComparison ||
                  (tomorrow.isUnavailable
                    ? 'Previsioni microclimatiche in aggiornamento dai modelli numerici.'
                    : 'Differenziale microclimatico calibrato tra Celico (820m) e Casole Bruzio (671m).')}
              </span>
            </div>
            {tomorrow.isUnavailable ? (
              <span className="text-[10px] font-mono text-amber-700 bg-amber-100 border border-amber-200 dark:text-amber-300 dark:bg-amber-500/10 dark:border-amber-500/20 px-2 py-1 rounded-lg shrink-0 self-start sm:self-auto font-medium">
                In Aggiornamento
              </span>
            ) : tomorrow.casole?.tempMin != null && tomorrow.celico?.tempMin != null && tomorrow.casole.tempMin < tomorrow.celico.tempMin ? (
              <span className="text-[10px] font-mono text-indigo-700 bg-indigo-100 border border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/10 dark:border-indigo-500/20 px-2 py-1 rounded-lg shrink-0 self-start sm:self-auto font-medium">
                Inversione Notturna Attiva
              </span>
            ) : (
              <span className="text-[10px] font-mono text-teal-700 bg-teal-100 border border-teal-200 dark:text-teal-300 dark:bg-teal-500/10 dark:border-teal-500/20 px-2 py-1 rounded-lg shrink-0 self-start sm:self-auto font-medium">
                Gradiente Quota Standard
              </span>
            )}
          </div>
        )}
      </section>



      {/* ========================================================================= */}
      {/* 3. TENDENZA A 3 GIORNI (LAYOUT SINTETICO)                                  */}
      {/* ========================================================================= */}
      <section className="p-6 sm:p-7 rounded-3xl bg-neutral-900 border border-neutral-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-800/80">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-400 block mb-0.5">
              Proiezione Multi-Day
            </span>
            <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-400" />
              Tendenza a 3 Giorni
            </h3>
          </div>
          <span className="text-xs text-neutral-400 font-mono">
            Evoluzione sinottica &amp; differenziali microclimatici
          </span>
        </div>

        {/* Elenco compatto: [Giorno della Settimana] | [Icona Meteo] | Min / Max °C | Note sintetiche */}
        <div className="divide-y divide-neutral-800/80 rounded-2xl bg-neutral-950/90 border border-neutral-800 overflow-hidden">
          {threeDayOutlookList.map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-neutral-900/60 transition-colors"
            >
              {/* Col 1: Giorno della settimana */}
              <div className="flex items-center gap-2.5 min-w-[180px]">
                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold uppercase border ${
                  idx === 0
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : idx === 1
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                    : 'bg-neutral-800 text-neutral-300 border-neutral-700'
                }`}>
                  {item.badge}
                </span>
                <span className="font-bold text-white text-sm">
                  {item.dayName}
                </span>
                <span className="text-xs text-neutral-400 font-mono">
                  {item.dateFormatted}
                </span>
              </div>

              {/* Col 2: Icona Meteo */}
              <div className="flex items-center gap-2 min-w-[130px]">
                <div className="p-1.5 rounded-xl bg-neutral-900 border border-neutral-800/80 shrink-0">
                  {getWeatherIcon(item.iconType, 'w-5 h-5')}
                </div>
                <span className="text-xs font-semibold text-neutral-200">
                  {item.conditionText}
                </span>
              </div>

              {/* Col 3: Min / Max °C */}
              <div className="flex items-center gap-2 font-mono text-xs min-w-[150px]">
                {item.isUnavailable ? (
                  <span className="text-amber-400 font-medium">In aggiornamento</span>
                ) : (
                  <>
                    <span className="text-cyan-400 font-bold">Min {item.tMin}°C</span>
                    <span className="text-neutral-600">/</span>
                    <span className="text-rose-400 font-bold">Max {item.tMax}°C</span>
                  </>
                )}
              </div>

              {/* Col 4: Note sintetiche */}
              <div className="text-xs text-neutral-400 leading-snug flex-1 md:text-right">
                {item.notes}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default WeatherBulletinView;
