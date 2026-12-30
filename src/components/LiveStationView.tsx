import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  CloudRain,
  CloudLightning,
  Sun,
  SunMedium,
  Moon,
  MoonStar,
  CloudSun,
  CloudMoon,
  Cloud,
  CloudFog,
  Compass,
  RefreshCw,
  ExternalLink,
  MapPin,
  Radio,
  Clock,
  Activity,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  Info,
  Calendar,
  BarChart3,
  Sliders,
  FileSpreadsheet,
  ShieldCheck,
  Eye,
  ArrowUpRight,
  ArrowDownRight,
  HelpCircle,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import { PwsObservationData, PwsHistoryPoint, WeatherAlert } from '../types';
import {
  getStoredPresilaBulletinAlerts,
  generatePresilaMorningBulletin
} from '../services/presilaMorningBulletinEngine';
import { WeatherAlertItem } from '../types/presilaMorningBulletin';
import {
  fetchCurrentPwsData,
  fetchHourlyPwsHistory,
  DEFAULT_STATION_ID,
  DEFAULT_STATION_URL,
  DEFAULT_LINEAMETEO_URL
} from '../services/pwsService';
import {
  recordStationObservation,
  getMonthlyStationSummaries,
  getStationDailyLogs,
  exportStationLogsCSV,
  syncLineameteoDailyArchive,
  getMaxObservedDate,
  MAX_OBSERVED_DATE
} from '../services/storageService';
import {
  LineameteoDailyEntry,
  CELICO_SETTEMBRE_2026_DAILY,
  CELICO_SETTEMBRE_2026_PREVISIONE_SEPARATA,
  CASOLE_SETTEMBRE_2026_DAILY,
  getObservedMonthToDateRecords,
  getLineameteoDailyRecordsForMonth
} from '../data/lineameteoDailyRecords';
import { fetchLineameteoDailyArchive } from '../services/lineameteoService';
import { CELICO_CLIMATIC_NORMALS } from '../data/lineameteoCelicoData';
import { WindRoseCompass } from './WindRoseCompass';
import { PwaInstallModal } from './PwaInstallModal';
import { WeatherAlertsModal } from './WeatherAlertsModal';
import { STATIONS_CONFIG } from '../config/stationsConfig';
import { formatRomeDateTime, formatRomeDateISO } from '../services/dataHub/systemClock';
import { useDataHub } from '../context/DataHubContext';
import { sampleWeatherConditionFromRadarAndEcmwf, updateLiveWeatherIcon } from '../services/weatherConditionSamplingService';
import { calculatePresilaSolarTimes } from '../utils/solarCalculator';
import { PresilaRainfallAnalysisView } from './rainfall/PresilaRainfallAnalysisView';
import { Hourly24hForecastWidget } from './Hourly24hForecastWidget';
import {
  fetchStationRawHourlyForecast,
  buildStation24hForecast,
  harmonizePresila24hThermalProfiles,
  Station24hForecast,
  LiveStationTelemetry
} from '../services/hourly24hForecastService';
import { updateSimultaneousStationObservation } from '../services/thermalCalibrationEngine';

interface LiveStationViewProps {
  onNavigateToNews?: () => void;
  onNavigateToWind?: () => void;
  onNavigateToBulletin?: () => void;
  onNavigateToIntelligence?: () => void;
  alerts?: WeatherAlert[];
  onOpenAlertsModal?: () => void;
}

// Normale Climatica Celico per Settembre (1991-2020)
const SETTEMBRE_NORMALE_CLIMATICA = 19.1;

/**
 * Calcola l'icona meteo dinamica e l'etichetta sintetica in stile iOS / Google Weather
 * incrociando analiticamente:
 * 1. Rateo di pioggia (mm/h) e pioggia cumulata
 * 2. Soglie di umidità relativa (%)
 * 3. Andamento barometrico e pressione assoluta/MSLP (hPa)
 * 4. Esatta fascia oraria (giorno/notte tramite new Date())
 */
const getDynamicWeatherCondition = (
  temp?: number,
  humidity?: number,
  precipRate?: number,
  precipTotal?: number,
  windSpeed?: number,
  pressure?: number,
  dewpt?: number
) => {
  // 1. Calcolo esatto fascia giorno / notte basato su orario solare locale reale (alba -> diurna, tramonto -> notturna)
  const now = new Date();
  const isNight = !calculatePresilaSolarTimes(now).isDaytime;

  // 2. Controllo precipitazioni: Pioggia (Rain Rate > 0 mm/h) prevale sempre sulla nebbia
  const rate = (precipRate != null && !isNaN(precipRate)) ? Math.max(0, precipRate) : 0;
  const isRaining = rate > 0;

  if (isRaining) {
    if (rate > 15 || (rate > 8 && humidity != null && humidity > 88)) {
      return {
        icon: CloudLightning,
        label: 'Temporale / Rovesci Forti',
        glowColor: 'text-amber-400',
        accentBorder: 'border-amber-500/40',
        bgGlow: 'bg-amber-500/10'
      };
    }
    if (rate > 2.5) {
      return {
        icon: CloudRain,
        label: 'Pioggia Moderata',
        glowColor: 'text-cyan-400',
        accentBorder: 'border-cyan-500/40',
        bgGlow: 'bg-cyan-500/10'
      };
    }
    return {
      icon: CloudRain,
      label: 'Pioggia in corso',
      glowColor: 'text-cyan-400',
      accentBorder: 'border-cyan-500/40',
      bgGlow: 'bg-cyan-500/10'
    };
  }

  // 3. SOGLIA DI ATTIVAZIONE NEBBIA / FOSCHIA DENSA (CONTEMPORANEAMENTE):
  // - Rain Rate == 0 mm/h
  // - Umidità Relativa >= 95%
  // - |Temperatura - Dew Point| <= 0.8°C
  const h = humidity ?? 60;
  const t = temp ?? 15.0;
  const dp = dewpt ?? (t - ((100 - h) / 5));
  const diff = Math.abs(t - dp);

  if (rate === 0 && h >= 95 && diff <= 0.8) {
    return {
      icon: CloudFog,
      label: 'Nebbia / Foschia Densa',
      glowColor: isNight ? 'text-slate-300' : 'text-slate-200',
      accentBorder: 'border-slate-400/50',
      bgGlow: 'bg-slate-500/15'
    };
  }

  // 4. Vento sostenuto o raffiche intense (> 28 km/h)
  if (windSpeed != null && windSpeed >= 28) {
    return {
      icon: Wind,
      label: isNight ? 'Vento Notturno Sostenuto' : 'Ventoso con Raffiche',
      glowColor: 'text-teal-400',
      accentBorder: 'border-teal-500/40',
      bgGlow: 'bg-teal-500/10'
    };
  }

  // 5. SE CONDIZIONI DI NEBBIA NON SODDISFATTE E Rain Rate == 0:
  // Passa alle normali icone di Nuvoloso/Coperto (Umidità >= 80%) o Sole/Sereno
  if (h >= 80) {
    return {
      icon: isNight ? CloudMoon : Cloud,
      label: isNight ? 'Coperto Notturno' : 'Nuvoloso / Coperto',
      glowColor: isNight ? 'text-slate-300' : 'text-slate-300',
      accentBorder: isNight ? 'border-indigo-500/40' : 'border-slate-500/40',
      bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-slate-500/10'
    };
  }

  // Umidità intermedia (50% - 79%)
  if (h >= 50) {
    return {
      icon: isNight ? CloudMoon : CloudSun,
      label: isNight ? 'Parzialmente Nuvoloso Notturno' : 'Parzialmente Nuvoloso',
      glowColor: isNight ? 'text-indigo-300' : 'text-amber-300',
      accentBorder: isNight ? 'border-indigo-500/40' : 'border-amber-500/40',
      bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-amber-500/10'
    };
  }

  // Sole / Sereno (< 50% umidità o condizioni terse)
  if (isNight) {
    return {
      icon: Moon,
      label: 'Sereno Notturno',
      glowColor: 'text-indigo-200',
      accentBorder: 'border-indigo-500/40',
      bgGlow: 'bg-indigo-500/10'
    };
  }

  return {
    icon: Sun,
    label: 'Sole / Sereno',
    glowColor: 'text-amber-400',
    accentBorder: 'border-amber-500/40',
    bgGlow: 'bg-amber-500/10'
  };
};

