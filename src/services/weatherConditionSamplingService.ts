import * as React from 'react';
import type { ComponentType } from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  CloudMoon,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  MoonStar
} from 'lucide-react';
import { RealTimeRainNowcast, PwsObservationData } from '../types';
import { OpenMeteoSynopticLive } from './synoptic/openMeteoSynopticService';
import { calculatePresilaSolarTimes } from '../utils/solarCalculator';

/**
 * Coordinate di campionamento ufficiale per Casole Bruzio / Celico:
 * Latitudine: 39.30°N, Longitudine: 16.35°E
 */
export const SAMPLING_COORDINATES = {
  lat: 39.30,
  lon: 16.35,
  areaName: 'Casole Bruzio / Celico (Presila Cosentina)'
};

export interface DynamicWeatherConditionResult {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  glowColor: string;
  accentBorder: string;
  bgGlow: string;
  conditionType: 'THUNDERSTORM' | 'RAIN' | 'FOG' | 'OVERCAST' | 'PARTLY_CLOUDY' | 'CLEAR';
  isNight: boolean;
  isRaining: boolean;
  cloudCoverPct: number;
  radarReflectivityDbz: number;
  sourceDiagnostic: string;
}

/**
 * FUNZIONE AUTOMATICA RICHIESTA: updateLiveWeatherIcon(pwsData, openMeteoData)
 * Aggiorna l'icona principale e la descrizione meteo in tempo reale in base ai sensori live:
 * 1. Pioggia (Rain Rate > 0 mm/h o recente accumulo > 0.2 mm) -> Prevale sempre sulla nebbia ("Pioggia in corso")
 * 2. Nebbia / Foschia Densa -> Rain Rate == 0 E Umidità >= 95% E |T - Dew Point| <= 0.8°C
 * 3. Nuvoloso / Coperto -> Umidità >= 80% o Nubi > 70%
 * 4. Soleggiato / Sereno / Poco Nuvoloso -> Radiazione/UV alta o Nubi < 30%
 * - Durante le ore notturne (dopo il tramonto) -> Icone notturne corrispondenti (Luna / Nubi notturne)
 */
