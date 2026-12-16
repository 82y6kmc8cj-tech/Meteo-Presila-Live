/**
 * Solar Astronomical Calculator for Presila Cosentina
 * Coordinates: Latitude 39.30° N, Longitude 16.35° E (Casole Bruzio / Celico, ~750m s.l.m.)
 * Calculates precise astronomical sunrise, sunset, solar noon, and current daytime status.
 */

export interface SolarTimes {
  sunrise: Date;
  sunset: Date;
  solarNoon: Date;
  sunriseFormatted: string;
  sunsetFormatted: string;
  solarNoonFormatted: string;
  isDaytime: boolean;
  latitude: number;
  longitude: number;
}

export const PRESILA_COORDINATES = {
  latitude: 39.30,
  longitude: 16.35,
  elevationMeters: 750
};

/**
 * Calculates exact astronomical sunrise and sunset for Casole Bruzio / Celico (39.30°N, 16.35°E)
 * using standard NOAA solar calculations with atmospheric refraction and altitude correction.
 */
export function calculatePresilaSolarTimes(date: Date = new Date()): SolarTimes {
  const lat = PRESILA_COORDINATES.latitude;
  const lon = PRESILA_COORDINATES.longitude;
  const elevM = PRESILA_COORDINATES.elevationMeters;

  // Estrazione componenti data nel fuso orario locale di riferimento (Europe/Rome per Presila Cosentina)
  let y = date.getFullYear();
  let m = date.getMonth();
  let d = date.getDate();

  try {
    const romeParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(date);

    const yearVal = romeParts.find(p => p.type === 'year')?.value;
    const monthVal = romeParts.find(p => p.type === 'month')?.value;
    const dayVal = romeParts.find(p => p.type === 'day')?.value;

    if (yearVal && monthVal && dayVal) {
      y = Number(yearVal);
      m = Number(monthVal) - 1;
      d = Number(dayVal);
    }
  } catch {
    // Fallback standard su ora di sistema
  }

  // Giorno dell'anno astronomico (1 - 366)
  const startOfYear = new Date(Date.UTC(y, 0, 1));
  const currentUtcDay = new Date(Date.UTC(y, m, d));
  const dayOfYear = Math.floor((currentUtcDay.getTime() - startOfYear.getTime()) / 86400000) + 1;

  // Fractional year in radians
  const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + 0.5);

  // Equation of Time (EoT in minutes)
  const eot = 229.18 * (
    0.000075 +
    0.001868 * Math.cos(gamma) -
    0.032077 * Math.sin(gamma) -
    0.014615 * Math.cos(2 * gamma) -
    0.040849 * Math.sin(2 * gamma)
  );

  // Solar Declination Angle (delta in radians)
  const delta = (
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma)
  );

  const latRad = lat * (Math.PI / 180);

  // Zenith angle: 90.833° standard + altitude depression dip = 0.0347 * sqrt(height_meters) degrees
  const horizonDipDeg = 0.0347 * Math.sqrt(Math.max(0, elevM));
  const zenithDeg = 90.833 + horizonDipDeg;
  const zenithRad = zenithDeg * (Math.PI / 180);

  // Solar Hour Angle H0
  const cosH0 = (Math.cos(zenithRad) - Math.sin(latRad) * Math.sin(delta)) / (Math.cos(latRad) * Math.cos(delta));
  const clampedCosH0 = Math.max(-1, Math.min(1, cosH0));
  const h0Deg = Math.acos(clampedCosH0) * (180 / Math.PI);

  // Solar Noon, Sunrise and Sunset in UTC minutes from midnight
  const noonUtcMinutes = 720 - 4 * lon - eot;
  const sunriseUtcMinutes = noonUtcMinutes - 4 * h0Deg;
  const sunsetUtcMinutes = noonUtcMinutes + 4 * h0Deg;

  // Convert to UTC Date objects on the current date
  const sunrise = new Date(Date.UTC(y, m, d, 0, Math.round(sunriseUtcMinutes), 0));
  const sunset = new Date(Date.UTC(y, m, d, 0, Math.round(sunsetUtcMinutes), 0));
  const solarNoon = new Date(Date.UTC(y, m, d, 0, Math.round(noonUtcMinutes), 0));

  // Confronto orario astronomico assoluto: giorno tra alba e tramonto, notte fuori dall'intervallo
  const nowMs = date.getTime();
  const isDaytime = nowMs >= sunrise.getTime() && nowMs < sunset.getTime();

  // Format strings in 24h format for local time display (Europe/Rome)
  const formatTime = (dObj: Date): string => {
    try {
      return dObj.toLocaleTimeString('it-IT', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Rome'
      });
    } catch {
      return `${String(dObj.getHours()).padStart(2, '0')}:${String(dObj.getMinutes()).padStart(2, '0')}`;
    }
  };

  return {
    sunrise,
    sunset,
    solarNoon,
    sunriseFormatted: formatTime(sunrise),
    sunsetFormatted: formatTime(sunset),
    solarNoonFormatted: formatTime(solarNoon),
    isDaytime,
    latitude: lat,
    longitude: lon
  };
}
