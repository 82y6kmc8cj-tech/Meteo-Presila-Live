import React, { useState, useEffect, useCallback } from 'react';
import {
  Radar,
  CloudRain,
  Wind,
  Layers,
  Zap,
  ExternalLink,
  RefreshCw,
  Eye,
  MapPin,
  Droplets,
  Radio
} from 'lucide-react';
import { RealTimeRainNowcast } from '../types';
import { fetchRealTimeRainNowcast, calculateNowcasting, NowcastingResult } from '../services/rainRadarService';
import { useDataHub } from '../context/DataHubContext';

type RadarLayer = 'radar' | 'satellite' | 'wind' | 'rainAccumulation';
type RadarLocation = 'casole' | 'celico' | 'presila' | 'pettinascura';

interface LocationConfig {
  id: RadarLocation;
  name: string;
  fullName: string;
  lat: number;
  lon: number;
  elevation: number;
  zoomDefault: number;
  description: string;
}

const RADAR_LOCATIONS: Record<RadarLocation, LocationConfig> = {
  casole: {
    id: 'casole',
    name: 'Casole Bruzio',
    fullName: 'Casole Bruzio (Casali del Manco)',
    lat: 39.2908,
    lon: 16.3378,
    elevation: 671,
    zoomDefault: 12,
    description: 'Piazza San Valentino / Centro Storico Casali del Manco (671m s.l.m.)'
  },
  celico: {
    id: 'celico',
    name: 'Celico Presila',
    fullName: 'Celico (Centro & SS107 Silana Crotonese)',
    lat: 39.3178,
    lon: 16.3340,
    elevation: 820,
    zoomDefault: 12,
    description: 'Valico del Cannavino & contrafforti della Sila (820m s.l.m.)'
  },
  presila: {
    id: 'presila',
    name: 'Comprensorio Casole & Celico',
    fullName: 'Presila Cosentina (Casole Bruzio - Celico)',
    lat: 39.3043,
    lon: 16.3359,
    elevation: 745,
    zoomDefault: 11,
    description: 'Visione d\'insieme Presila Cosentina e ascesa verso la Sila'
  },
  pettinascura: {
    id: 'pettinascura',
    name: 'Radar Pettinascura',
    fullName: 'Radar Meteorologico Monte Pettinascura (Sila Grande)',
    lat: 39.3785,
    lon: 16.6342,
    elevation: 1689,
    zoomDefault: 10,
    description: 'Sito Radar DPC / Regione Calabria - Monte Pettinascura (1689m s.l.m.) con vista a 360° su Sila, Presila e Ionio'
  }
};