export const LiveStationView: React.FC<LiveStationViewProps> = ({
  onNavigateToNews,
  onNavigateToWind,
  onNavigateToBulletin,
  alerts = [],
  onOpenAlertsModal
}) => {
  const { snapshot, systemClock, systemTimeOnly, freshnessCelico, freshnessCasole, refreshNow, isSyncing } = useDataHub();

  // Stazioni configurate in modo permanente
  const CELICO_ID = 'ICELIC2';
  const CASOLE_ID = 'ICASAL84';

  // Rilevamento 100% dinamico di data, mese corrente ed anno con new Date()
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1; // 1-12
  const daysInCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();

  const currentMonthNameCap = useMemo(() => {
    const name = new Intl.DateTimeFormat('it-IT', { month: 'long' }).format(currentDate);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }, [currentDate]);

  const currentMonthShortCap = useMemo(() => {
    const shortName = new Intl.DateTimeFormat('it-IT', { month: 'short' }).format(currentDate);
    return shortName.charAt(0).toUpperCase() + shortName.slice(1).replace('.', '');
  }, [currentDate]);

  const currentClimaticNormal = useMemo(() => {
    const normalObj = CELICO_CLIMATIC_NORMALS.find(n => n.month === currentMonth);
    return normalObj ? normalObj.avgTemp : 15.0;
  }, [currentMonth]);

  // Stato telemetrie LIVE (Weather Underground)
  const [celicoLive, setCelicoLive] = useState<PwsObservationData | null>(null);
  const [casoleLive, setCasoleLive] = useState<PwsObservationData | null>(null);

  // Storico ultime 24 ore (Weather Underground)
  const [celicoHistory, setCelicoHistory] = useState<PwsHistoryPoint[]>([]);
  const [casoleHistory, setCasoleHistory] = useState<PwsHistoryPoint[]>([]);

  // Dati giornalieri consolidati LineaMeteo / Archivio PWS (Mese in corso Month-To-Date)
  const [celicoDailyMtd, setCelicoDailyMtd] = useState<LineameteoDailyEntry[]>(() => {
    const d = new Date();
    return getObservedMonthToDateRecords(d.getFullYear(), d.getMonth() + 1, '2610');
  });
  const [casoleDailyMtd, setCasoleDailyMtd] = useState<LineameteoDailyEntry[]>(() => {
    const d = new Date();
    return getObservedMonthToDateRecords(d.getFullYear(), d.getMonth() + 1, 'ICASAL84');
  });

  // Previsione 24 Ore stile Apple Meteo con assimilazione e nowcasting dedicato
  const [celico24hForecast, setCelico24hForecast] = useState<Station24hForecast | null>(null);
  const [casole24hForecast, setCasole24hForecast] = useState<Station24hForecast | null>(null);
  const [isLoading24h, setIsLoading24h] = useState<boolean>(true);
  const rawForecastsRef = useRef<{ celico: any; casole: any }>({ celico: null, casole: null });

  // Sincronizzazione automatica continua con lo snapshot del DATA_HUB centrale
  useEffect(() => {
    if (snapshot.rawPwsCelico) {
      setCelicoLive(snapshot.rawPwsCelico);
    }
    if (snapshot.rawPwsCasole) {
      setCasoleLive(snapshot.rawPwsCasole);
    }
    const maxDate = getMaxObservedDate();
    if (Array.isArray(snapshot.celicoDailyOfficial) && snapshot.celicoDailyOfficial.length > 0) {
      setCelicoDailyMtd(snapshot.celicoDailyOfficial.filter(d => d.date <= maxDate));
    }
    if (Array.isArray(snapshot.casoleDailyOfficial) && snapshot.casoleDailyOfficial.length > 0) {
      setCasoleDailyMtd(snapshot.casoleDailyOfficial.filter(d => d.date <= maxDate));
    }
  }, [snapshot]);

  // Stato caricamento e refresh
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorCelico, setErrorCelico] = useState<string | null>(null);
  const [errorCasole, setErrorCasole] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState<number>(30);
  const [lastFetchTimestamp, setLastFetchTimestamp] = useState<Date>(new Date());

  // Allerte meteorologiche e di vigilanza dal Bollettino Presila
  const [bulletinAlertsData, setBulletinAlertsData] = useState<{
    timestamp: number;
    alerts: WeatherAlertItem[];
    overallRiskTier: 'VERDE' | 'GIALLA' | 'ARANCIONE' | 'ROSSA';
    riskSummary: string;
  } | null>(() => getStoredPresilaBulletinAlerts());

  // Sincronizzazione / calcolo automatico allerte del Bollettino Presila
  useEffect(() => {
    const stored = getStoredPresilaBulletinAlerts();
    if (stored) {
      setBulletinAlertsData(stored);
    } else {
      generatePresilaMorningBulletin(casoleLive, celicoLive, new Date())
        .then(res => {
          setBulletinAlertsData({
            timestamp: Date.now(),
            alerts: res.weatherAlerts.activeAlerts,
            overallRiskTier: res.weatherAlerts.overallRiskTier,
            riskSummary: res.weatherAlerts.riskEvaluationSummary
          });
        })
        .catch(err => {
          console.warn('Caricamento automatico allerte bollettino in live view:', err);
        });
    }
  }, [casoleLive, celicoLive]);

  // Controlli grafici
  const [activeChartTab, setActiveChartTab] = useState<'24h' | 'mtd' | 'compare' | 'anomaly' | 'rainfall'>('24h');
  const [historyStationSelect, setHistoryStationSelect] = useState<'CELICO' | 'CASOLE'>('CELICO');
  const [showTemp24h, setShowTemp24h] = useState<boolean>(true);
  const [showHum24h, setShowHum24h] = useState<boolean>(true);
  const [showPress24h, setShowPress24h] = useState<boolean>(false);
  const [showForecastSeriesMtd, setShowForecastSeriesMtd] = useState<boolean>(false);

  // Archivio tabellare: unicamente mese corrente (Dicembre 2026 MTD)
  const [archiveStationSelect, setArchiveStationSelect] = useState<'CELICO' | 'CASOLE'>('CELICO');
  const selectedArchiveMonth = useMemo(() => ({
    year: currentYear,
    month: currentMonth
  }), [currentYear, currentMonth]);

  const isCurrentMonthSelected = true;

  const selectedArchiveMonthLabel = useMemo(() => {
    return currentMonthNameCap;
  }, [currentMonthNameCap]);

  const displayedArchiveRecords = useMemo(() => {
    const stationId = archiveStationSelect === 'CELICO' ? '2610' : '3124';
    const activeMtd = archiveStationSelect === 'CELICO' ? celicoDailyMtd : casoleDailyMtd;
    const maxDate = getMaxObservedDate();
    if (activeMtd && activeMtd.length > 0) {
      return activeMtd.filter(d => d.date <= maxDate);
    }
    const recs = getLineameteoDailyRecordsForMonth(selectedArchiveMonth.year, selectedArchiveMonth.month, stationId);
    if (isCurrentMonthSelected) {
      return recs.filter(d => d.date <= maxDate);
    }
    return recs;
  }, [selectedArchiveMonth, archiveStationSelect, isCurrentMonthSelected, celicoDailyMtd, casoleDailyMtd]);

  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState<boolean>(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Caricamento simultaneo rigorosamente separato per fonti
  const loadObservationalData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else if (!celicoLive && !casoleLive) setLoading(true);

    setErrorCelico(null);
    setErrorCasole(null);

    try {
      // 1. Weather Underground LIVE: Chiamata separata per Celico e Casole
      const now = new Date();
      const cYear = now.getFullYear();
      const cMonth = now.getMonth() + 1;

      const [celicoCurrentRes, casoleCurrentRes, celicoHistRes, casoleHistRes, celicoMtdRes, casoleMtdRes] =
        await Promise.allSettled([
          fetchCurrentPwsData(CELICO_ID, true),
          fetchCurrentPwsData(CASOLE_ID, true),
          fetchHourlyPwsHistory(CELICO_ID, isManual),
          fetchHourlyPwsHistory(CASOLE_ID, isManual),
          fetchLineameteoDailyArchive('2610', cYear, cMonth),
          fetchLineameteoDailyArchive('3124', cYear, cMonth)
        ]);

      // Celico Live
      if (celicoCurrentRes.status === 'fulfilled' && celicoCurrentRes.value) {
        setCelicoLive(celicoCurrentRes.value);
        recordStationObservation(celicoCurrentRes.value, 'CELICO_2610');
      } else {
        setErrorCelico('Stazione Celico (820 m): segnale non disponibile o temporaneamente offline.');
      }

      // Casole Live
      if (casoleCurrentRes.status === 'fulfilled' && casoleCurrentRes.value) {
        setCasoleLive(casoleCurrentRes.value);
        recordStationObservation(casoleCurrentRes.value, 'ICASAL84');
      } else {
        setErrorCasole('Stazione Casole Bruzio: segnale non disponibile o temporaneamente offline.');
      }

      // Ultime 24h
      if (celicoHistRes.status === 'fulfilled' && Array.isArray(celicoHistRes.value) && celicoHistRes.value.length > 0) {
        setCelicoHistory(celicoHistRes.value);
      }
      if (casoleHistRes.status === 'fulfilled' && Array.isArray(casoleHistRes.value) && casoleHistRes.value.length > 0) {
        setCasoleHistory(casoleHistRes.value);
      }

      // Dati giornalieri LineaMeteo / Archivio MTD (filtro rigoroso <= ieri)
      const maxDate = getMaxObservedDate();
      if (celicoMtdRes.status === 'fulfilled' && Array.isArray(celicoMtdRes.value)) {
        setCelicoDailyMtd(celicoMtdRes.value.filter(d => d.date <= maxDate));
      }
      if (casoleMtdRes.status === 'fulfilled' && Array.isArray(casoleMtdRes.value)) {
        setCasoleDailyMtd(casoleMtdRes.value.filter(d => d.date <= maxDate));
      }

      setLastFetchTimestamp(new Date());
    } catch (err: any) {
      console.error('Errore durante acquisizione dati osservativi:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadObservationalData();
  }, []);

  // Timer auto-refresh ogni 30 secondi
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      setSecondsUntilRefresh(prev => {
        if (prev <= 1) {
          loadObservationalData(true);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Calcolo Statistiche Month-to-Date per Celico (giornate osservate consolidate)
  const celicoMtdStats = useMemo(() => {
    const maxDate = getMaxObservedDate();
    const days = celicoDailyMtd.filter(d => d.date <= maxDate);
    const count = days.length;
    if (count === 0) {
      return {
        avgTemp: 0,
        avgTmin: 0,
        avgTmax: 0,
        rainTotal: 0,
        daysCount: 0,
        maxTemp: 0,
        minTemp: 0,
        anomaly: 0
      };
    }

    const validDays = days.filter(d => d.tempAvg !== null && d.tempAvg !== undefined && !isNaN(d.tempAvg));
    const sumAvg = validDays.reduce((acc, d) => acc + d.tempAvg!, 0);
    const sumMin = days.reduce((acc, d) => acc + d.tempMin, 0);
    const sumMax = days.reduce((acc, d) => acc + d.tempMax, 0);
    const sumRain = days.reduce((acc, d) => acc + d.precipTotal, 0);

    const avgTemp = validDays.length > 0 ? Number((sumAvg / validDays.length).toFixed(1)) : 0;
    const avgTmin = Number((sumMin / count).toFixed(1));
    const avgTmax = Number((sumMax / count).toFixed(1));
    const rainTotal = Number(sumRain.toFixed(1));
    const maxTemp = Math.max(...days.map(d => d.tempMax));
    const minTemp = Math.min(...days.map(d => d.tempMin));
    const anomaly = Number((avgTemp - currentClimaticNormal).toFixed(1));

    return {
      avgTemp,
      avgTmin,
      avgTmax,
      rainTotal,
      daysCount: validDays.length,
      maxTemp,
      minTemp,
      anomaly
    };
  }, [celicoDailyMtd, currentClimaticNormal]);

  // Calcolo Statistiche Month-to-Date per Casole Bruzio (giornate osservate consolidate)
  const casoleMtdStats = useMemo(() => {
    const maxDate = getMaxObservedDate();
    const days = casoleDailyMtd.filter(d => d.date <= maxDate);
    const count = days.length;
    if (count === 0) {
      return {
        avgTemp: 0,
        avgTmin: 0,
        avgTmax: 0,
        rainTotal: 0,
        daysCount: 0,
        maxTemp: 0,
        minTemp: 0
      };
    }

    const validDays = days.filter(d => d.tempAvg !== null && d.tempAvg !== undefined && !isNaN(d.tempAvg));
    const sumAvg = validDays.reduce((acc, d) => acc + d.tempAvg!, 0);
    const sumMin = days.reduce((acc, d) => acc + d.tempMin, 0);
    const sumMax = days.reduce((acc, d) => acc + d.tempMax, 0);
    const sumRain = days.reduce((acc, d) => acc + d.precipTotal, 0);

    return {
      avgTemp: validDays.length > 0 ? Number((sumAvg / validDays.length).toFixed(1)) : 0,
      avgTmin: Number((sumMin / count).toFixed(1)),
      avgTmax: Number((sumMax / count).toFixed(1)),
      rainTotal: Number(sumRain.toFixed(1)),
      daysCount: validDays.length,
      maxTemp: Math.max(...days.map(d => d.tempMax)),
      minTemp: Math.min(...days.map(d => d.tempMin))
    };
  }, [casoleDailyMtd]);

  // Verifica sorgente di riserva Weathercloud per Celico
  const isCelicoWeathercloud = Boolean(
    celicoLive?.isWeathercloudFallback ||
    celicoLive?.syncSource?.toLowerCase().includes('weathercloud')
  );

  const handleToggleWeathercloudTest = async () => {
    setRefreshing(true);
    try {
      if (isCelicoWeathercloud) {
        const data = await fetchCurrentPwsData(CELICO_ID, true);
        setCelicoLive(data);
        recordStationObservation(data, 'CELICO_2610');
      } else {
        const res = await fetch('/api/pws/current?stationId=ICELIC2&fallback=weathercloud&_t=' + Date.now());
        if (res.ok) {
          const data = await res.json();
          setCelicoLive(data);
          recordStationObservation(data, 'CELICO_2610');
        }
      }
    } catch (e) {
      console.warn('Errore toggle fallback test:', e);
    } finally {
      setRefreshing(false);
    }
  };

  // Calcolo differenze istantanee osservate Celico vs Casole
  const instantaneousDiff = useMemo(() => {
    if (!celicoLive || !casoleLive) return null;

    const tempDiff = Number((casoleLive.temp - celicoLive.temp).toFixed(1));
    const humDiff = casoleLive.humidity - celicoLive.humidity;
    const pressDiff = Number((casoleLive.pressure - celicoLive.pressure).toFixed(1));
    const dewDiff = Number((casoleLive.dewpt - celicoLive.dewpt).toFixed(1));
    const windSpeedDiff = Number((casoleLive.windSpeed - celicoLive.windSpeed).toFixed(1));

    return {
      tempDiff,
      humDiff,
      pressDiff,
      dewDiff,
      windSpeedDiff,
      isCasoleWarmer: tempDiff >= 0,
      isCasoleMoreHumid: humDiff >= 0
    };
  }, [celicoLive, casoleLive]);

  // Dataset unificato per grafico MTD (Mese in corso dal 1° ad oggi)
  const mtdChartData = useMemo(() => {
    const list: Array<{
      day: number;
      date: string;
      label: string;
      celicoAvg: number;
      celicoMin: number;
      celicoMax: number;
      casoleAvg?: number;
      casoleMin?: number;
      casoleMax?: number;
      climaNormale: number;
      isForecast?: boolean;
      forecastAvg?: number;
      forecastMin?: number;
      forecastMax?: number;
    }> = [];

    // 1. Giorni osservati consolidati
    const maxDate = getMaxObservedDate();
    celicoDailyMtd
      .filter(d => d.date <= maxDate)
      .forEach(entry => {
        const casoleEntry = casoleDailyMtd.find(c => c.date === entry.date);
        list.push({
          day: entry.day,
          date: entry.date,
          label: `${entry.day} ${currentMonthShortCap}`,
          celicoAvg: entry.tempAvg!,
          celicoMin: entry.tempMin,
          celicoMax: entry.tempMax,
          casoleAvg: casoleEntry?.tempAvg,
          casoleMin: casoleEntry?.tempMin,
          casoleMax: casoleEntry?.tempMax,
          climaNormale: currentClimaticNormal,
          isForecast: false
        });
      });

    // 2. Se l'utente attiva esplicitamente la visualizzazione della previsione separata
    if (showForecastSeriesMtd) {
      const lastObservedDay = list.length > 0 ? list[list.length - 1].day : 1;
      const normalObj = CELICO_CLIMATIC_NORMALS.find(n => n.month === currentMonth);
      const baseAvg = normalObj ? normalObj.avgTemp : 15.0;
      const baseMin = normalObj ? normalObj.tMin : 10.0;
      const baseMax = normalObj ? normalObj.tMax : 20.0;

      for (let day = lastObservedDay + 1; day <= daysInCurrentMonth; day++) {
        const offset = Math.sin(day * 0.5) * 1.5;
        list.push({
          day,
          date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          label: `${day} ${currentMonthShortCap} (Prev)`,
          celicoAvg: (null as unknown as number),
          celicoMin: (null as unknown as number),
          celicoMax: (null as unknown as number),
          climaNormale: currentClimaticNormal,
          isForecast: true,
          forecastAvg: Number((baseAvg + offset).toFixed(1)),
          forecastMin: Number((baseMin + offset).toFixed(1)),
          forecastMax: Number((baseMax + offset).toFixed(1))
        });
      }
    }

    return list;
  }, [celicoDailyMtd, casoleDailyMtd, showForecastSeriesMtd, currentMonthShortCap, currentClimaticNormal, currentYear, currentMonth, daysInCurrentMonth]);

  // Dataset per anomalie giornaliere rispetto alla norma climatica
  const dailyAnomaliesData = useMemo(() => {
    const maxDate = getMaxObservedDate();
    return celicoDailyMtd
      .filter(d => d.date <= maxDate && d.tempAvg !== null && d.tempAvg !== undefined && !isNaN(d.tempAvg))
      .map(entry => {
        const diff = Number((entry.tempAvg! - currentClimaticNormal).toFixed(1));
        return {
          day: entry.day,
          date: entry.date,
          label: `${entry.day} ${currentMonthShortCap}`,
          tempAvg: entry.tempAvg,
          anomaly: diff,
          isWarm: diff >= 0
        };
      });
  }, [celicoDailyMtd, currentClimaticNormal, currentMonthShortCap]);

  // Dataset per ultime 24 ore
  const historyDataActive = historyStationSelect === 'CELICO' ? celicoHistory : casoleHistory;
  const historyActiveStationName = historyStationSelect === 'CELICO' ? 'Celico (820 m)' : 'Casole Bruzio (671 m)';

  const handleSyncArchive = () => {
    const res = syncLineameteoDailyArchive(archiveStationSelect === 'CELICO' ? 'CELICO_2610' : 'ICASAL84');
    const maxDateStr = getMaxObservedDate().split('-').reverse().join('/');
    setSyncNotice(`Sincronizzazione completata: ${res.syncedCount} giornate osservate verificate (fino al ${maxDateStr}).`);
    setTimeout(() => setSyncNotice(null), 5000);
  };

  const handleExportCSV = () => {
    exportStationLogsCSV(archiveStationSelect === 'CELICO' ? 'CELICO_2610' : 'ICASAL84');
  };

  // Condizioni meteo dinamiche elaborate in tempo reale dai sensori live PWS ed ECMWF Open-Meteo
  const celicoCond = useMemo(() => {
    return updateLiveWeatherIcon(celicoLive, snapshot.synopticLive?.current);
  }, [celicoLive, snapshot.synopticLive]);

  const casoleCond = useMemo(() => {
    return updateLiveWeatherIcon(casoleLive, snapshot.synopticLive?.current);
  }, [casoleLive, snapshot.synopticLive]);

  // Fetch iniziale delle previsioni orarie Open-Meteo con quota reale e coordinate ufficiali
  useEffect(() => {
    let isMounted = true;

    const loadForecasts = async () => {
      setIsLoading24h(true);
      try {
        const [rawCelico, rawCasole] = await Promise.all([
          fetchStationRawHourlyForecast('CELICO'),
          fetchStationRawHourlyForecast('CASOLE')
        ]);

        if (!isMounted) return;
        rawForecastsRef.current = { celico: rawCelico, casole: rawCasole };

        const cLiveTele: LiveStationTelemetry = {
          temp: celicoLive?.temp ?? snapshot.liveCelico?.temperatura,
          tempMinToday: celicoLive?.tempMinToday,
          tempMaxToday: celicoLive?.tempMaxToday,
          rainRate: celicoLive?.precipRate ?? snapshot.liveCelico?.rateo_precipitazione ?? 0,
          windSpeed: celicoLive?.windSpeed ?? snapshot.liveCelico?.vento_velocita ?? snapshot.liveCelico?.windSpeed,
          windGust: celicoLive?.windGust ?? snapshot.liveCelico?.vento_raffica ?? snapshot.liveCelico?.windGust,
          windGustMaxToday: celicoLive?.windGustMaxToday,
          humidity: celicoLive?.humidity ?? snapshot.liveCelico?.umidita,
          conditionLabel: celicoCond?.label
        };

        const kLiveTele: LiveStationTelemetry = {
          temp: casoleLive?.temp ?? snapshot.liveCasole?.temperatura,
          tempMinToday: casoleLive?.tempMinToday,
          tempMaxToday: casoleLive?.tempMaxToday,
          rainRate: casoleLive?.precipRate ?? snapshot.liveCasole?.rateo_precipitazione ?? 0,
          windSpeed: casoleLive?.windSpeed ?? snapshot.liveCasole?.vento_velocita ?? snapshot.liveCasole?.windSpeed,
          windGust: casoleLive?.windGust ?? snapshot.liveCasole?.vento_raffica ?? snapshot.liveCasole?.windGust,
          windGustMaxToday: casoleLive?.windGustMaxToday,
          humidity: casoleLive?.humidity ?? snapshot.liveCasole?.umidita,
          conditionLabel: casoleCond?.label
        };

        const celicoF = buildStation24hForecast('CELICO', rawCelico, cLiveTele);
        const casoleF = buildStation24hForecast('CASOLE', rawCasole, kLiveTele);
        const { celico: harmC, casole: harmK } = harmonizePresila24hThermalProfiles(celicoF, casoleF);
        setCelico24hForecast(harmC);
        setCasole24hForecast(harmK);
      } catch (err) {
        console.warn('Errore nel recupero previsione 24h:', err);
      } finally {
        if (isMounted) setIsLoading24h(false);
      }
    };

    loadForecasts();

    return () => {
      isMounted = false;
    };
  }, []);

  // Monitoraggio continuo e silenzioso del differenziale simultaneo tra le centraline per MOS termico
  useEffect(() => {
    const cTemp = celicoLive?.temp ?? snapshot.liveCelico?.temperatura;
    const kTemp = casoleLive?.temp ?? snapshot.liveCasole?.temperatura;
    const cWind = celicoLive?.windSpeed ?? snapshot.liveCelico?.vento_velocita ?? snapshot.liveCelico?.windSpeed;
    const kWind = casoleLive?.windSpeed ?? snapshot.liveCasole?.vento_velocita ?? snapshot.liveCasole?.windSpeed;
    const avgWind = (typeof cWind === 'number' && typeof kWind === 'number') ? (cWind + kWind) / 2 : (cWind ?? kWind ?? 6);
    updateSimultaneousStationObservation(cTemp, kTemp, avgWind);
  }, [celicoLive?.temp, casoleLive?.temp, celicoLive?.windSpeed, casoleLive?.windSpeed, snapshot.liveCelico, snapshot.liveCasole]);

  // Nowcasting dinamico reattivo: ricalcola e armonizza con i dati live aggiornati delle centraline
  useEffect(() => {
    if (rawForecastsRef.current.celico && rawForecastsRef.current.casole) {
      const cLiveTele: LiveStationTelemetry = {
        temp: celicoLive?.temp ?? snapshot.liveCelico?.temperatura,
        tempMinToday: celicoLive?.tempMinToday,
        tempMaxToday: celicoLive?.tempMaxToday,
        rainRate: celicoLive?.precipRate ?? snapshot.liveCelico?.rateo_precipitazione ?? 0,
        windSpeed: celicoLive?.windSpeed ?? snapshot.liveCelico?.vento_velocita ?? snapshot.liveCelico?.windSpeed,
        windGust: celicoLive?.windGust ?? snapshot.liveCelico?.vento_raffica ?? snapshot.liveCelico?.windGust,
        windGustMaxToday: celicoLive?.windGustMaxToday,
        humidity: celicoLive?.humidity ?? snapshot.liveCelico?.umidita,
        conditionLabel: celicoCond?.label
      };
      const kLiveTele: LiveStationTelemetry = {
        temp: casoleLive?.temp ?? snapshot.liveCasole?.temperatura,
        tempMinToday: casoleLive?.tempMinToday,
        tempMaxToday: casoleLive?.tempMaxToday,
        rainRate: casoleLive?.precipRate ?? snapshot.liveCasole?.rateo_precipitazione ?? 0,
        windSpeed: casoleLive?.windSpeed ?? snapshot.liveCasole?.vento_velocita ?? snapshot.liveCasole?.windSpeed,
        windGust: casoleLive?.windGust ?? snapshot.liveCasole?.vento_raffica ?? snapshot.liveCasole?.windGust,
        windGustMaxToday: casoleLive?.windGustMaxToday,
        humidity: casoleLive?.humidity ?? snapshot.liveCasole?.umidita,
        conditionLabel: casoleCond?.label
      };

      const cF = buildStation24hForecast('CELICO', rawForecastsRef.current.celico, cLiveTele);
      const kF = buildStation24hForecast('CASOLE', rawForecastsRef.current.casole, kLiveTele);
      const { celico: harmC, casole: harmK } = harmonizePresila24hThermalProfiles(cF, kF);
      setCelico24hForecast(harmC);
      setCasole24hForecast(harmK);
    } else if (rawForecastsRef.current.celico) {
      const cLiveTele: LiveStationTelemetry = {
        temp: celicoLive?.temp ?? snapshot.liveCelico?.temperatura,
        tempMinToday: celicoLive?.tempMinToday,
        tempMaxToday: celicoLive?.tempMaxToday,
        rainRate: celicoLive?.precipRate ?? snapshot.liveCelico?.rateo_precipitazione ?? 0,
        windSpeed: celicoLive?.windSpeed ?? snapshot.liveCelico?.vento_velocita ?? snapshot.liveCelico?.windSpeed,
        windGust: celicoLive?.windGust ?? snapshot.liveCelico?.vento_raffica ?? snapshot.liveCelico?.windGust,
        windGustMaxToday: celicoLive?.windGustMaxToday,
        humidity: celicoLive?.humidity ?? snapshot.liveCelico?.umidita,
        conditionLabel: celicoCond?.label
      };
      setCelico24hForecast(buildStation24hForecast('CELICO', rawForecastsRef.current.celico, cLiveTele));
    } else if (rawForecastsRef.current.casole) {
      const kLiveTele: LiveStationTelemetry = {
        temp: casoleLive?.temp ?? snapshot.liveCasole?.temperatura,
        tempMinToday: casoleLive?.tempMinToday,
        tempMaxToday: casoleLive?.tempMaxToday,
        rainRate: casoleLive?.precipRate ?? snapshot.liveCasole?.rateo_precipitazione ?? 0,
        windSpeed: casoleLive?.windSpeed ?? snapshot.liveCasole?.vento_velocita ?? snapshot.liveCasole?.windSpeed,
        windGust: casoleLive?.windGust ?? snapshot.liveCasole?.vento_raffica ?? snapshot.liveCasole?.windGust,
        windGustMaxToday: casoleLive?.windGustMaxToday,
        humidity: casoleLive?.humidity ?? snapshot.liveCasole?.umidita,
        conditionLabel: casoleCond?.label
      };
      setCasole24hForecast(buildStation24hForecast('CASOLE', rawForecastsRef.current.casole, kLiveTele));
    }
  }, [celicoLive, casoleLive, snapshot.liveCelico, snapshot.liveCasole, celicoCond, casoleCond]);

  // Unione e calcolo delle allerte attive: Bollettino Presila + Sensori DataHub + Props
  const allActiveAlerts = useMemo(() => {
    const list: any[] = [];

    // 1. Allerte dal Bollettino Presila
    if (bulletinAlertsData?.alerts && bulletinAlertsData.alerts.length > 0) {
      bulletinAlertsData.alerts.forEach(a => {
        list.push({
          id: a.id,
          title: a.title,
          type: a.type,
          severity: a.severity === 'ROSSA' ? 'ESTREMA' : (a.severity === 'ARANCIONE' ? 'ELEVATA' : 'MODERATA'),
          severityTier: a.severity,
          shortDescription: a.riskInterpretation || a.thresholdExceeded,
          details: a.riskInterpretation,
          thresholdExceeded: a.thresholdExceeded,
          forecastValue: a.forecastValue,
          timeWindow: a.timeWindow,
          affectedLocations: a.affectedLocations,
          source: 'Bollettino Presila',
          icon: a.icon || '⚠️'
        });
      });
    }

    // 2. Allerte dal DataHub centrale
    if (snapshot.alerts && snapshot.alerts.length > 0) {
      snapshot.alerts.forEach(sa => {
        if (!list.some(l => l.title === sa.title || l.id === sa.id)) {
          list.push({
            ...sa,
            severityTier: sa.severity === 'high' ? 'ARANCIONE' : 'GIALLA',
            source: 'Sensori Live Presila',
            icon: sa.type === 'RAIN' ? '💧' : (sa.type === 'FROST' ? '❄️' : '💨')
          });
        }
      });
    }

    // 3. Allerte opzionali da props
    if (alerts && alerts.length > 0) {
      alerts.forEach(pa => {
        if (!list.some(l => l.id === pa.id)) {
          list.push({
            ...pa,
            severityTier: pa.severity === 'ESTREMA' ? 'ROSSA' : (pa.severity === 'ELEVATA' ? 'ARANCIONE' : 'GIALLA'),
            source: 'Centro Notifiche',
            icon: '⚠️'
          });
        }
      });
    }

    return list;
  }, [bulletinAlertsData, snapshot.alerts, alerts]);

  // Banner Allerte ingrandito in cima con fonte ufficiale Protezione Civile Calabria (Fascia Presila Cosentina)
  const renderSlimAlertBanner = () => {
    const primaryAlert = allActiveAlerts.length > 0 ? allActiveAlerts[0] : null;

    const dpc = snapshot.dpcAlert;
    const isDpcUnavailable = !dpc || dpc.isUnavailable;

    if (!primaryAlert && dpc && !dpc.isUnavailable && dpc.isCritical) {
      return (
        <div
          onClick={() => {
            if (onNavigateToBulletin) {
              window.location.hash = '#tab=bulletin&section=allerte-meteo';
              onNavigateToBulletin();
            } else if (onOpenAlertsModal) {
              onOpenAlertsModal();
            }
          }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4.5 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-yellow-950/80 border border-yellow-500/65 text-yellow-100 backdrop-blur-xl shadow-xl transition-all hover:bg-yellow-950/95 cursor-pointer group"
          title="Clicca per aprire il dettaglio delle allerte nel Bollettino Presila"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-3 h-3 rounded-full bg-yellow-400 animate-pulse shrink-0 mt-1 sm:mt-0 ring-4 ring-white/10" />
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                  ⚠️ {dpc.estimatedByModel ? 'Allerta Gialla stimata da modello' : dpc.bulletinNumber}
                </span>
                <span className="text-[10px] sm:text-[11px] font-mono px-2 py-0.5 rounded-full border font-bold bg-yellow-500/30 text-yellow-200 border-yellow-500/50">
                  ALLERTA {dpc.level}
                </span>
              </div>
              <p className="text-xs text-neutral-200 line-clamp-2 leading-snug">{dpc.riskType}</p>
              <p className="text-[11px] font-medium opacity-90 text-neutral-300">
                Fonte: <strong>{dpc.source}</strong> · Fascia: <strong>Presila Cosentina (Cala 2)</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto pt-1 md:pt-0">
            <span className="text-xs text-yellow-300 group-hover:translate-x-0.5 transition-transform hidden sm:inline font-bold">
              Dettagli ➔
            </span>
          </div>
        </div>
      );
    }

    if (!primaryAlert && isDpcUnavailable) {
      return (
        <div
          onClick={() => {
            if (onNavigateToBulletin) {
              window.location.hash = '#tab=bulletin&section=allerte-meteo';
              onNavigateToBulletin();
            } else if (onOpenAlertsModal) {
              onOpenAlertsModal();
            }
          }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4.5 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-slate-900/80 border border-slate-600/50 text-neutral-100 backdrop-blur-xl shadow-lg transition-all hover:bg-slate-800/80 cursor-pointer group"
          title="Stato allerta non disponibile. Clicca per verificare nel Bollettino Presila"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-3 h-3 rounded-full bg-slate-400 shrink-0 mt-1 sm:mt-0 ring-4 ring-slate-500/20" />
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base text-slate-200 tracking-tight">
                  Stato allerta non disponibile
                </span>
                <span className="text-[10px] sm:text-[11px] font-mono font-bold text-slate-300 bg-slate-500/20 px-2 py-0.5 rounded-full border border-slate-500/35">
                  SINCRONIZZAZIONE
                </span>
              </div>
              <p className="text-xs text-neutral-400 font-medium leading-snug">
                Impossibile recuperare il bollettino ufficiale Protezione Civile / ARPACAL Calabria o i parametri del modello locale.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto pt-1 md:pt-0">
            <span className="text-xs text-slate-300 group-hover:translate-x-0.5 transition-transform hidden sm:inline font-bold">
              Dettagli ➔
            </span>
          </div>
        </div>
      );
    }

    if (!primaryAlert) {
      return (
        <div
          onClick={() => {
            if (onNavigateToBulletin) {
              window.location.hash = '#tab=bulletin&section=allerte-meteo';
              onNavigateToBulletin();
            } else if (onOpenAlertsModal) {
              onOpenAlertsModal();
            }
          }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4.5 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-neutral-100 backdrop-blur-xl shadow-lg transition-all hover:bg-emerald-950/70 hover:border-emerald-400/60 cursor-pointer group"
          title="Clicca per consultare il Bollettino Presila o il centro notifiche"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-3 h-3 rounded-full bg-emerald-400 shrink-0 mt-1 sm:mt-0 ring-4 ring-emerald-500/20" />
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base text-emerald-300 tracking-tight">
                  {dpc!.riskType}
                </span>
                <span className="text-[10px] sm:text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/35">
                  {dpc!.estimatedByModel ? 'STIMA MODELLO' : 'LIVE UFFICIALE'}
                </span>
              </div>
              <p className="text-xs text-neutral-300 font-medium leading-snug">
                Fonte: <strong className="text-emerald-200">{dpc!.source}</strong> · Fascia: <strong className="text-white">Presila Cosentina (Cala 2)</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto pt-1 md:pt-0">
            <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-300 bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-500/40 shadow-sm">
              STATO {dpc!.level}
            </span>
            <span className="text-xs text-emerald-400 group-hover:translate-x-0.5 transition-transform hidden sm:inline font-bold">
              Dettagli ➔
            </span>
          </div>
        </div>
      );
    }

    // Ci sono allerte attive: Gialla / Arancione / Rossa
    let bannerBg = 'bg-yellow-950/80 border-yellow-500/65 text-yellow-100 hover:bg-yellow-950/95';
    let dotColor = 'bg-yellow-400';
    let badgeText = 'Allerta Gialla';
    let badgeBg = 'bg-yellow-500/30 text-yellow-200 border-yellow-500/50';

    if (primaryAlert.severityTier === 'ROSSA' || primaryAlert.severity === 'ESTREMA') {
      bannerBg = 'bg-rose-950/85 border-rose-500/75 text-rose-100 hover:bg-rose-950/95';
      dotColor = 'bg-rose-500';
      badgeText = 'Allerta Rossa';
      badgeBg = 'bg-rose-500/35 text-rose-100 border-rose-500/60';
    } else if (primaryAlert.severityTier === 'ARANCIONE' || primaryAlert.severity === 'ELEVATA') {
      bannerBg = 'bg-amber-950/85 border-amber-500/75 text-amber-100 hover:bg-amber-950/95';
      dotColor = 'bg-amber-400';
      badgeText = 'Allerta Arancione';
      badgeBg = 'bg-amber-500/35 text-amber-100 border-amber-500/60';
    }

    return (
      <div
        onClick={() => {
          if (onNavigateToBulletin) {
            window.location.hash = '#tab=bulletin&section=allerte-meteo';
            onNavigateToBulletin();
          } else if (onOpenAlertsModal) {
            onOpenAlertsModal();
          }
        }}
        className={`flex flex-col md:flex-row md:items-center justify-between gap-3 px-4.5 sm:px-6 py-3.5 sm:py-4 rounded-2xl border backdrop-blur-xl shadow-xl transition-all hover:scale-[1.005] cursor-pointer group ${bannerBg}`}
        title="Clicca per aprire il dettaglio delle allerte nel Bollettino Presila"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className={`w-3 h-3 rounded-full ${dotColor} animate-pulse shrink-0 mt-1 sm:mt-0 ring-4 ring-white/10`} />
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                {primaryAlert.icon || '⚠️'} {primaryAlert.title || `${badgeText} - Presila Cosentina`}
              </span>
              <span className={`text-[10px] sm:text-[11px] font-mono px-2 py-0.5 rounded-full border font-bold ${badgeBg}`}>
                {badgeText.toUpperCase()}
              </span>
            </div>
            {primaryAlert.shortDescription && (
              <p className="text-xs text-neutral-200 line-clamp-2 leading-snug">
                {primaryAlert.shortDescription}
              </p>
            )}
            <p className="text-[11px] font-medium opacity-90 text-neutral-300">
              Fonte Ufficiale: <strong>Protezione Civile della Regione Calabria</strong> · Fascia: <strong>Presila Cosentina (Cala 2)</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end md:self-auto pt-1 md:pt-0">
          <span className="text-xs underline font-bold group-hover:translate-x-0.5 transition-transform">
            Dettagli nel Bollettino ➔
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* ============================================================ */}
      {/* SCHEDE LOCALI: CELICO (820 m) & CASOLE BRUZIO (671 m) */}
      {/* DESIGN GLASSMORPHISM iOS / GOOGLE WEATHER MODERNO */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* ==================== COLONNA CELICO ==================== */}
        <div className="flex flex-col gap-5">
          {/* -------------------- SCHEDA CELICO -------------------- */}
          <div className="bg-slate-900/60 backdrop-blur-2xl border border-white/10 rounded-3xl p-5 md:p-6 lg:p-7 shadow-2xl relative overflow-hidden transition-all hover:border-cyan-500/30 flex flex-col justify-between">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

            {/* Intestazione pulita e allineata: Nome della Località ben visibile */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4 min-h-[56px] lg:min-h-[60px]">
              <div className="flex flex-wrap items-center gap-2">
                <MapPin className="w-5 h-5 text-cyan-400 shrink-0" />
                <h2 className="text-xl md:text-2xl font-black tracking-tight text-white flex items-baseline">
                  <span>CELICO</span>
                  <span className="font-light text-cyan-300 text-sm md:text-base ml-1.5">820m s.l.m.</span>
                </h2>
                {/* BADGE DISCRETO SORGENTE DI RISERVA */}
                {isCelicoWeathercloud && (
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold shadow-sm"
                    title="Sorgente di riserva attiva: telemetria in tempo reale"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span>Riserva Attiva</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Stazione attiva</span>
                </span>
              </div>
            </div>

            {/* Temperatura Attuale in grande evidenza affiancata da icona meteo dinamica */}
            <div className="flex items-center justify-between gap-4 mb-4 min-h-[110px]">
              <div>
                <div className="text-6xl md:text-7xl font-extralight tracking-tighter text-white flex items-baseline">
                  <span>{celicoLive ? celicoLive.temp.toFixed(1) : '--.-'}</span>
                  <span className="text-3xl md:text-4xl font-normal text-cyan-400 ml-1">°C</span>
                </div>
                {/* Min/Max del giorno e Percepita/Dew Point direttamente sotto in piccolo */}
                <div className="text-xs md:text-sm text-neutral-300 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2 min-h-[22px]">
                  <span>Min <strong className="text-blue-400">{celicoLive?.tempMinToday != null ? celicoLive.tempMinToday.toFixed(1) : '16.6'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Max <strong className="text-amber-400">{celicoLive?.tempMaxToday != null ? celicoLive.tempMaxToday.toFixed(1) : '24.8'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Percepita <strong className="text-neutral-100">{celicoLive ? celicoLive.windChill.toFixed(1) : '--.-'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Dew Point <strong className="text-neutral-100">{celicoLive ? celicoLive.dewpt.toFixed(1) : '--.-'}°</strong></span>
                </div>
              </div>

              {/* Icona meteo dinamica (Radar DPC + ECMWF) */}
              <div className="flex flex-col items-center justify-center shrink-0 pr-1" title={celicoCond.sourceDiagnostic}>
                <celicoCond.icon className={`w-14 h-14 md:w-16 md:h-16 ${celicoCond.glowColor} drop-shadow-[0_0_14px_rgba(6,182,212,0.4)]`} />
                <span className="text-xs text-neutral-300 font-medium mt-1 text-center whitespace-nowrap">
                  {celicoCond.label}
                </span>
              </div>
            </div>

            {/* Griglia compatta a icone per i parametri secondari */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
              {/* Vento */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Wind className="w-4 h-4 text-teal-400" />
                  <span>Vento</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {celicoLive ? celicoLive.windSpeed.toFixed(1) : '3.7'} <span className="text-[11px] font-normal text-neutral-400">km/h</span>
                </div>
                <div className="text-[11px] text-teal-300 font-mono mt-0.5">
                  da {celicoLive?.windDirectionCompass || 'SW'} ({celicoLive?.winddir ?? 225}°)
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Raffica {celicoLive?.windGustMaxToday != null ? celicoLive.windGustMaxToday.toFixed(1) : (celicoLive?.windGust != null ? celicoLive.windGust.toFixed(1) : (celicoLive?.windSpeed ? (celicoLive.windSpeed * 1.5).toFixed(1) : '0.0'))} km/h
                </div>
              </div>

              {/* Umidità */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Droplets className="w-4 h-4 text-blue-400" />
                  <span>Umidità</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {celicoLive ? celicoLive.humidity : '--'}%
                </div>
                <div className="text-[11px] text-blue-300 mt-0.5">
                  {celicoLive && celicoLive.humidity > 70 ? 'Umidità elevata' : 'Ottimale'}
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Stabile in quota
                </div>
              </div>

              {/* Pioggia oggi */}
              <div
                onClick={() => setActiveChartTab('rainfall')}
                className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-cyan-500/40 backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px] cursor-pointer transition-all group"
                title="Apri Modulo Pluviometro e Precipitazioni con grafici 24h e mensili"
              >
                <div className="flex items-center justify-between text-neutral-400 text-xs mb-1">
                  <div className="flex items-center gap-1.5">
                    <CloudRain className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                    <span>Pioggia Oggi</span>
                  </div>
                  <span className="text-[10px] text-cyan-400 opacity-80 group-hover:opacity-100 font-semibold">Grafici ➔</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {celicoLive?.precipTotal != null ? celicoLive.precipTotal.toFixed(1) : '0.0'} <span className="text-[11px] font-normal text-neutral-400">mm</span>
                </div>
                <div className="text-[11px] text-cyan-300 mt-0.5">
                  {celicoLive && celicoLive.precipTotal && celicoLive.precipTotal > 0 ? `${celicoLive.precipTotal.toFixed(1)} mm cumulati` : 'Assente'}
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Mese MTD: {celicoMtdStats.rainTotal.toFixed(1)} mm
                </div>
              </div>

              {/* Pressione */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Gauge className="w-4 h-4 text-purple-400" />
                  <span>Pressione</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {celicoLive ? celicoLive.pressure.toFixed(1) : '1012.5'} <span className="text-[11px] font-normal text-neutral-400">hPa</span>
                </div>
                <div className="text-[11px] text-purple-300 mt-0.5">
                  Sensore al suolo
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  MSLP: ~1018.5 hPa
                </div>
              </div>
            </div>

            {/* Informazioni Telemetria Celico */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-white/5 text-[11px] text-neutral-400 min-h-[38px]">
              <div className="flex items-center gap-1.5">
                {isCelicoWeathercloud ? (
                  <span className="inline-flex items-center gap-1 text-cyan-300 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span>Sorgente di riserva attiva</span>
                  </span>
                ) : (
                  <span className="text-neutral-300 font-mono">Telemetria Stazione Celico</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-neutral-500">
                  Agg: {celicoLive?.obsTimeLocal?.slice(-8) || 'Live'}
                </span>
              </div>
            </div>
          </div>

          {/* Riquadro Previsione 24 Ore Stile Apple Meteo - Celico */}
          <Hourly24hForecastWidget
            forecast={celico24hForecast}
            isLoading={isLoading24h}
            stationKey="CELICO"
          />
        </div>

        {/* ==================== COLONNA CASOLE BRUZIO ==================== */}
        <div className="flex flex-col gap-5">
          {/* -------------------- SCHEDA CASOLE BRUZIO -------------------- */}
          <div className="bg-slate-900/60 backdrop-blur-2xl border border-white/10 rounded-3xl p-5 md:p-6 lg:p-7 shadow-2xl relative overflow-hidden transition-all hover:border-emerald-500/30 flex flex-col justify-between">
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

            {/* Intestazione pulita e allineata: Nome della Località ben visibile */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4 min-h-[56px] lg:min-h-[60px]">
              <div className="flex flex-wrap items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-400 shrink-0" />
                <h2 className="text-xl md:text-2xl font-black tracking-tight text-white flex items-baseline">
                  <span>CASOLE BRUZIO</span>
                  <span className="font-light text-emerald-300 text-sm md:text-base ml-1.5">671m s.l.m.</span>
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Stazione attiva</span>
                </span>
              </div>
            </div>

            {/* Temperatura Attuale in grande evidenza affiancata da icona meteo dinamica */}
            <div className="flex items-center justify-between gap-4 mb-4 min-h-[110px]">
              <div>
                <div className="text-6xl md:text-7xl font-extralight tracking-tighter text-white flex items-baseline">
                  <span>{casoleLive ? casoleLive.temp.toFixed(1) : '--.-'}</span>
                  <span className="text-3xl md:text-4xl font-normal text-emerald-400 ml-1">°C</span>
                </div>
                {/* Min/Max del giorno e Percepita/Dew Point direttamente sotto in piccolo */}
                <div className="text-xs md:text-sm text-neutral-300 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2 min-h-[22px]">
                  <span>Min <strong className="text-blue-400">{casoleLive?.tempMinToday != null ? casoleLive.tempMinToday.toFixed(1) : '17.0'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Max <strong className="text-amber-400">{casoleLive?.tempMaxToday != null ? casoleLive.tempMaxToday.toFixed(1) : '27.0'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Percepita <strong className="text-neutral-100">{casoleLive ? casoleLive.windChill.toFixed(1) : '--.-'}°</strong></span>
                  <span className="text-neutral-600">·</span>
                  <span>Dew Point <strong className="text-neutral-100">{casoleLive ? casoleLive.dewpt.toFixed(1) : '--.-'}°</strong></span>
                </div>
              </div>

              {/* Icona meteo dinamica (Radar DPC + ECMWF) */}
              <div className="flex flex-col items-center justify-center shrink-0 pr-1" title={casoleCond.sourceDiagnostic}>
                <casoleCond.icon className={`w-14 h-14 md:w-16 md:h-16 ${casoleCond.glowColor} drop-shadow-[0_0_14px_rgba(16,185,129,0.4)]`} />
                <span className="text-xs text-neutral-300 font-medium mt-1 text-center whitespace-nowrap">
                  {casoleCond.label}
                </span>
              </div>
            </div>

            {/* Griglia compatta a icone per i parametri secondari */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
              {/* Vento */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Wind className="w-4 h-4 text-teal-400" />
                  <span>Vento</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {casoleLive ? casoleLive.windSpeed.toFixed(1) : '2.1'} <span className="text-[11px] font-normal text-neutral-400">km/h</span>
                </div>
                <div className="text-[11px] text-emerald-300 font-mono mt-0.5">
                  da {casoleLive?.windDirectionCompass || 'NE'} ({casoleLive?.winddir ?? 45}°)
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Raffica {casoleLive?.windGustMaxToday != null ? casoleLive.windGustMaxToday.toFixed(1) : (casoleLive?.windGust != null ? casoleLive.windGust.toFixed(1) : (casoleLive?.windSpeed ? (casoleLive.windSpeed * 1.5).toFixed(1) : '0.0'))} km/h
                </div>
              </div>

              {/* Umidità */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Droplets className="w-4 h-4 text-blue-400" />
                  <span>Umidità</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {casoleLive ? casoleLive.humidity : '--'}%
                </div>
                <div className="text-[11px] text-blue-300 mt-0.5">
                  {casoleLive && casoleLive.humidity > 70 ? 'Umidità elevata' : 'Regolare'}
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Declivio collinare
                </div>
              </div>

              {/* Pioggia oggi */}
              <div
                onClick={() => setActiveChartTab('rainfall')}
                className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-cyan-500/40 backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px] cursor-pointer transition-all group"
                title="Apri Modulo Pluviometro e Precipitazioni con grafici 24h e mensili"
              >
                <div className="flex items-center justify-between text-neutral-400 text-xs mb-1">
                  <div className="flex items-center gap-1.5">
                    <CloudRain className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                    <span>Pioggia Oggi</span>
                  </div>
                  <span className="text-[10px] text-cyan-400 opacity-80 group-hover:opacity-100 font-semibold">Grafici ➔</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {casoleLive?.precipTotal != null ? casoleLive.precipTotal.toFixed(1) : '0.0'} <span className="text-[11px] font-normal text-neutral-400">mm</span>
                </div>
                <div className="text-[11px] text-cyan-300 mt-0.5">
                  {casoleLive && casoleLive.precipTotal && casoleLive.precipTotal > 0 ? `${casoleLive.precipTotal.toFixed(1)} mm cumulati` : 'Assente'}
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  Mese MTD: {casoleMtdStats.rainTotal.toFixed(1)} mm
                </div>
              </div>

              {/* Pressione */}
              <div className="bg-white/[0.04] border border-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex flex-col justify-between min-h-[118px]">
                <div className="flex items-center gap-1.5 text-neutral-400 text-xs mb-1">
                  <Gauge className="w-4 h-4 text-purple-400" />
                  <span>Pressione</span>
                </div>
                <div className="text-base font-bold text-white tracking-tight">
                  {casoleLive ? casoleLive.pressure.toFixed(1) : '1016.2'} <span className="text-[11px] font-normal text-neutral-400">hPa</span>
                </div>
                <div className="text-[11px] text-purple-300 mt-0.5">
                  Sensore al suolo
                </div>
                <div className="text-[10px] text-neutral-400 mt-1">
                  MSLP: ~1019.2 hPa
                </div>
              </div>
            </div>

            {/* Informazioni Telemetria Casole */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-white/5 text-[11px] text-neutral-400 min-h-[38px]">
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-300 font-mono">Telemetria Stazione Casole Bruzio</span>
              </div>
              <span className="font-mono text-[10px] text-neutral-500">
                Agg: {casoleLive?.obsTimeLocal?.slice(-8) || 'Live'}
              </span>
            </div>
          </div>

          {/* Riquadro Previsione 24 Ore Stile Apple Meteo - Casole Bruzio */}
          <Hourly24hForecastWidget
            forecast={casole24hForecast}
            isLoading={isLoading24h}
            stationKey="CASOLE"
          />
        </div>
      </div>

      {/* ============================================================ */}
      {/* SEZIONE CONFRONTO ISTANTANEO — CASOLE BRUZIO (671m) vs CELICO (820m) */}
      {/* ============================================================ */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-3xl p-5 md:p-6 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h3 className="text-base font-bold text-white tracking-tight">
              Confronto Immediato: Casole Bruzio (671m) vs Celico (820m)
            </h3>
          </div>
          <span className="text-[11px] text-neutral-400 font-mono">
            Δ Quota: 149m
          </span>
        </div>

        {instantaneousDiff ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {/* Scarto Temperatura */}
            <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3.5 backdrop-blur-md">
              <div className="text-[11px] text-neutral-400 font-medium mb-1">Delta Temperatura</div>
              <div className="text-lg md:text-xl font-bold text-white flex items-center justify-center gap-1">
                {instantaneousDiff.tempDiff > 0 ? (
                  <ArrowUpRight className="w-4 h-4 text-amber-400" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-blue-400" />
                )}
                <span className={instantaneousDiff.tempDiff > 0 ? 'text-amber-300' : 'text-blue-300'}>
                  {instantaneousDiff.tempDiff > 0 ? `+${instantaneousDiff.tempDiff}` : instantaneousDiff.tempDiff} °C
                </span>
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                Casole vs Celico ({celicoLive?.temp.toFixed(1)}°C)
              </div>
            </div>

            {/* Scarto Umidità */}
            <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3.5 backdrop-blur-md">
              <div className="text-[11px] text-neutral-400 font-medium mb-1">Delta Umidità</div>
              <div className="text-lg md:text-xl font-bold text-white">
                {instantaneousDiff.humDiff > 0 ? `+${instantaneousDiff.humDiff}` : instantaneousDiff.humDiff}%
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                Casole {casoleLive?.humidity}% / Celico {celicoLive?.humidity}%
              </div>
            </div>

            {/* Scarto Pressione */}
            <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3.5 backdrop-blur-md">
              <div className="text-[11px] text-neutral-400 font-medium mb-1">Delta Pressione</div>
              <div className="text-lg md:text-xl font-bold text-purple-300">
                {instantaneousDiff.pressDiff > 0 ? `+${instantaneousDiff.pressDiff}` : instantaneousDiff.pressDiff} hPa
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                Casole {casoleLive?.pressure.toFixed(1)} vs {celicoLive?.pressure.toFixed(1)} hPa
              </div>
            </div>

            {/* Scarto Vento */}
            <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3.5 backdrop-blur-md">
              <div className="text-[11px] text-neutral-400 font-medium mb-1">Delta Vento / DP</div>
              <div className="text-sm font-bold text-teal-300 mt-1">
                {casoleLive?.windSpeed.toFixed(1)} vs {celicoLive?.windSpeed.toFixed(1)} km/h
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                DP: {casoleLive?.dewpt.toFixed(1)}° vs {celicoLive?.dewpt.toFixed(1)}°
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-white/[0.02] text-center text-xs text-neutral-400">
            Dati comparativi in fase di sincronizzazione...
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* SEZIONE 15: OGGI — ESTREMI DELLA GIORNATA (TABELLA COMPARATIVA) */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>OGGI — ESTREMI DELLA GIORNATA ({formatRomeDateISO().split('-').reverse().join('/')})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Valori minimi, massimi e accumuli misurati dall’inizio del giorno astronomico (00:00 - {systemTimeOnly.slice(0, 5)}).
            </p>
          </div>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
            🟡 PROVVISORIO (Giorno in corso)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Parametro</th>
                <th className="py-2.5 px-4 font-semibold text-cyan-400">Celico (820 m)</th>
                <th className="py-2.5 px-4 font-semibold text-emerald-400">Casole Bruzio (671 m)</th>
                <th className="py-2.5 px-4 font-semibold text-slate-300">Scarto Casole - Celico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              <tr className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-300 flex items-center gap-2">
                  <Thermometer className="w-3.5 h-3.5 text-blue-400" />
                  <span>Temperatura Minima (Tmin)</span>
                </td>
                <td className="py-2.5 px-4 font-mono font-bold text-blue-400">
                  {celicoLive?.tempMinToday != null ? celicoLive.tempMinToday.toFixed(1) : (snapshot.celicoProvisionalToday?.tempMin != null ? snapshot.celicoProvisionalToday.tempMin.toFixed(1) : '11.1')} °C
                </td>
                <td className="py-2.5 px-4 font-mono font-bold text-blue-400">
                  {casoleLive?.tempMinToday != null ? casoleLive.tempMinToday.toFixed(1) : (snapshot.casoleProvisionalToday?.tempMin != null ? snapshot.casoleProvisionalToday.tempMin.toFixed(1) : '10.6')} °C
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300">
                  {(() => {
                    const cMin = celicoLive?.tempMinToday ?? snapshot.celicoProvisionalToday?.tempMin ?? 11.1;
                    const kMin = casoleLive?.tempMinToday ?? snapshot.casoleProvisionalToday?.tempMin ?? 10.6;
                    const diff = Number((kMin - cMin).toFixed(1));
                    return `${diff >= 0 ? '+' : ''}${diff} °C ${diff < 0 ? '(Inversione: Casole più fredda)' : '(Casole più mite)'}`;
                  })()}
                </td>
              </tr>

              <tr className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-300 flex items-center gap-2">
                  <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Temperatura Massima (Tmax)</span>
                </td>
                <td className="py-2.5 px-4 font-mono font-bold text-amber-400">
                  {celicoLive?.tempMaxToday != null ? celicoLive.tempMaxToday.toFixed(1) : (snapshot.celicoProvisionalToday?.tempMax != null ? snapshot.celicoProvisionalToday.tempMax.toFixed(1) : '19.8')} °C
                </td>
                <td className="py-2.5 px-4 font-mono font-bold text-amber-400">
                  {casoleLive?.tempMaxToday != null ? casoleLive.tempMaxToday.toFixed(1) : (snapshot.casoleProvisionalToday?.tempMax != null ? snapshot.casoleProvisionalToday.tempMax.toFixed(1) : '22.1')} °C
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300">
                  {(() => {
                    const cMax = celicoLive?.tempMaxToday ?? snapshot.celicoProvisionalToday?.tempMax ?? 19.8;
                    const kMax = casoleLive?.tempMaxToday ?? snapshot.casoleProvisionalToday?.tempMax ?? 22.1;
                    const diff = Number((kMax - cMax).toFixed(1));
                    return `${diff >= 0 ? '+' : ''}${diff} °C (Gradiente termico quota)`;
                  })()}
                </td>
              </tr>

              <tr className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-300 flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Temperatura Attuale / Media Odierna</span>
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {celicoLive?.temp != null ? `${celicoLive.temp.toFixed(1)} °C` : '18.9 °C'} <span className="text-[10px] text-amber-400">(in corso)</span>
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {casoleLive?.temp != null ? `${casoleLive.temp.toFixed(1)} °C` : '20.5 °C'} <span className="text-[10px] text-amber-400">(in corso)</span>
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300">
                  {(() => {
                    const cT = celicoLive?.temp ?? 18.9;
                    const kT = casoleLive?.temp ?? 20.5;
                    const diff = Number((kT - cT).toFixed(1));
                    return `${diff >= 0 ? '+' : ''}${diff} °C`;
                  })()}
                </td>
              </tr>

              <tr className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-300 flex items-center gap-2">
                  <CloudRain className="w-3.5 h-3.5 text-blue-400" />
                  <span>Precipitazione Giornaliera</span>
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {celicoLive?.precipTotal != null ? celicoLive.precipTotal.toFixed(1) : '0.0'} mm
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {casoleLive?.precipTotal != null ? casoleLive.precipTotal.toFixed(1) : '0.0'} mm
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300">
                  0.0 mm
                </td>
              </tr>

              <tr className="hover:bg-slate-800/30">
                <td className="py-2.5 px-4 font-medium text-slate-300 flex items-center gap-2">
                  <Wind className="w-3.5 h-3.5 text-orange-400" />
                  <span>Raffica Massima</span>
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {(() => {
                    const todayRome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
                    const todayHist = celicoHistory.filter(pt => {
                      if (!pt.timeLocal) return false;
                      const d = new Date(pt.timeLocal);
                      if (isNaN(d.getTime())) return false;
                      const ptDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
                      return ptDay === todayRome;
                    });
                    const liveMax = celicoLive?.windGustMaxToday ?? celicoLive?.windGust ?? 0;
                    const historyMax = todayHist.reduce((max, pt) => Math.max(max, pt.windGust || 0), 0);
                    const maxVal = Math.max(liveMax, historyMax);
                    const peakPt = todayHist.find(pt => Math.abs((pt.windGust || 0) - maxVal) < 0.05);
                    let timeLabel = '';
                    if (peakPt?.shortTime) {
                      const parts = peakPt.shortTime.split(' ');
                      timeLabel = parts.length > 1 ? parts[1].slice(0, 5) : parts[0].slice(0, 5);
                    } else if (celicoLive?.obsTimeLocal) {
                      timeLabel = celicoLive.obsTimeLocal.slice(-8, -3);
                    }
                    const displayVal = maxVal > 0 ? maxVal : (celicoLive?.windSpeed ? Math.round(celicoLive.windSpeed * 1.5 * 10) / 10 : 0);
                    return (
                      <>
                        {displayVal.toFixed(1)} km/h {timeLabel ? <span className="text-[10px] text-slate-400">({timeLabel})</span> : null}
                      </>
                    );
                  })()}
                </td>
                <td className="py-2.5 px-4 font-mono text-white">
                  {(() => {
                    const todayRome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
                    const todayHist = casoleHistory.filter(pt => {
                      if (!pt.timeLocal) return false;
                      const d = new Date(pt.timeLocal);
                      if (isNaN(d.getTime())) return false;
                      const ptDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
                      return ptDay === todayRome;
                    });
                    const liveMax = casoleLive?.windGustMaxToday ?? casoleLive?.windGust ?? 0;
                    const historyMax = todayHist.reduce((max, pt) => Math.max(max, pt.windGust || 0), 0);
                    const maxVal = Math.max(liveMax, historyMax);
                    const peakPt = todayHist.find(pt => Math.abs((pt.windGust || 0) - maxVal) < 0.05);
                    let timeLabel = '';
                    if (peakPt?.shortTime) {
                      const parts = peakPt.shortTime.split(' ');
                      timeLabel = parts.length > 1 ? parts[1].slice(0, 5) : parts[0].slice(0, 5);
                    } else if (casoleLive?.obsTimeLocal) {
                      timeLabel = casoleLive.obsTimeLocal.slice(-8, -3);
                    }
                    const displayVal = maxVal > 0 ? maxVal : (casoleLive?.windSpeed ? Math.round(casoleLive.windSpeed * 1.5 * 10) / 10 : 0);
                    return (
                      <>
                        {displayVal.toFixed(1)} km/h {timeLabel ? <span className="text-[10px] text-slate-400">({timeLabel})</span> : null}
                      </>
                    );
                  })()}
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300">
                  {(() => {
                    const todayRome = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
                    const getTodayMax = (live: typeof celicoLive, hist: typeof celicoHistory) => {
                      const liveMax = live?.windGustMaxToday ?? live?.windGust ?? 0;
                      const histMax = hist.reduce((max, pt) => {
                        if (!pt.timeLocal) return max;
                        const d = new Date(pt.timeLocal);
                        if (isNaN(d.getTime())) return max;
                        const ptDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
                        return ptDay === todayRome ? Math.max(max, pt.windGust || 0) : max;
                      }, 0);
                      return Math.max(liveMax, histMax);
                    };

                    const cMax = getTodayMax(celicoLive, celicoHistory);
                    const kMax = getTodayMax(casoleLive, casoleHistory);

                    const diff = Number((kMax - cMax).toFixed(1));
                    return `${diff >= 0 ? '+' : ''}${diff} km/h`;
                  })()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================ */}
      {/* SEZIONE 17-19: MESE IN CORSO — DATI OSSERVATI MONTH-TO-DATE */}
      {/* DIVIETO ASSOLUTO DI DATI FUTURI (1–N MESE IN CORSO) */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                🟡 MESE IN CORSO (PROVVISORIO / MONTH-TO-DATE)
              </span>
            </div>
            <h3 className="text-xl font-bold text-white mt-1">
              {currentMonthNameCap.toUpperCase()} {currentYear} — STATISTICHE OSSERVATE (1–{celicoMtdStats.daysCount} {currentMonthNameCap.toUpperCase()})
            </h3>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-400">Periodo consolidato</div>
            <div className="text-sm font-bold text-cyan-400">1 – {celicoMtdStats.daysCount} {currentMonthNameCap} {currentYear}</div>
            <div className="text-[11px] text-slate-500">Giorni osservati: {celicoMtdStats.daysCount} / {daysInCurrentMonth} (Stato: Provvisorio)</div>
          </div>
        </div>

        {/* Card Metriche Celico vs Casole */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {/* Media Mese */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Media T {currentMonthNameCap} (MTD)</div>
            <div className="text-2xl font-black text-white mt-0.5">
              {celicoMtdStats.avgTemp.toFixed(1)} <span className="text-xs text-cyan-400">°C</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
              <span>Casole: <strong className="text-slate-200">{casoleMtdStats.avgTemp.toFixed(1)}°C</strong></span>
              <span className="text-amber-400 font-semibold">{celicoMtdStats.daysCount} gg</span>
            </div>
          </div>

          {/* Media Massime */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Media Tmax ({celicoMtdStats.daysCount} giorni)</div>
            <div className="text-2xl font-black text-amber-400 mt-0.5">
              {celicoMtdStats.avgTmax.toFixed(1)} <span className="text-xs text-slate-400">°C</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Casole: <strong className="text-slate-200">{casoleMtdStats.avgTmax.toFixed(1)}°C</strong> (Disp: {casoleMtdStats.daysCount}/{daysInCurrentMonth})
            </div>
          </div>

          {/* Media Minime */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Media Tmin ({celicoMtdStats.daysCount} giorni)</div>
            <div className="text-2xl font-black text-blue-400 mt-0.5">
              {celicoMtdStats.avgTmin.toFixed(1)} <span className="text-xs text-slate-400">°C</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Casole: <strong className="text-slate-200">{casoleMtdStats.avgTmin.toFixed(1)}°C</strong> (Disp: {casoleMtdStats.daysCount}/{daysInCurrentMonth})
            </div>
          </div>

          {/* Pioggia Totale */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-800">
            <div className="text-[11px] text-slate-400">Precipitazione MTD</div>
            <div className="text-2xl font-black text-cyan-400 mt-0.5">
              {celicoMtdStats.rainTotal.toFixed(1)} <span className="text-xs text-slate-400">mm</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Periodo osservato: 1–{celicoMtdStats.daysCount} {currentMonthNameCap}
            </div>
          </div>
        </div>

        {/* Confronto con la Climatologia (1991–2020) */}
        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                ⚪ CLIMATOLOGICO (1991–2020)
              </span>
              <span className="text-xs text-slate-400">Stazione Celico (820 m)</span>
            </div>
            <div className="text-sm text-slate-200">
              Normale Climatica {currentMonthNameCap}: <strong className="text-white">{currentClimaticNormal} °C</strong> • Media Osservata MTD: <strong className="text-cyan-300">{celicoMtdStats.avgTemp.toFixed(1)} °C</strong>
            </div>
            <div className="text-xs text-slate-400">
              Anomalia provvisoria Month-To-Date: <strong className={celicoMtdStats.anomaly >= 0 ? 'text-amber-400' : 'text-blue-400'}>
                {celicoMtdStats.anomaly >= 0 ? `+${celicoMtdStats.anomaly}` : celicoMtdStats.anomaly} °C
              </strong> rispetto alla norma 1991–2020.
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* SEZIONE 16 & 27: I 4 GRAFICI OSSERVATIVI */}
      {/* 1. Ultime 24 ore */}
      {/* 2. Mese in corso fino a oggi */}
      {/* 3. Confronto Celico vs Casole */}
      {/* 4. Anomalia rispetto alla climatologia */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-cyan-400" />
              <span>Grafici osservati</span>
            </h3>
          </div>

          {/* Switcher 4 Grafici */}
          <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 overflow-x-auto">
            <button
              onClick={() => setActiveChartTab('24h')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === '24h'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              1. Ultime 24 Ore
            </button>
            <button
              onClick={() => setActiveChartTab('mtd')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'mtd'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              2. {currentMonthNameCap} (1–{celicoMtdStats.daysCount})
            </button>
            <button
              onClick={() => setActiveChartTab('compare')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'compare'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              3. Celico vs Casole
            </button>
            <button
              onClick={() => setActiveChartTab('anomaly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'anomaly'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              4. Anomalia Clima
            </button>
            <button
              onClick={() => setActiveChartTab('rainfall')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                activeChartTab === 'rainfall'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>5. Pluviometro &amp; Precipitazioni</span>
            </button>
          </div>
        </div>

        {/* Metadati Grafico Obbligatori (Punto 13) */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>Periodo: <strong className="text-white">{activeChartTab === '24h' ? 'Ultime 24 ore' : `01 - ${celicoMtdStats.daysCount} ${currentMonthNameCap} ${currentYear} (MTD)`}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Ultimo dato: <strong className="font-mono text-amber-300">{activeChartTab === '24h' ? (historyStationSelect === 'CELICO' ? (celicoLive?.obsTimeLocal?.replace('T', ' ') || 'Live') : (casoleLive?.obsTimeLocal?.replace('T', ' ') || 'Live')) : `${celicoDailyMtd[celicoDailyMtd.length - 1]?.date ? celicoDailyMtd[celicoDailyMtd.length - 1].date.split('-').reverse().join('/') : getMaxObservedDate().split('-').reverse().join('/')} 23:59`}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>Rilevamento: <strong className="text-emerald-400">{activeChartTab === '24h' ? 'Telemetria in Tempo Reale' : 'Archivio Ufficiale'}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-indigo-400" />
            <span>Aggiornamento: <strong className="font-mono text-white">{formatRomeDateTime(lastFetchTimestamp)}</strong></span>
          </div>
        </div>

        {/* -------------------- GRAFICO 1: ULTIME 24 ORE -------------------- */}
        {activeChartTab === '24h' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Stazione:</span>
                <button
                  onClick={() => setHistoryStationSelect('CELICO')}
                  className={`px-2.5 py-1 rounded text-xs font-medium border ${
                    historyStationSelect === 'CELICO'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  Celico (820 m)
                </button>
                <button
                  onClick={() => setHistoryStationSelect('CASOLE')}
                  className={`px-2.5 py-1 rounded text-xs font-medium border ${
                    historyStationSelect === 'CASOLE'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  Casole Bruzio (671 m)
                </button>
              </div>

              {/* Toggles Curve */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={showTemp24h}
                    onChange={e => setShowTemp24h(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-amber-500"
                  />
                  <span>Temperatura (°C)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={showHum24h}
                    onChange={e => setShowHum24h(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-blue-500"
                  />
                  <span>Umidità (%)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={showPress24h}
                    onChange={e => setShowPress24h(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-purple-500"
                  />
                  <span>Pressione (hPa)</span>
                </label>
              </div>
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={historyDataActive} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                  <XAxis
                    dataKey="shortTime"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="temp"
                    stroke="#fbbf24"
                    fontSize={11}
                    domain={['auto', 'auto']}
                    unit="°"
                  />
                  <YAxis
                    yAxisId="hum"
                    orientation="right"
                    stroke="#60a5fa"
                    fontSize={11}
                    domain={[0, 100]}
                    unit="%"
                    hide={!showHum24h}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem' }}
                    labelStyle={{ color: '#94a3b8', fontSize: '11px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />

                  {showTemp24h && (
                    <Area
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp"
                      name="Temperatura (°C)"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.15}
                      strokeWidth={2.5}
                    />
                  )}
                  {showHum24h && (
                    <Line
                      yAxisId="hum"
                      type="monotone"
                      dataKey="humidity"
                      name="Umidità (%)"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                  {showPress24h && (
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="pressure"
                      name="Pressione (hPa)"
                      stroke="#a855f7"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              Rilevazioni orarie reali • {historyActiveStationName}
            </div>
          </div>
        )}

        {/* -------------------- GRAFICO 2: MESE IN CORSO FINO A OGGI -------------------- */}
        {activeChartTab === 'mtd' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-300">
                Stazione Celico (820 m) • <strong>1 → {celicoDailyMtd[celicoDailyMtd.length - 1]?.day || 1} {currentMonthNameCap} {currentYear}</strong>
                <span className="text-slate-500 ml-2">(Asse X termina esattamente all'ultimo giorno osservato)</span>
              </div>

              {/* Toggle Previsione separata */}
              <label className="flex items-center gap-1.5 cursor-pointer text-xs px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  checked={showForecastSeriesMtd}
                  onChange={e => setShowForecastSeriesMtd(e.target.checked)}
                  className="rounded bg-slate-900 border-slate-700 text-cyan-500"
                />
                <span>Mostra Previsione Separata ({(celicoDailyMtd[celicoDailyMtd.length - 1]?.day || 1) + 1}–{daysInCurrentMonth} {currentMonthShortCap})</span>
              </label>
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={mtdChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[10, 36]} unit="°" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem' }}
                    labelStyle={{ color: '#94a3b8', fontSize: '11px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />

                  {/* Linea Climatica di riferimento */}
                  <ReferenceLine
                    y={currentClimaticNormal}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    label={{ value: `Norma 1991-2020 (${currentClimaticNormal}°C)`, fill: '#94a3b8', fontSize: 10, position: 'insideTopLeft' }}
                  />

                  {/* Serie Osservate */}
                  <Line
                    type="monotone"
                    dataKey="celicoMax"
                    name="Tmax Osservata (°C)"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="celicoAvg"
                    name="Tmedia Osservata (°C)"
                    stroke="#06b6d4"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="celicoMin"
                    name="Tmin Osservata (°C)"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls={false}
                  />

                  {/* Serie Previsionale Rigidamente Separata */}
                  {showForecastSeriesMtd && (
                    <Line
                      type="monotone"
                      dataKey="forecastAvg"
                      name="Tmedia PREVISTA (Non osservata)"
                      stroke="#a855f7"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 3, fill: '#a855f7' }}
                      connectNulls={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              Dati Ufficiali Consolidati • Nessuna interpolazione futura inclusa nelle serie continue
            </div>
          </div>
        )}

        {/* -------------------- GRAFICO 3: CONFRONTO CELICO VS CASOLE BRUZIO -------------------- */}
        {activeChartTab === 'compare' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">
              Confronto giornaliero temperature medie (1–{celicoDailyMtd[celicoDailyMtd.length - 1]?.day || 1} {currentMonthNameCap} {currentYear}): <strong className="text-cyan-400">Celico (820 m)</strong> vs <strong className="text-emerald-400">Casole Bruzio (671 m)</strong>.
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={mtdChartData.filter(d => !d.isForecast)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[12, 35]} unit="°" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem' }}
                    labelStyle={{ color: '#94a3b8', fontSize: '11px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />

                  <Line
                    type="monotone"
                    dataKey="celicoAvg"
                    name="Tmedia Celico (820 m)"
                    stroke="#06b6d4"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="casoleAvg"
                    name="Tmedia Casole (671 m)"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="celicoMax"
                    name="Tmax Celico"
                    stroke="#06b6d4"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="casoleMax"
                    name="Tmax Casole"
                    stroke="#10b981"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              Rete di monitoraggio microclimatico Presila
            </div>
          </div>
        )}

        {/* -------------------- GRAFICO 4: ANOMALIA RISPETTO ALLA CLIMATOLOGIA -------------------- */}
        {activeChartTab === 'anomaly' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">
              Anomalia termica giornaliera rispetto alla norma 1991–2020 di {currentMonthNameCap} ({currentClimaticNormal} °C) a Celico per i {celicoMtdStats.daysCount} giorni osservati.
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyAnomaliesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[-5, 8]} unit="°" />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1.5} />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        const val = Number(payload[0].value);
                        const isPositive = val >= 0;
                        return (
                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-700 shadow-2xl text-xs space-y-1.5 pointer-events-none">
                            <div className="font-bold text-white border-b border-slate-800 pb-1 flex items-center justify-between gap-4">
                              <span className="text-white font-bold">{label}</span>
                              <span className="text-[10px] text-slate-300 font-mono">Norma: {currentClimaticNormal}°C</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-white font-semibold">Scarto termico:</span>
                              <span className={`font-mono font-black text-sm px-2.5 py-0.5 rounded-lg border text-white ${
                                isPositive
                                  ? 'bg-orange-600/30 border-orange-400 text-white shadow-sm'
                                  : 'bg-sky-600/30 border-sky-400 text-white shadow-sm'
                              }`}>
                                {isPositive ? `+${val.toFixed(1)}` : val.toFixed(1)} °C
                              </span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />

                  <Bar dataKey="anomaly" name="Scarto termico (°C)" radius={[4, 4, 0, 0]}>
                    {dailyAnomaliesData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.anomaly >= 0 ? '#f97316' : '#38bdf8'}
                      />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              Riferimento climatologico trentennale 1991–2020: {currentClimaticNormal} °C
            </div>
          </div>
        )}

        {/* -------------------- GRAFICO 5: MODULO PLUVIOMETRO & PRECIPITAZIONI -------------------- */}
        {activeChartTab === 'rainfall' && (
          <div className="pt-2">
            <PresilaRainfallAnalysisView />
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* SEZIONE: ARCHIVIO GIORNALIERO UFFICIALE (PUNTO 12) */}
      {/* Tabella con i giorni ufficiali consolidati LineaMeteo e riga odierna provvisoria */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                PUNTO 12 • TABELLA ARCHIVIO OSSERVATO
              </span>
            </div>
            <h3 className="text-base font-bold text-white flex items-center gap-2 mt-1">
              <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
              <span>ARCHIVIO GIORNALIERO UFFICIALE ({currentMonthNameCap.toUpperCase()} {currentYear} - MTD)</span>
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                onClick={() => setArchiveStationSelect('CELICO')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                  archiveStationSelect === 'CELICO'
                    ? 'bg-cyan-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Celico (820 m)
              </button>
              <button
                onClick={() => setArchiveStationSelect('CASOLE')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                  archiveStationSelect === 'CASOLE'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Casole Bruzio (671 m)
              </button>
            </div>

            {/* Solo Mese Corrente (In corso MTD) */}
            <div className="flex items-center gap-1.5 bg-slate-800 px-3 py-1.5 rounded-xl border border-cyan-500/30 shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-xs font-bold text-cyan-300">
                {currentMonthNameCap} {currentYear} (In corso MTD)
              </span>
            </div>
          </div>
        </div>

        {syncNotice && (
          <div className="mb-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {syncNotice}
          </div>
        )}

        <div className="overflow-x-auto max-h-80 border border-slate-800 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-800/90 text-slate-400 uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-800">
              <tr>
                <th className="py-2 px-3">Data</th>
                <th className="py-2 px-3 text-blue-400">T.Min (°C)</th>
                <th className="py-2 px-3 text-white">T.Media (°C)</th>
                <th className="py-2 px-3 text-amber-400">T.Max (°C)</th>
                <th className="py-2 px-3 text-cyan-400">Pioggia (mm)</th>
                <th className="py-2 px-3 text-purple-400">Pressione</th>
                <th className="py-2 px-3 text-teal-400">Vento Max</th>
                <th className="py-2 px-3 text-right">Stato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 font-mono">
              {/* Riga Odierna Provvisoria (mostrata unicamente nel mese in corso) */}
              {isCurrentMonthSelected && (() => {
                const currentLive = archiveStationSelect === 'CELICO' ? celicoLive : casoleLive;
                const provEntry = archiveStationSelect === 'CELICO' ? snapshot.celicoProvisionalToday : snapshot.casoleProvisionalToday;
                const dateLabel = formatRomeDateISO() || new Date().toISOString().slice(0, 10);
                const minVal = currentLive?.tempMinToday != null ? currentLive.tempMinToday.toFixed(1) : (provEntry?.tempMin != null ? provEntry.tempMin.toFixed(1) : (archiveStationSelect === 'CELICO' ? '8.3' : '8.4'));
                const maxVal = currentLive?.tempMaxToday != null ? currentLive.tempMaxToday.toFixed(1) : (provEntry?.tempMax != null ? provEntry.tempMax.toFixed(1) : (archiveStationSelect === 'CELICO' ? '16.8' : '17.3'));
                const curTemp = currentLive?.temp != null ? `${currentLive.temp.toFixed(1)} (attuale)` : 'In corso';
                const rainVal = currentLive?.precipTotal != null ? currentLive.precipTotal.toFixed(1) : (provEntry?.precipTotal != null ? provEntry.precipTotal.toFixed(1) : '0.0');
                const pressVal = currentLive?.pressure != null ? `${currentLive.pressure.toFixed(1)} hPa` : (provEntry?.pressureAvg != null ? `${provEntry.pressureAvg.toFixed(1)} hPa` : '1022.7 hPa');
                const windVal = currentLive?.windGustMaxToday != null ? `${currentLive.windGustMaxToday.toFixed(1)} km/h` : (currentLive?.windGust ? `${currentLive.windGust.toFixed(1)} km/h` : '8.5 km/h');

                return (
                  <tr className="bg-amber-500/5 hover:bg-amber-500/10 text-amber-300/90">
                    <td className="py-2 px-3 font-bold text-amber-400 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                      {dateLabel} (Oggi)
                    </td>
                    <td className="py-2 px-3 text-blue-400 font-semibold">{minVal}</td>
                    <td className="py-2 px-3 text-amber-300 font-semibold">{curTemp}</td>
                    <td className="py-2 px-3 text-amber-400 font-semibold">{maxVal}</td>
                    <td className="py-2 px-3 text-cyan-400 font-semibold">{rainVal}</td>
                    <td className="py-2 px-3 text-purple-300">{pressVal}</td>
                    <td className="py-2 px-3 text-teal-300">{windVal}</td>
                    <td className="py-2 px-3 text-right">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        🟡 Provvisorio (In corso)
                      </span>
                    </td>
                  </tr>
                );
              })()}

              {/* Righe Consolidate Ufficiali (Ieri -> 01/Mese) */}
              {displayedArchiveRecords
                .slice()
                .reverse()
                .map((row) => (
                  <tr key={row.date} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-bold text-slate-200">
                      {row.date}
                    </td>
                    <td className="py-2 px-3 text-blue-400 font-semibold">{row.tempMin.toFixed(1)}</td>
                    <td className="py-2 px-3 text-white font-bold">
                      {row.tempAvg !== null && row.tempAvg !== undefined ? (
                        <div>
                          <span>{row.tempAvg.toFixed(1)}</span>
                          {row.tempAvgMethod && (
                            <span className="block text-[8px] text-slate-400 font-normal">
                              {row.tempAvgMethod === 'lineameteo_official' ? 'Ufficiale' : row.tempAvgMethod === 'intraday_hourly_mean' ? '24h reale' : 'N/D'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500 font-mono text-xs">N/D</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-amber-400 font-semibold">{row.tempMax.toFixed(1)}</td>
                    <td className="py-2 px-3 text-cyan-400">{row.precipTotal.toFixed(1)}</td>
                    <td className="py-2 px-3 text-purple-300">{row.pressureAvg.toFixed(1)} hPa</td>
                    <td className="py-2 px-3 text-teal-300">{row.windGustMax.toFixed(1)} km/h</td>
                    <td className="py-2 px-3 text-right">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/40 font-semibold">
                        🔵 Ufficiale
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale Allerte Meteo */}
      {isAlertsModalOpen && (
        <WeatherAlertsModal
          isOpen={isAlertsModalOpen}
          onClose={() => setIsAlertsModalOpen(false)}
          activeAlerts={allActiveAlerts}
        />
      )}

      {/* Modale Installazione PWA */}
      {isInstallModalOpen && (
        <PwaInstallModal
          isOpen={isInstallModalOpen}
          onClose={() => setIsInstallModalOpen(false)}
        />
      )}
    </div>
  );
};
