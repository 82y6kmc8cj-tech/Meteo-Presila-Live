import React, { useState, useMemo } from 'react';
import {
  SynopticDomain,
  ActiveMapMode,
  SynopticEvolutionTimeframe,
  PrecipPeriod
} from '../../types/synopticEngine';
import { SYNOPTIC_DOMAINS } from '../../data/synoptic/synopticEngineData';
import {
  Layers,
  MapPin,
  RefreshCw,
  Compass,
  ExternalLink,
  ShieldCheck,
  Maximize2,
  Wind,
  Droplets,
  CloudRain,
  Eye,
  Sliders
} from 'lucide-react';

interface SynopticMapCanvasProps {
  timeframe: SynopticEvolutionTimeframe;
  selectedVariable?: ActiveMapMode;
  selectedDomain?: SynopticDomain;
  onSelectVariable?: (variable: ActiveMapMode) => void;
  onSelectDomain?: (domain: SynopticDomain) => void;
  compactMode?: boolean; // When rendered in a 4-map simultaneous grid
  timestamp?: number; // Cache-buster timestamp per mappe e grafici
}

export const SynopticMapCanvas: React.FC<SynopticMapCanvasProps> = ({
  timeframe,
  selectedVariable = 'combo_z500_t850',
  selectedDomain = 'calabria',
  onSelectVariable,
  onSelectDomain,
  compactMode = false,
  timestamp
}) => {
  const [precipPeriod, setPrecipPeriod] = useState<PrecipPeriod>('24h');
  const [modelProduct, setModelProduct] = useState<'ecmwf' | 'gfs'>('ecmwf');
  const [provider, setProvider] = useState<'windy' | 'ventusky'>('windy');
  const [iframeKey, setIframeKey] = useState<number>(Date.now());

  const domain = useMemo(() => {
    return SYNOPTIC_DOMAINS.find(d => d.id === selectedDomain) || SYNOPTIC_DOMAINS[0];
  }, [selectedDomain]);

  // Coordinate baricentriche Presila / Calabria (Richiesta utente: Lat 39.30, Lon 16.35)
  const lat = 39.30;
  const lon = 16.35;

  // Zoom calibrato sul dominio e sul layout (Requisito 1: focus su Calabria con zoom 8 ottimale)
  const { zoom, domainLat, domainLon, domainLabel } = useMemo(() => {
    switch (selectedDomain) {
      case 'calabria':
      case 'italy_calabria':
      default:
        return {
          // Requisito 1: Latitudine 39.30, Longitudine 16.35 (Area Presila / Calabria)
          domainLat: 39.30,
          domainLon: 16.35,
          // Requisito 1: Zoom level ottimale 8 (mostra chiaramente tutta la Calabria e mari Tirreno e Ionio)
          zoom: compactMode ? 7 : 8,
          domainLabel: 'Calabria & Presila (39.30°N, 16.35°E)'
        };
      case 'italy':
        return {
          domainLat: 41.50,
          domainLon: 13.50,
          zoom: compactMode ? 5 : 6,
          domainLabel: 'Italia & Mediterraneo Centrale'
        };
      case 'europe':
        return {
          domainLat: 46.00,
          domainLon: 12.00,
          zoom: compactMode ? 3 : 4,
          domainLabel: 'Europa Continentale'
        };
      case 'mediterranean':
        return {
          domainLat: 37.50,
          domainLon: 16.00,
          zoom: compactMode ? 4 : 5,
          domainLabel: 'Bacino del Mediterraneo'
        };
      case 'atlantic':
        return {
          domainLat: 48.00,
          domainLon: -5.00,
          zoom: compactMode ? 2 : 3,
          domainLabel: 'Area Atlantica & Nord Europa'
        };
    }
  }, [selectedDomain, compactMode]);

  // Mappatura variabile -> Layer Windy & Ventusky con ritagli regionali
  const mapConfig = useMemo(() => {
    const isCalabria = selectedDomain === 'calabria' || selectedDomain === 'italy_calabria' || !selectedDomain;
    let windyOverlay = 'temp';
    let windyLevel = '850h';
    let windyPressure = 'true';
    let ventuskyLayer = 'temperature-850hpa';
    let title = isCalabria ? 'Z500 + T850 (Ritaglio Calabria & Sud Italia)' : 'Z500 + T850 (Default)';
    let subtitle = isCalabria
      ? 'Focus Calabria: T850 (~1500m) e geopotenziale Z500 (~5500m) su Presila, Tirreno e Ionio'
      : 'Temperatura a 850 hPa (~1500m) e geopotenziale a 500 hPa (~5500m)';

    switch (selectedVariable) {
      // 1. Z500 + T850 (Default): mostra temperatura a 850 hPa con isolinee di geopotenziale/isobare
      case 'combo_z500_t850':
        windyOverlay = 'temp';
        windyLevel = '850h';
        windyPressure = 'true';
        ventuskyLayer = 'temperature-850hpa';
        title = isCalabria ? 'Z500 + T850 (Focus Calabria & Sud Italia)' : 'Z500 + T850 (Default)';
        subtitle = isCalabria
          ? 'Ritaglio Calabria: T850 (~1500m) con isoipse Z500 (~5500m) su Presila, Sila e bacini marini'
          : 'Temperatura a 850 hPa (~1500m) con isoipse geopotenziale 500 hPa';
        break;

      // 2. SLP + Vento: mostra la pressione al suolo (isobare) e il campo di vento
      case 'combo_slp_wind850':
        windyOverlay = 'wind';
        windyLevel = 'surface';
        windyPressure = 'true';
        ventuskyLayer = 'wind-10m';
        title = isCalabria ? 'SLP + Vento (Calabria, Tirreno & Ionio)' : 'SLP + Vento';
        subtitle = isCalabria
          ? 'Pressione ridotta al suolo (isobare hPa) e flussi anemometrici sul Canale di Sicilia e Calabria'
          : 'Pressione ridotta al suolo (isobare hPa) con linee di flusso del vento';
        break;

      // 3. SLP + Precipitazioni: campo pioggia con isobare al suolo
      case 'combo_slp_precip':
        windyOverlay = 'rain';
        windyLevel = 'surface';
        windyPressure = 'true';
        ventuskyLayer = 'rain-3h';
        title = isCalabria ? 'SLP + Precipitazioni & Stau (Calabria & Presila)' : 'SLP + Precipitazioni';
        subtitle = isCalabria
          ? 'Precipitazioni previste e forzante orografica su Sila, Catena Costiera, Tirreno e Ionio'
          : 'Isobare al suolo sovrapposte al campo di precipitazione';
        break;

      // 4. Z500 + Jet 300: Corrente a getto a 300 hPa con geopotenziale
      case 'combo_z500_wind300':
        windyOverlay = 'wind';
        windyLevel = '300h';
        windyPressure = 'true';
        ventuskyLayer = 'wind-300hpa';
        title = isCalabria ? 'Z500 + Jet Stream 300 hPa (Settore Calabro-Mediterraneo)' : 'Z500 + Jet Stream 300 hPa';
        subtitle = 'Corrente a getto in alta troposfera (~9000m) con isotache di velocità';
        break;

      // Singole variabili
      case 'z500':
        windyOverlay = 'temp';
        windyLevel = '500h';
        windyPressure = 'true';
        ventuskyLayer = 'geopotential-500hpa';
        title = isCalabria ? 'Geopotenziale Z500 (Calabria & Sud Italia)' : 'Geopotenziale Z500';
        subtitle = 'Altezza di geopotenziale a 500 hPa e circolazione barica media';
        break;

      case 't850':
        windyOverlay = 'temp';
        windyLevel = '850h';
        windyPressure = 'true';
        ventuskyLayer = 'temperature-850hpa';
        title = isCalabria ? 'Isoterme T850 (Calabria & Presila)' : 'Temperatura T850';
        subtitle = 'Temperatura all\'isobarica di 850 hPa (~1500 metri su Celico e Casole)';
        break;

      case 'slp':
        windyOverlay = 'pressure';
        windyLevel = 'surface';
        windyPressure = 'true';
        ventuskyLayer = 'pressure';
        title = isCalabria ? 'Pressione al Suolo SLP (Calabria & Mari)' : 'Pressione al Suolo (SLP)';
        subtitle = 'Pressione atmosferica al livello del mare con isobare ogni 4 hPa';
        break;

      case 'wind850':
        windyOverlay = 'wind';
        windyLevel = '850h';
        windyPressure = 'false';
        ventuskyLayer = 'wind-850hpa';
        title = isCalabria ? 'Vento 850 hPa (Advezione Orografica Calabria)' : 'Vento a 850 hPa';
        subtitle = 'Flussi di vento e advezione termica alla sommità dello strato limite montano';
        break;

      case 'wind300':
        windyOverlay = 'wind';
        windyLevel = '300h';
        windyPressure = 'false';
        ventuskyLayer = 'wind-300hpa';
        title = 'Vento a 300 hPa';
        subtitle = 'Flusso in alta quota e rami secondari del Jet Stream';
        break;

      case 'precip':
        windyOverlay = 'rain';
        windyLevel = 'surface';
        windyPressure = 'false';
        ventuskyLayer = 'rain-3h';
        title = isCalabria ? `Precipitazioni Previsionali Calabria (${precipPeriod})` : `Precipitazioni Previsionali (${precipPeriod})`;
        subtitle = 'Distribuzione e accumuli orografici su Sila, Presila, Tirreno e Ionio';
        break;

      case 'temp2m':
        windyOverlay = 'temp';
        windyLevel = 'surface';
        windyPressure = 'false';
        ventuskyLayer = 'temperature-2m';
        title = isCalabria ? 'Temperatura al Suolo 2m (Calabria & Presila)' : 'Temperatura al Suolo (2m)';
        subtitle = 'Temperatura reale a 2 metri con gradiente orografico locale';
        break;

      case 'humidity':
        windyOverlay = 'rh';
        windyLevel = '850h';
        windyPressure = 'false';
        ventuskyLayer = 'humidity';
        title = isCalabria ? 'Umidità Relativa RH 850 (Calabria)' : 'Umidità Relativa (RH 850)';
        subtitle = 'Campi di umidità e rischio condensazione / stau sui rilievi silani';
        break;

      case 'vorticity500':
        windyOverlay = 'wind';
        windyLevel = '500h';
        windyPressure = 'true';
        ventuskyLayer = 'geopotential-500hpa';
        title = 'Vorticità 500 hPa';
        subtitle = 'Campi di advezione ciclonica e forcing ascendente';
        break;

      case 'sst':
        windyOverlay = 'waves';
        windyLevel = 'surface';
        windyPressure = 'false';
        ventuskyLayer = 'waves';
        title = 'SST & Moto Ondoso (Tirreno Meridionale & Ionio)';
        subtitle = 'Temperatura marina superficiale con stato del mare sui bacini calabresi';
        break;

      default:
        windyOverlay = 'temp';
        windyLevel = '850h';
        windyPressure = 'true';
        ventuskyLayer = 'temperature-850hpa';
        title = isCalabria ? 'Z500 + T850 (Calabria Focus)' : 'Z500 + T850 (Default)';
        subtitle = 'Configurazione sinottica con focus sulla Calabria';
    }

    return {
      windyOverlay,
      windyLevel,
      windyPressure,
      ventuskyLayer,
      title,
      subtitle
    };
  }, [selectedVariable, precipPeriod, selectedDomain]);

  // Genera l'URL di embedding dinamico Windy centrato esattamente su Italia / Calabria
  // marker=false: elimina categoricamente i cerchi concentrici stile "target radar"
  const embedUrl = useMemo(() => {
    if (provider === 'ventusky') {
      const p = `${domainLat.toFixed(2)};${domainLon.toFixed(2)};${zoom}`;
      return `https://www.ventusky.com/?p=${p}&l=${mapConfig.ventuskyLayer}&m=${modelProduct}`;
    }

    // Default: Windy HD
    const base = 'https://embed.windy.com/embed2.html';
    const params = new URLSearchParams({
      lat: domainLat.toFixed(4),
      lon: domainLon.toFixed(4),
      detailLat: domainLat.toFixed(4),
      detailLon: domainLon.toFixed(4),
      width: '100%',
      height: '100%',
      zoom: zoom.toString(),
      level: mapConfig.windyLevel,
      overlay: mapConfig.windyOverlay,
      product: modelProduct,
      menu: '',
      message: 'false',
      marker: 'false', // Disabilita cerchi concentrici e marker radar
      calendar: 'now',
      pressure: mapConfig.windyPressure,
      type: 'map',
      location: 'coordinates',
      detail: 'false',
      metricWind: 'km/h',
      metricTemp: '°C'
    });

    return `${base}?${params.toString()}`;
  }, [provider, domainLat, domainLon, zoom, mapConfig, modelProduct]);

  // URL per apertura a schermo intero esterno HD
  const externalMapUrl = useMemo(() => {
    if (provider === 'ventusky') {
      return `https://www.ventusky.com/?p=${domainLat.toFixed(2)};${domainLon.toFixed(2)};${zoom}&l=${mapConfig.ventuskyLayer}&m=${modelProduct}`;
    }
    return `https://www.windy.com/${domainLat.toFixed(4)}/${domainLon.toFixed(4)}?${mapConfig.windyOverlay},${domainLat.toFixed(4)},${domainLon.toFixed(4)},${zoom},m:${modelProduct}`;
  }, [provider, domainLat, domainLon, zoom, mapConfig, modelProduct]);

  // Provenance Badge metadata
  const provenanceText = useMemo(() => {
    switch (timeframe.dataTier) {
      case 'A_OBSERVED':
        return {
          label: 'A. LIVE IN SITU & ANALISI IFS',
          badgeClass: 'bg-emerald-600 text-white'
        };
      case 'B_REANALYSIS':
        return {
          label: 'B. REANALISI ECMWF ERA5 (0.25°)',
          badgeClass: 'bg-blue-600 text-white'
        };
      case 'C_FORECAST':
        return {
          label: 'C. PREVISIONE NUMERICA IFS / GFS HD',
          badgeClass: 'bg-purple-600 text-white'
        };
      case 'D_INTERPRETATION':
        return {
          label: 'D. DIAGNOSI FISICA DERIVATA',
          badgeClass: 'bg-amber-600 text-white'
        };
    }
  }, [timeframe.dataTier]);

  return (
    <div className="w-full max-w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl text-slate-100 flex flex-col">
      {/* ------------------------------------------------------------- */}
      {/* 1. HEADER TOOLBAR: SELEZIONE DOMINIO & CONTROLLI MODELLO      */}
      {/* ------------------------------------------------------------- */}
      {!compactMode && (
        <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold tracking-wide uppercase ${provenanceText.badgeClass}`}>
                {provenanceText.label}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Dominio: <strong className="text-slate-200">{domain.name}</strong> • Validità: <strong className="text-blue-300">{timeframe.offsetLabel}</strong> ({timeframe.validTimeUtc})
              </span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400 shrink-0" />
              <span>{mapConfig.title}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{mapConfig.subtitle}</p>
          </div>

          {/* Controlli Dominio, Fornitore & Modello Numerico */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {/* Selettore Dominio (Europa, Mediterraneo, Calabria, Presila) */}
            <div className="inline-flex rounded-xl bg-slate-800/80 p-0.5 border border-slate-700 text-xs">
              {SYNOPTIC_DOMAINS.map(d => (
                <button
                  key={d.id}
                  onClick={() => onSelectDomain?.(d.id)}
                  className={`px-2.5 py-1 font-semibold rounded-lg transition-all cursor-pointer ${
                    selectedDomain === d.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title={d.description}
                >
                  {d.shortName}
                </button>
              ))}
            </div>

            {/* Selettore Fornitore Cartografico: Windy (Default) vs Ventusky */}
            <div className="inline-flex rounded-xl bg-slate-800/80 p-0.5 border border-slate-700 text-xs">
              <button
                onClick={() => setProvider('windy')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  provider === 'windy'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Mappa Interattiva Windy HD con vettori e isobare nitide"
              >
                Windy
              </button>
              <button
                onClick={() => setProvider('ventusky')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  provider === 'ventusky'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Mappa Interattiva Ventusky HD con cartografia ad alto contrasto"
              >
                Ventusky
              </button>
            </div>

            {/* Selettore Modello: ECMWF (Default) vs GFS */}
            <div className="inline-flex rounded-xl bg-slate-800/80 p-0.5 border border-slate-700 text-xs">
              <button
                onClick={() => setModelProduct('ecmwf')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  modelProduct === 'ecmwf'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Modello Europeo ECMWF IFS (0.1°)"
              >
                ECMWF
              </button>
              <button
                onClick={() => setModelProduct('gfs')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  modelProduct === 'gfs'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Modello Americano NOAA GFS (0.25°)"
              >
                GFS
              </button>
            </div>

            {/* Ricarica Iframe */}
            <button
              onClick={() => setIframeKey(Date.now())}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer border border-slate-700"
              title="Ricarica Mappa"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {/* Apri Esterno HD */}
            <a
              href={externalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer border border-slate-700"
              title="Apri a Schermo Intero in nuova scheda"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. BARRA MODALITÀ COMBINATE (Z500+T850, SLP+Vento, ecc.)     */}
      {/* ------------------------------------------------------------- */}
      {!compactMode && (
        <div className="px-3 py-2 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] uppercase font-bold text-amber-400 shrink-0 font-mono tracking-wider mr-1">
              COMBINATE:
            </span>
            {[
              { id: 'combo_z500_t850', label: '★ Z500 + T850 (Default)' },
              { id: 'combo_slp_wind850', label: 'SLP + Vento' },
              { id: 'combo_slp_precip', label: 'SLP + Precipitazioni' },
              { id: 'combo_z500_wind300', label: 'Z500 + Jet 300' }
            ].map(c => (
              <button
                key={c.id}
                onClick={() => onSelectVariable?.(c.id as ActiveMapMode)}
                className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedVariable === c.id
                    ? 'bg-amber-600 text-white shadow-md border border-amber-400/50'
                    : 'bg-slate-800/90 text-amber-200 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Toggle Cumulata precipitativa */}
          {(selectedVariable === 'combo_slp_precip' || selectedVariable === 'precip') && (
            <div className="flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-lg border border-slate-700 shrink-0">
              <span className="text-[9px] uppercase font-mono text-cyan-400 font-bold px-1.5">Cumulata:</span>
              {(['6h', '12h', '24h', '48h', '72h'] as PrecipPeriod[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPrecipPeriod(p)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${
                    precipPeriod === p ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. BARRA SINGOLE VARIABILI                                    */}
      {/* ------------------------------------------------------------- */}
      {!compactMode && (
        <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0 font-mono tracking-wider mr-1">
            SINGOLE:
          </span>
          {[
            { id: 'z500', label: 'Z500' },
            { id: 't850', label: 'T850' },
            { id: 'slp', label: 'SLP' },
            { id: 'wind850', label: 'Vento 850' },
            { id: 'wind300', label: 'Vento 300' },
            { id: 'precip', label: 'Precipitazioni' },
            { id: 'temp2m', label: 'Temp 2m' },
            { id: 'humidity', label: 'Umidità RH' },
            { id: 'vorticity500', label: 'Vorticità 500' },
            { id: 'sst', label: 'SST' }
          ].map(v => (
            <button
              key={v.id}
              onClick={() => onSelectVariable?.(v.id as ActiveMapMode)}
              className={`px-2 py-0.5 rounded-md font-medium text-[11px] whitespace-nowrap transition-all cursor-pointer ${
                selectedVariable === v.id
                  ? 'bg-blue-600 text-white font-bold shadow-xs'
                  : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TELEMETRIA DEDICATA SOPRA LA MAPPA (ZERO TESTO SOVRAPPOSTO)   */}
      {/* ------------------------------------------------------------- */}
      {!compactMode && (
        <div className="px-3.5 py-1.5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-start gap-2 text-slate-400 min-w-0 max-w-full">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span className="whitespace-normal break-words">Focus: <strong className="text-amber-300">{domainLabel}</strong> • Presila Cosentina (Celico &amp; Casole)</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-amber-300">
              T850: <strong>+{timeframe.presilaProfile.t850C}°C</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-blue-300">
              Z500: <strong>{timeframe.presilaProfile.z500Gpm} gpm</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">
              MSLP: <strong>{timeframe.presilaProfile.slpHpa} hPa</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-300">
              Vento: <strong>{timeframe.presilaProfile.wind850SpeedKmh} km/h {timeframe.presilaProfile.wind850DirName}</strong>
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. AREA MAPPA: IFRAME DINAMICO HD PULITO (WINDY / VENTUSKY)   */}
      {/*    Centrato su Italia/Calabria (Lat 39.31, Lon 16.33)         */}
      {/*    Zero poligoni spezzati, zero cerchi radar, confini nitidi  */}
      {/* ------------------------------------------------------------- */}
      <div className={`relative w-full ${compactMode ? 'h-[360px] sm:h-[400px]' : 'h-[520px] sm:h-[620px]'} bg-slate-950 overflow-hidden select-none`}>
        <iframe
          key={`${iframeKey}-${selectedVariable}-${selectedDomain}-${modelProduct}-${provider}-${compactMode}`}
          src={embedUrl}
          title={`Quadro Sinottico - ${mapConfig.title}`}
          className="w-full h-full border-0 select-none"
          loading="lazy"
          allow="fullscreen"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
};