export const WeatherRadarView: React.FC = () => {
  const [selectedLocation, setSelectedLocation] = useState<RadarLocation>('casole');
  const [activeLayer, setActiveLayer] = useState<RadarLayer>('radar');
  const [radarZoom, setRadarZoom] = useState<number>(12);
  const [isLiveActive, setIsLiveActive] = useState<boolean>(true);
  const [lastRadarCheck, setLastRadarCheck] = useState<string>('');
  const [loadingRadar, setLoadingRadar] = useState<boolean>(false);
  const [nowcastData, setNowcastData] = useState<RealTimeRainNowcast | null>(null);

  const loc = RADAR_LOCATIONS[selectedLocation];
  const { snapshot, refreshNow: refreshDataHub } = useDataHub();

  const [celicoNowcast, setCelicoNowcast] = useState<NowcastingResult>(() =>
    calculateNowcasting(snapshot.rawPwsCelico, 0)
  );
  const [casoleNowcast, setCasoleNowcast] = useState<NowcastingResult>(() =>
    calculateNowcasting(snapshot.rawPwsCasole, 0)
  );

  const loadNowcastTelemetry = useCallback(async (force = false) => {
    try {
      const data = await fetchRealTimeRainNowcast(force);
      setNowcastData(data);
      const dbz = Math.max(
        data?.radarSatelliteThreat?.radarReflectivityDbz ?? 0,
        data?.accuweatherForecast?.radarReflectivityDbz ?? 0
      );
      setCelicoNowcast(calculateNowcasting(snapshot.rawPwsCelico, dbz));
      setCasoleNowcast(calculateNowcasting(snapshot.rawPwsCasole, dbz));
    } catch (e) {
      console.warn('Errore sincronizzazione telemetria radar/pluvio:', e);
    }
  }, [snapshot.rawPwsCelico, snapshot.rawPwsCasole]);

  const recomputeNowcast = useCallback(() => {
    const dbz = Math.max(
      nowcastData?.radarSatelliteThreat?.radarReflectivityDbz ?? 0,
      nowcastData?.accuweatherForecast?.radarReflectivityDbz ?? 0
    );
    setCelicoNowcast(calculateNowcasting(snapshot.rawPwsCelico, dbz));
    setCasoleNowcast(calculateNowcasting(snapshot.rawPwsCasole, dbz));
  }, [snapshot.rawPwsCelico, snapshot.rawPwsCasole, nowcastData]);

  const handleManualRefresh = async () => {
    await Promise.allSettled([
      loadNowcastTelemetry(true),
      refreshDataHub(true)
    ]);
    recomputeNowcast();
  };

  useEffect(() => {
    recomputeNowcast();
  }, [recomputeNowcast]);

  // Auto-sync ogni 5 minuti (300.000 ms) come da requisito
  useEffect(() => {
    const timer = setInterval(() => {
      loadNowcastTelemetry(true);
      recomputeNowcast();
    }, 300000);
    return () => clearInterval(timer);
  }, [loadNowcastTelemetry, recomputeNowcast]);

  useEffect(() => {
    updateNowcastingData();
    loadNowcastTelemetry();
    const interval = setInterval(() => {
      updateNowcastingData();
      loadNowcastTelemetry();
    }, 30000);
    return () => clearInterval(interval);
  }, [selectedLocation, loadNowcastTelemetry]);

  const updateNowcastingData = () => {
    const now = new Date();
    setLastRadarCheck(now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  };

  const handleLocationChange = (newLoc: RadarLocation) => {
    setSelectedLocation(newLoc);
    setRadarZoom(RADAR_LOCATIONS[newLoc].zoomDefault);
  };

  const getEmbedUrl = () => {
    const base = 'https://embed.windy.com/embed2.html';
    const params = new URLSearchParams({
      lat: loc.lat.toFixed(4),
      lon: loc.lon.toFixed(4),
      detailLat: loc.lat.toFixed(4),
      detailLon: loc.lon.toFixed(4),
      width: '100%',
      height: '100%',
      zoom: radarZoom.toString(),
      level: 'surface',
      menu: '',
      message: 'true',
      marker: 'true',
      calendar: 'now',
      pressure: 'true',
      type: 'map',
      location: 'coordinates',
      detail: 'false', // set to false to prevent auto-jumping to other METAR stations
      metricWind: 'km/h',
      metricTemp: '°C',
      radarRange: '-1'
    });

    switch (activeLayer) {
      case 'satellite':
        params.set('overlay', 'satellite');
        params.set('product', 'satellite');
        break;
      case 'wind':
        params.set('overlay', 'wind');
        params.set('product', 'ecmwf');
        break;
      case 'rainAccumulation':
        params.set('overlay', 'rainAccu');
        params.set('product', 'ecmwf');
        break;
      case 'radar':
      default:
        params.set('overlay', 'radar');
        params.set('product', 'radar');
        break;
    }

    return `${base}?${params.toString()}`;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Location Switcher Toolbar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30">
              <Radar className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
                <span>Radar Meteo Live • Casole Bruzio &amp; Celico</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                  WINDY HD
                </span>
              </h2>
              <p className="text-xs text-neutral-400 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  Centrato su: <strong className="text-neutral-200">{loc.fullName}</strong> ({loc.lat.toFixed(4)}°N, {loc.lon.toFixed(4)}°E • {loc.elevation}m s.l.m.)
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Location Selector Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-neutral-950 rounded-2xl border border-neutral-800 overflow-x-auto">
          <button
            onClick={() => handleLocationChange('casole')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              selectedLocation === 'casole'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-850'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-rose-400" />
            <span>Casole Bruzio (671m)</span>
          </button>

          <button
            onClick={() => handleLocationChange('celico')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              selectedLocation === 'celico'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-850'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            <span>Celico (820m)</span>
          </button>

          <button
            onClick={() => handleLocationChange('pettinascura')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              selectedLocation === 'pettinascura'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-850'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>Radar Pettinascura (1689m)</span>
          </button>

          <button
            onClick={() => handleLocationChange('presila')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              selectedLocation === 'presila'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-850'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Panoramica Presila</span>
          </button>
        </div>
      </div>

      {/* Real-time Integrated Telemetry & Alert Trigger Bar */}
      {nowcastData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Pluviometro Sensore al Suolo */}
          {(() => {
            const celicoAccum = Math.max(
              nowcastData.celicoPrecipTotal ?? 0,
              nowcastData.stationNetwork?.find(s => s.stationId === 'ICELIC2' || s.id === 'ICELIC2')?.precipTotal ?? 0,
              snapshot.rawPwsCelico?.precipTotalToday ?? snapshot.rawPwsCelico?.precipTotal ?? 0,
              snapshot.celicoProvisionalToday?.precipTotal ?? 0
            );
            const celicoRate = Math.max(
              nowcastData.celicoPrecipRate ?? 0,
              nowcastData.stationNetwork?.find(s => s.stationId === 'ICELIC2' || s.id === 'ICELIC2')?.precipRate ?? 0,
              snapshot.rawPwsCelico?.precipRate ?? 0
            );

            const casoleAccum = Math.max(
              nowcastData.casolePrecipTotal ?? 0,
              nowcastData.stationNetwork?.find(s => s.stationId === 'ICASAL84' || s.id === 'ICASAL84')?.precipTotal ?? 0,
              snapshot.rawPwsCasole?.precipTotalToday ?? snapshot.rawPwsCasole?.precipTotal ?? 0,
              snapshot.casoleProvisionalToday?.precipTotal ?? 0
            );
            const casoleRate = Math.max(
              nowcastData.casolePrecipRate ?? 0,
              nowcastData.stationNetwork?.find(s => s.stationId === 'ICASAL84' || s.id === 'ICASAL84')?.precipRate ?? 0,
              snapshot.rawPwsCasole?.precipRate ?? 0
            );

            const isTriggered = nowcastData.pluviometerTriggered || celicoAccum >= 0.1 || casoleAccum >= 0.1 || celicoRate > 0 || casoleRate > 0;

            return (
              <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col justify-between space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-xl ${isTriggered ? 'bg-cyan-500/20 text-cyan-400 animate-pulse' : 'bg-neutral-800 text-neutral-400'}`}>
                      <Droplets className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-neutral-200 block">
                        Pluviometri al Suolo
                      </span>
                      <span className="text-[10px] text-neutral-400 block">
                        Soglia allerta istantanea: &ge; 0.1 mm
                      </span>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    isTriggered
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 animate-pulse'
                      : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                  }`}>
                    {isTriggered ? 'ATTIVO (&ge; 0.1 mm)' : 'Asciutto'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
                  <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800">
                    <span className="text-[10px] text-neutral-400 block font-semibold">Celico (820m)</span>
                    <span className="text-sm font-bold font-mono text-cyan-400">
                      {celicoAccum.toFixed(1)} mm
                    </span>
                    <span className="text-[10px] text-neutral-500 block">
                      Rate: {celicoRate.toFixed(1)} mm/h
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800">
                    <span className="text-[10px] text-neutral-400 block font-semibold">Casole (671m)</span>
                    <span className="text-sm font-bold font-mono text-cyan-400">
                      {casoleAccum.toFixed(1)} mm
                    </span>
                    <span className="text-[10px] text-neutral-500 block">
                      Rate: {casoleRate.toFixed(1)} mm/h
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Minaccia Temporali Radar & Satellite */}
          <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl ${
                  (nowcastData.radarSatelliteThreat?.hasThunderstormThreat || (nowcastData.accuweatherForecast?.radarReflectivityDbz ?? 0) >= 35)
                    ? 'bg-purple-500/20 text-purple-400 animate-pulse'
                    : 'bg-neutral-800 text-neutral-400'
                }`}>
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-neutral-200 block">
                    Radar &amp; Satellite Temporali
                  </span>
                  <span className="text-[10px] text-neutral-400 block">
                    Convezione &amp; Rischio Fulmini
                  </span>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                (nowcastData.radarSatelliteThreat?.hasThunderstormThreat || (nowcastData.accuweatherForecast?.radarReflectivityDbz ?? 0) >= 35)
                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 animate-pulse'
                  : 'bg-neutral-800 text-neutral-400 border-neutral-700'
              }`}>
                {(nowcastData.radarSatelliteThreat?.hasThunderstormThreat || (nowcastData.accuweatherForecast?.radarReflectivityDbz ?? 0) >= 35) ? 'MINACCIA ATTIVA' : 'Stabile'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
              <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800">
                <span className="text-[10px] text-neutral-400 block font-semibold">Radar dBZ (DPC)</span>
                <span className="text-sm font-bold font-mono text-purple-300">
                  {(nowcastData.radarSatelliteThreat?.radarReflectivityDbz ?? nowcastData.accuweatherForecast?.radarReflectivityDbz ?? 0).toFixed(1)} dBZ
                </span>
                <span className="text-[10px] text-neutral-500 block">
                  Grandine: {nowcastData.radarSatelliteThreat?.hailRisk ?? 'Basso'}
                </span>
              </div>
              <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800">
                <span className="text-[10px] text-neutral-400 block font-semibold">Satellite CAPE</span>
                <span className="text-sm font-bold font-mono text-purple-300">
                  {nowcastData.radarSatelliteThreat?.capeJkg ?? 0} J/kg
                </span>
                <span className="text-[10px] text-neutral-500 block">
                  Nubi: {nowcastData.radarSatelliteThreat?.satelliteCloudCoverTotal ?? 25}%
                </span>
              </div>
            </div>
          </div>

          {/* Probabilita Integrata Pioggia Nowcasting */}
          <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <CloudRain className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-neutral-200 block">
                    Previsione Integrata Pioggia
                  </span>
                  <span className="text-[10px] text-neutral-400 block">
                    Fusione PWS 40% + Radar 35% + Sat 25%
                  </span>
                </div>
              </div>
              <button
                onClick={handleManualRefresh}
                style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
                className="text-[10px] text-neutral-400 hover:text-neutral-200 flex items-center gap-1 shrink-0 px-2.5 py-1 min-w-[76px] min-h-[26px] justify-center transition-opacity duration-200 cursor-pointer rounded-lg bg-neutral-900 border border-neutral-800"
                title="Ricalcola probabilità nowcasting in tempo reale"
              >
                <RefreshCw className="w-3 h-3 shrink-0" />
                <span>Aggiorna</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
              <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-neutral-400 block font-semibold truncate">Celico (820m)</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" title="Dato Nowcast Celico attivo" />
                </div>
                <span className={`text-base font-bold font-mono my-0.5 ${
                  celicoNowcast.probability >= 50
                    ? 'text-cyan-400'
                    : celicoNowcast.probability >= 20
                    ? 'text-emerald-400'
                    : 'text-neutral-300'
                }`}>
                  {celicoNowcast.probability}%
                </span>
                <span className="text-[10px] text-neutral-300 block truncate font-medium" title={celicoNowcast.statusText}>
                  {celicoNowcast.statusText}
                </span>
                <span className="text-[9px] text-neutral-500 font-mono block mt-0.5 truncate">
                  {celicoNowcast.calculatedAt}
                </span>
              </div>

              <div className="p-2 rounded-xl bg-neutral-950/60 border border-neutral-800 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-neutral-400 block font-semibold truncate">Casole (671m)</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Dato Nowcast Casole attivo" />
                </div>
                <span className={`text-base font-bold font-mono my-0.5 ${
                  casoleNowcast.probability >= 50
                    ? 'text-cyan-400'
                    : casoleNowcast.probability >= 20
                    ? 'text-emerald-400'
                    : 'text-neutral-300'
                }`}>
                  {casoleNowcast.probability}%
                </span>
                <span className="text-[10px] text-neutral-300 block truncate font-medium" title={casoleNowcast.statusText}>
                  {casoleNowcast.statusText}
                </span>
                <span className="text-[9px] text-neutral-500 font-mono block mt-0.5 truncate">
                  {casoleNowcast.calculatedAt}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Layer Switcher & Zoom Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-neutral-900/90 border border-neutral-800">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={() => setActiveLayer('radar')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeLayer === 'radar'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 bg-neutral-950/60'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Radar Pioggia & Temporali</span>
          </button>

          <button
            onClick={() => setActiveLayer('satellite')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeLayer === 'satellite'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 bg-neutral-950/60'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Satellite Nubi (HD)</span>
          </button>

          <button
            onClick={() => setActiveLayer('wind')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeLayer === 'wind'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 bg-neutral-950/60'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span>Vento Streamline</span>
          </button>

          <button
            onClick={() => setActiveLayer('rainAccumulation')}
            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeLayer === 'rainAccumulation'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 bg-neutral-950/60'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" />
            <span>Accumuli 24h</span>
          </button>
        </div>

        {/* Zoom selector & refresh */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-[11px]">
            <span className="text-neutral-500 px-1.5">Zoom:</span>
            {[9, 10, 11, 12].map((z) => (
              <button
                key={z}
                onClick={() => setRadarZoom(z)}
                className={`px-2 py-1 rounded-lg font-mono transition-all cursor-pointer ${
                  radarZoom === z ? 'bg-neutral-800 text-amber-400 font-bold' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {z}x
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              setLoadingRadar(true);
              updateNowcastingData();
              setTimeout(() => setLoadingRadar(false), 600);
            }}
            style={{ transform: 'translateZ(0)', willChange: 'transform', transition: 'opacity 0.2s ease' }}
            className="w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-opacity duration-200 cursor-pointer"
            title="Aggiorna fotogramma radar"
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${loadingRadar ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Radar Screen & Map Canvas */}
      <div className="relative w-full h-[520px] sm:h-[620px] rounded-3xl overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl">
        <iframe
          key={`${selectedLocation}-${activeLayer}-${radarZoom}`}
          src={getEmbedUrl()}
          title={`Radar Meteo - ${loc.name}`}
          className="w-full h-full border-0 select-none"
          loading="lazy"
        />

        {/* Overlay Info badge on top-left of the radar */}
        <div className="absolute top-4 left-4 z-10 pointer-events-none flex flex-col gap-2">
          <div className="px-3.5 py-1.5 rounded-xl bg-neutral-950/85 backdrop-blur-md border border-neutral-700/80 text-xs shadow-xl text-neutral-200 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-bold">Eco Radar su {loc.name}:</span>
            <span className="text-emerald-400 font-medium">Coordinate corrette (39.{loc.lat.toString().split('.')[1]?.slice(0, 4)}°N, 16.{loc.lon.toString().split('.')[1]?.slice(0, 4)}°E)</span>
          </div>

          <div className="px-3 py-1 rounded-lg bg-neutral-950/75 backdrop-blur-sm border border-neutral-800 text-[11px] text-neutral-400">
            Rete Radar Protezione Civile + ECMWF • Aggiornato: {lastRadarCheck}
          </div>
        </div>

        {/* Legend on bottom-left */}
        <div className="absolute bottom-4 left-4 z-10 p-3 rounded-2xl bg-neutral-950/90 backdrop-blur-md border border-neutral-800 text-xs text-neutral-300 shadow-2xl max-w-xs hidden sm:block">
          <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wide block mb-1.5">
            Riflettività Radar (dBZ)
          </span>
          <div className="flex items-center gap-1.5 h-3 rounded-full overflow-hidden w-full bg-neutral-800">
            <div className="h-full w-1/5 bg-emerald-500" title="Pioggia debole (20-30 dBZ)" />
            <div className="h-full w-1/5 bg-yellow-400" title="Pioggia moderata (30-40 dBZ)" />
            <div className="h-full w-1/5 bg-amber-500" title="Rovesci forti (40-48 dBZ)" />
            <div className="h-full w-1/5 bg-rose-600" title="Temporale / Nubifragio (48-56 dBZ)" />
            <div className="h-full w-1/5 bg-purple-600" title="Grandine (>56 dBZ)" />
          </div>
          <div className="flex justify-between text-[10px] text-neutral-400 mt-1 font-mono">
            <span>Debole</span>
            <span>Moderato</span>
            <span>Forte</span>
            <span className="text-purple-400 font-bold">Grandine</span>
          </div>
        </div>

        {/* External Quick Links Overlay Bottom Right */}
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
          <a
            href={`https://www.windy.com/${loc.lat.toFixed(4)}/${loc.lon.toFixed(4)}?radar,${loc.lat.toFixed(4)},${loc.lon.toFixed(4)},11`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-neutral-950/90 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-neutral-200 hover:text-white flex items-center gap-1.5 shadow-xl transition-all cursor-pointer"
          >
            <span>Apri su Windy ({loc.name})</span>
            <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
          </a>
        </div>
      </div>

      {/* Radar Stations Network & Direct Links */}
      <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4 shadow-xl">
        <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span>Stazioni Radar &amp; Collegamenti Diretti</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Radar Stations Network */}
          <div className="space-y-2.5 text-xs">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wide block">
              Siti Radar di Riferimento per la Presila
            </span>
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-emerald-800/50 flex items-center justify-between">
              <div>
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                  <span>Radar Monte Pettinascura (Sila Grande / DPC)</span>
                </p>
                <p className="text-[11px] text-neutral-400">Banda C Polarimetrico • 1689m s.l.m. • Distanza ~28 km da Celico/Casole</p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                ATTIVO • SITO SILA
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 flex items-center justify-between">
              <div>
                <p className="font-bold text-neutral-200">Radar Lamezia Terme (DPC)</p>
                <p className="text-[11px] text-neutral-500">Banda C • Distanza ~52 km da Casole/Celico</p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                ATTIVO
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 flex items-center justify-between">
              <div>
                <p className="font-bold text-neutral-200">Radar Monte Caccia (Bari / Murge)</p>
                <p className="text-[11px] text-neutral-500">Banda C • Copertura Ionio &amp; Pollino</p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                ATTIVO
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 flex items-center justify-between">
              <div>
                <p className="font-bold text-neutral-200">Radar Sigonella (Sicilia Est)</p>
                <p className="text-[11px] text-neutral-500">Aeronautica Militare • Ionio Meridionale</p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                ATTIVO
              </span>
            </div>
          </div>

          {/* Direct Quick Links */}
          <div className="space-y-2.5 text-xs">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wide block">
              Accesso Diretto &amp; Mappe HD Interattive
            </span>
            <div className="space-y-2">
              <a
                href="https://www.windy.com/39.3785/16.6342?radar,39.3785,16.6342,10"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-emerald-300 hover:text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer border border-emerald-800/30"
              >
                <span className="flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Windy Radar Monte Pettinascura (1689m s.l.m.)</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href="https://www.windy.com/39.2908/16.3378?radar,39.2908,16.3378,11"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  <span>Windy Casole Bruzio (39.2908°N, 16.3378°E)</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href="https://www.windy.com/39.3178/16.3340?radar,39.3178,16.3340,11"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Windy Celico (39.3178°N, 16.3340°E)</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href="https://mappe.protezionecivile.gov.it/it/mappe-rischi/radar-meteo/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Mosaico Nazionale Protezione Civile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