export function updateLiveWeatherIcon(
  pwsData?: PwsObservationData | null,
  openMeteoData?: any | null,
  currentTime?: Date
): DynamicWeatherConditionResult {
  const now = currentTime || new Date();

  // 1. Alternanza automatica Giorno / Notte all'alba (diurna) e al tramonto (notturna)
  // Calcolo astronomico locale esatto per Casole Bruzio / Celico (Presila Cosentina)
  const solarTimes = calculatePresilaSolarTimes(now);
  const isNight = !solarTimes.isDaytime;

  // 2. Sensori Pluviometrici e Precipitazione Live
  const rawRainRate = pwsData?.precipRate ?? 0;
  const rainRate = (rawRainRate != null && !isNaN(rawRainRate)) ? Math.max(0, rawRainRate) : 0;
  const isActivelyRaining = rainRate > 0;

  // GERARCHIA DELLE ICONE:
  // - Pioggia (Rain Rate > 0 mm/h) prevale sempre sulla nebbia
  if (isActivelyRaining) {
    const hasThunderstormThreat = rainRate >= 15 || (openMeteoData?.weatherCode && [95, 96, 99].includes(openMeteoData.weatherCode));

    if (hasThunderstormThreat) {
      return {
        icon: CloudLightning,
        label: 'Temporale / Rovesci Forti',
        glowColor: 'text-amber-400',
        accentBorder: 'border-amber-500/40',
        bgGlow: 'bg-amber-500/10',
        conditionType: 'THUNDERSTORM',
        isNight,
        isRaining: true,
        cloudCoverPct: 100,
        radarReflectivityDbz: 35,
        sourceDiagnostic: `Rain Rate: ${rainRate.toFixed(1)} mm/h • Temporale in corso`
      };
    }

    if (rainRate > 2.5) {
      return {
        icon: CloudRain,
        label: 'Pioggia Moderata',
        glowColor: 'text-cyan-400',
        accentBorder: 'border-cyan-500/40',
        bgGlow: 'bg-cyan-500/10',
        conditionType: 'RAIN',
        isNight,
        isRaining: true,
        cloudCoverPct: 95,
        radarReflectivityDbz: 25,
        sourceDiagnostic: `Rain Rate: ${rainRate.toFixed(1)} mm/h • Pioggia moderata`
      };
    }

    return {
      icon: CloudRain,
      label: 'Pioggia in corso',
      glowColor: 'text-cyan-400',
      accentBorder: 'border-cyan-500/40',
      bgGlow: 'bg-cyan-500/10',
      conditionType: 'RAIN',
      isNight,
      isRaining: true,
      cloudCoverPct: 90,
      radarReflectivityDbz: 18,
      sourceDiagnostic: `Rain Rate: ${rainRate.toFixed(1)} mm/h • Pioggia attiva prevalente`
    };
  }

  // GERARCHIA DELLE ICONE: NESSUNA PIOGGIA IN CORSO (Rain Rate == 0 mm/h)
  // Estrazione parametri atmosferici live: Umidità Relativa, Temperatura, Dew Point
  const humidity = (pwsData?.humidity != null && !isNaN(pwsData.humidity))
    ? pwsData.humidity
    : (openMeteoData?.relative_humidity_2m ?? openMeteoData?.humidity850Pct ?? 60);

  const temp = (pwsData?.temp != null && !isNaN(pwsData.temp))
    ? pwsData.temp
    : (openMeteoData?.temperature_2m ?? openMeteoData?.t2mC ?? 15.0);

  let dewpt: number;
  if (pwsData?.dewpt != null && !isNaN(pwsData.dewpt)) {
    dewpt = pwsData.dewpt;
  } else if (openMeteoData?.dew_point_2m != null && !isNaN(openMeteoData.dew_point_2m)) {
    dewpt = openMeteoData.dew_point_2m;
  } else {
    // Formula standard di Magnus-Tetens
    const a = 17.27;
    const b = 237.7;
    const clampedHumidity = Math.max(1, Math.min(100, humidity));
    const alpha = ((a * temp) / (b + temp)) + Math.log(clampedHumidity / 100);
    dewpt = (b * alpha) / (a - alpha);
  }

  const tempDewDiff = Math.abs(temp - dewpt);

  // =========================================================================
  // 1. SOGLIA DI ATTIVAZIONE NEBBIA:
  // Imposta l'icona "Nebbia / Foschia Densa" quando si verificano CONTEMPORANEAMENTE:
  // * Rain Rate == 0 mm/h (nessuna pioggia in corso).
  // * Umidità Relativa >= 95%.
  // * Scarto tra Temperatura e Dew Point (|Temperatura - Dew Point|) <= 0.8°C.
  // =========================================================================
  if (rainRate === 0 && humidity >= 95 && tempDewDiff <= 0.8) {
    return {
      icon: CloudFog,
      label: 'Nebbia / Foschia Densa',
      glowColor: isNight ? 'text-slate-300' : 'text-slate-200',
      accentBorder: 'border-slate-400/50',
      bgGlow: 'bg-slate-500/15',
      conditionType: 'FOG',
      isNight,
      isRaining: false,
      cloudCoverPct: 100,
      radarReflectivityDbz: 0,
      sourceDiagnostic: `Umidità: ${humidity}% (≥95%) • |T - Dew Point|: ${tempDewDiff.toFixed(1)}°C (≤0.8°C) • Rain Rate: 0 mm/h • Nebbia / Foschia Densa`
    };
  }

  // =========================================================================
  // 2. GERARCHIA: SE LE CONDIZIONI DI NEBBIA NON SONO SODDISFATTE E Rain Rate == 0:
  // Passa alle normali icone di Nuvoloso/Coperto (Umidità >= 80%) o Sole/Sereno.
  // =========================================================================
  let cloudCoverPct: number = openMeteoData?.cloudCoverPct ?? openMeteoData?.cloud_cover ?? openMeteoData?.current?.cloudCoverPct;
  if (cloudCoverPct == null) {
    cloudCoverPct = humidity >= 80 ? 80 : humidity >= 65 ? 50 : 20;
  }

  const uv = pwsData?.uv ?? openMeteoData?.uvIndex ?? openMeteoData?.uv ?? 0;
  const solarRadiation = pwsData?.solarRadiation ?? openMeteoData?.solarRadiation ?? openMeteoData?.current?.solarRadiation ?? 0;
  const hasHighSolar = !isNight && (uv >= 2.5 || solarRadiation >= 250);

  // A) Sole / Sereno / Poco Nuvoloso (Radiazione/UV presente o nuvolosità < 30%)
  // Prevale sull'umidità mattutina di montagna che spesso supera l'80% anche con cielo limpido
  if (hasHighSolar || cloudCoverPct <= 30) {
    if (cloudCoverPct < 15) {
      return {
        icon: isNight ? Moon : Sun,
        label: isNight ? 'Sereno Notturno' : 'Sole / Sereno',
        glowColor: isNight ? 'text-indigo-200' : 'text-amber-400',
        accentBorder: isNight ? 'border-indigo-500/40' : 'border-amber-500/40',
        bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-amber-500/10',
        conditionType: 'CLEAR',
        isNight,
        isRaining: false,
        cloudCoverPct,
        radarReflectivityDbz: 0,
        sourceDiagnostic: isNight
          ? `Cielo sereno notturno (${cloudCoverPct}% nubi)`
          : `Radiazione Solare: ${solarRadiation} W/m² (UV ${uv}) • Nuvolosità: ${cloudCoverPct}% • Tempo sereno`
      };
    }

    return {
      icon: isNight ? MoonStar : CloudSun,
      label: isNight ? 'Poco Nuvoloso Notturno' : 'Soleggiato / Poco Nuvoloso',
      glowColor: isNight ? 'text-indigo-200' : 'text-amber-300',
      accentBorder: isNight ? 'border-indigo-500/40' : 'border-amber-500/40',
      bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-amber-500/10',
      conditionType: 'PARTLY_CLOUDY',
      isNight,
      isRaining: false,
      cloudCoverPct,
      radarReflectivityDbz: 0,
      sourceDiagnostic: `Nuvolosità: ${cloudCoverPct}% • Radiazione: ${solarRadiation} W/m² • Condizioni stabili`
    };
  }

  // B) Nuvoloso / Coperto (Copertura nuvolosa > 70% o elevata umidità senza irraggiamento solare)
  if (cloudCoverPct > 70 || (humidity >= 85 && !hasHighSolar && solarRadiation < 100)) {
    return {
      icon: isNight ? CloudMoon : Cloud,
      label: isNight ? 'Coperto Notturno' : 'Nuvoloso / Coperto',
      glowColor: isNight ? 'text-slate-300' : 'text-slate-300',
      accentBorder: isNight ? 'border-indigo-500/40' : 'border-slate-500/40',
      bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-slate-500/10',
      conditionType: 'OVERCAST',
      isNight,
      isRaining: false,
      cloudCoverPct,
      radarReflectivityDbz: 0,
      sourceDiagnostic: `Umidità: ${humidity}% • Copertura Nubi: ${cloudCoverPct}% • Assenza precipitazioni`
    };
  }

  // C) Condizione intermedia (30% - 70% nuvolosità)
  return {
    icon: isNight ? CloudMoon : CloudSun,
    label: isNight ? 'Parzialmente Nuvoloso Notturno' : 'Parzialmente Nuvoloso',
    glowColor: isNight ? 'text-indigo-300' : 'text-amber-300',
    accentBorder: isNight ? 'border-indigo-500/40' : 'border-amber-500/40',
    bgGlow: isNight ? 'bg-indigo-500/10' : 'bg-amber-500/10',
    conditionType: 'PARTLY_CLOUDY',
    isNight,
    isRaining: false,
    cloudCoverPct,
    radarReflectivityDbz: 0,
    sourceDiagnostic: `Nuvolosità: ${cloudCoverPct}% • Umidità: ${humidity}%`
  };
}

/**
 * Wrapper retrocompatibile per le chiamate da Header e componenti esistenti
 */
export function sampleWeatherConditionFromRadarAndEcmwf(params: {
  pws?: PwsObservationData | null;
  rainRadar?: RealTimeRainNowcast | null;
  synopticLive?: OpenMeteoSynopticLive | null;
  currentTime?: Date;
}): DynamicWeatherConditionResult {
  return updateLiveWeatherIcon(params.pws, params.synopticLive?.current, params.currentTime);
}
