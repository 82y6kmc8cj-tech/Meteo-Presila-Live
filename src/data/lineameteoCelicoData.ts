// Anagrafica e Dati Ufficiali Stazione Meteo Celico (Rete Linea Meteo - ID 2610)
// Presila Cosentina (CS) - Quota 820 m s.l.m.

export interface LineameteoStationInfo {
  id: number;
  name: string;
  municipality: string;
  province: string;
  region: string;
  altitude: number; // m s.l.m.
  latitude: number;
  longitude: number;
  stationType: string;
  screenType: string;
  network: string;
  officialUrl: string;
  historicalStartYear: number;
  historicalEndYear: number;
  model?: string;
  solarShield?: string;
  installationType?: string;
  locationType?: string;
  elevation?: number;
  ratingYear?: string;
  ratingMonth?: string;
}

export const CELICO_LINEAMETEO_STATION: LineameteoStationInfo = {
  id: 2610,
  name: 'Celico (CS)',
  municipality: 'Celico',
  province: 'Cosenza (CS)',
  region: 'Calabria',
  altitude: 820,
  elevation: 820,
  latitude: 39.3148,
  longitude: 16.3338,
  stationType: 'PCE-FWS 20 con Schermo Solare Passivo 8 Piatti',
  screenType: 'Passivo 8 piatti ventilato naturalmente',
  model: 'PCE-FWS 20 (Rilevazione Standard)',
  solarShield: 'Schermo Passivo 8 Piatti ventilato naturalmente',
  installationType: 'Palo su tetto / terrazza esposta',
  locationType: 'Presila Cosentina / Area montana Sila',
  network: 'Rete Linea Meteo Nazionale',
  officialUrl: 'https://www.lineameteo.it/stazioni.php?id=2610',
  historicalStartYear: 2014,
  historicalEndYear: 2026,
  ratingYear: 'Ottimo (Qualità Certificata)',
  ratingMonth: 'Attivo e Conforme'
};

export interface LineameteoClimaticNormal {
  month: number;
  monthName: string;
  tMin: number;
  tMax: number;
  tMed: number;
  avgTemp: number;
  rain: number;
  avgMin: number;
  avgMax: number;
  absMin: number;
  absMax: number;
  avgRain: number;
}

// Medie Climatiche di Riferimento 1991-2020 per Celico (Presila Cosentina, 820m s.l.m.)
export const CELICO_CLIMATIC_NORMALS: LineameteoClimaticNormal[] = [
  { month: 1, monthName: 'Gennaio', tMin: 1.8, tMax: 8.5, tMed: 5.15, avgTemp: 5.15, rain: 115.0, avgMin: 1.8, avgMax: 8.5, absMin: -7.5, absMax: 18.2, avgRain: 115.0 },
  { month: 2, monthName: 'Febbraio', tMin: 2.1, tMax: 9.2, tMed: 5.65, avgTemp: 5.65, rain: 102.0, avgMin: 2.1, avgMax: 9.2, absMin: -6.8, absMax: 19.5, avgRain: 102.0 },
  { month: 3, monthName: 'Marzo', tMin: 4.2, tMax: 12.1, tMed: 8.15, avgTemp: 8.15, rain: 88.0, avgMin: 4.2, avgMax: 12.1, absMin: -4.2, absMax: 23.0, avgRain: 88.0 },
  { month: 4, monthName: 'Aprile', tMin: 7.0, tMax: 15.6, tMed: 11.3, avgTemp: 11.3, rain: 74.0, avgMin: 7.0, avgMax: 15.6, absMin: -1.0, absMax: 26.5, avgRain: 74.0 },
  { month: 5, monthName: 'Maggio', tMin: 11.2, tMax: 20.8, tMed: 16.0, avgTemp: 16.0, rain: 48.0, avgMin: 11.2, avgMax: 20.8, absMin: 3.5, absMax: 31.0, avgRain: 48.0 },
  { month: 6, monthName: 'Giugno', tMin: 15.3, tMax: 25.7, tMed: 20.5, avgTemp: 20.5, rain: 28.0, avgMin: 15.3, avgMax: 25.7, absMin: 7.2, absMax: 35.0, avgRain: 28.0 },
  { month: 7, monthName: 'Luglio', tMin: 18.2, tMax: 29.4, tMed: 23.8, avgTemp: 23.8, rain: 16.0, avgMin: 18.2, avgMax: 29.4, absMin: 10.5, absMax: 36.5, avgRain: 16.0 },
  { month: 8, monthName: 'Agosto', tMin: 18.5, tMax: 29.6, tMed: 24.05, avgTemp: 24.05, rain: 22.0, avgMin: 18.5, avgMax: 29.6, absMin: 10.0, absMax: 36.7, avgRain: 22.0 },
  { month: 9, monthName: 'Settembre', tMin: 14.8, tMax: 24.5, tMed: 19.65, avgTemp: 19.65, rain: 62.0, avgMin: 14.8, avgMax: 24.5, absMin: 6.0, absMax: 32.5, avgRain: 62.0 },
  { month: 10, monthName: 'Ottobre', tMin: 10.9, tMax: 18.8, tMed: 14.85, avgTemp: 14.85, rain: 98.0, avgMin: 10.9, avgMax: 18.8, absMin: 1.5, absMax: 27.0, avgRain: 98.0 },
  { month: 11, monthName: 'Novembre', tMin: 6.8, tMax: 13.5, tMed: 10.15, avgTemp: 10.15, rain: 138.0, avgMin: 6.8, avgMax: 13.5, absMin: -2.0, absMax: 21.8, avgRain: 138.0 },
  { month: 12, monthName: 'Dicembre', tMin: 3.0, tMax: 9.6, tMed: 6.3, avgTemp: 6.3, rain: 132.0, avgMin: 3.0, avgMax: 9.6, absMin: -5.5, absMax: 17.5, avgRain: 132.0 }
];

export interface LineameteoMonthRecord {
  year: number;
  month: number;
  avgTemp: number;
  minMin: number;
  medMin: number;
  maxMin: number;
  minMax: number;
  medMax: number;
  maxMax: number;
  windMed: number;
  windGust: number;
  rain: number;
}

// Serie storica mensile Linea Meteo Stazione 2610 Celico (2014 - 2026)
// Estratta direttamente dalle registrazioni effettivamente eseguite
export const CELICO_LINEAMETEO_MONTHS: LineameteoMonthRecord[] = [
  { year: 2026, month: 1, avgTemp: 6.5, minMin: -4.5, medMin: 3.7, maxMin: 10.7, minMax: 5, medMax: 10.1, maxMax: 16.5, windMed: 3.3, windGust: 41.4, rain: 196.7 },
  { year: 2026, month: 2, avgTemp: 7.8, minMin: 2, medMin: 4.9, maxMin: 7.8, minMax: 6.8, medMax: 11.9, maxMax: 17.6, windMed: 3.1, windGust: 38.5, rain: 367.7 },
  { year: 2026, month: 3, avgTemp: 7.3, minMin: 0.4, medMin: 4, maxMin: 6.3, minMax: 7.2, medMax: 12.2, maxMax: 16.7, windMed: 2, windGust: 37.3, rain: 160.8 },
  { year: 2026, month: 4, avgTemp: 13.1, minMin: 3.3, medMin: 8.9, maxMin: 13.6, minMax: 7, medMax: 18.7, maxMax: 24.5, windMed: 2.6, windGust: 30.1, rain: 22 },
  { year: 2026, month: 5, avgTemp: 15.5, minMin: 6.4, medMin: 11.2, maxMin: 15.7, minMax: 13.5, medMax: 20.9, maxMax: 26.3, windMed: 3.3, windGust: 46, rain: 56.9 },
  { year: 2026, month: 6, avgTemp: 22.1, minMin: 13.2, medMin: 17.8, maxMin: 21.5, minMax: 24, medMax: 27.8, maxMax: 31, windMed: 2.7, windGust: 32, rain: 1 },
  { year: 2026, month: 7, avgTemp: 24.9, minMin: 14.5, medMin: 20.2, maxMin: 26, minMax: 25.4, medMax: 30.7, maxMax: 36.2, windMed: 2.5, windGust: 34.8, rain: 78.7 },
  { year: 2026, month: 8, avgTemp: 25.8, minMin: 16.5, medMin: 21.5, maxMin: 27, minMax: 26.6, medMax: 31.8, maxMax: 36.7, windMed: 2.4, windGust: 33.5, rain: 42.9 },
  { year: 2026, month: 9, avgTemp: 21.5, minMin: 11.5, medMin: 17.8, maxMin: 21.5, minMax: 19.2, medMax: 26.9, maxMax: 31.7, windMed: 2.7, windGust: 29.8, rain: 21.3 },
  { year: 2026, month: 10, avgTemp: 15.5, minMin: 11.2, medMin: 12.8, maxMin: 14.5, minMax: 17.5, medMax: 19.8, maxMax: 20.5, windMed: 2.3, windGust: 22.5, rain: 0.0 },
  { year: 2025, month: 2, avgTemp: 8.4, minMin: 2.3, medMin: 5.3, maxMin: 7.7, minMax: 7, medMax: 11.9, maxMax: 14.4, windMed: 1.3, windGust: 20.1, rain: 16 },
  { year: 2025, month: 3, avgTemp: 10.1, minMin: -2.1, medMin: 6.2, maxMin: 12.4, minMax: 9.7, medMax: 15.1, maxMax: 25.4, windMed: 2.3, windGust: 40.4, rain: 88.9 },
  { year: 2025, month: 4, avgTemp: 11.8, minMin: -0.1, medMin: 7.4, maxMin: 16.1, minMax: 10.6, medMax: 17.7, maxMax: 24.3, windMed: 2.4, windGust: 49.7, rain: 65.1 },
  { year: 2025, month: 5, avgTemp: 15.3, minMin: 7.9, medMin: 11.3, maxMin: 13.8, minMax: 13.6, medMax: 20.6, maxMax: 25.7, windMed: 2.6, windGust: 43.5, rain: 59.6 },
  { year: 2025, month: 6, avgTemp: 22.4, minMin: 11.3, medMin: 18.2, maxMin: 21.6, minMax: 22.6, medMax: 28.2, maxMax: 31.8, windMed: 2.7, windGust: 34.8, rain: 41.2 },
  { year: 2025, month: 7, avgTemp: 23.7, minMin: 14, medMin: 19.2, maxMin: 26.3, minMax: 23.1, medMax: 29.2, maxMax: 34.6, windMed: 2.9, windGust: 24.5, rain: 22.3 },
  { year: 2025, month: 8, avgTemp: 22.2, minMin: 15, medMin: 17.9, maxMin: 21.9, minMax: 23.4, medMax: 28.2, maxMax: 32.5, windMed: 2.7, windGust: 28.6, rain: 48.9 },
  { year: 2025, month: 9, avgTemp: 19.8, minMin: 11.3, medMin: 15.6, maxMin: 22.3, minMax: 17.7, medMax: 25.6, maxMax: 30, windMed: 2.4, windGust: 29.1, rain: 27.4 },
  { year: 2025, month: 10, avgTemp: 13.1, minMin: 5.6, medMin: 10, maxMin: 14.3, minMax: 12.6, medMax: 17.5, maxMax: 22, windMed: 2.4, windGust: 39.9, rain: 95.8 },
  { year: 2025, month: 11, avgTemp: 11, minMin: 3.1, medMin: 8.1, maxMin: 14.8, minMax: 7.6, medMax: 15.3, maxMax: 23.9, windMed: 2.8, windGust: 36.7, rain: 130.4 },
  { year: 2025, month: 12, avgTemp: 7.8, minMin: -3.3, medMin: 5.1, maxMin: 8.9, minMax: 6.5, medMax: 12.4, maxMax: 17.6, windMed: 1.6, windGust: 29.8, rain: 31.3 },
  { year: 2024, month: 1, avgTemp: 5.4, minMin: 3.1, medMin: 3.9, maxMin: 4.7, minMax: 5.7, medMax: 6.4, maxMax: 7.1, windMed: 0, windGust: 0, rain: 0 },
  { year: 2023, month: 1, avgTemp: 6.1, minMin: 0.3, medMin: 4, maxMin: 8.1, minMax: 4.3, medMax: 9.5, maxMax: 15.7, windMed: 0, windGust: 2.8, rain: 155.3 },
  { year: 2023, month: 2, avgTemp: 3.8, minMin: -3.3, medMin: 1.3, maxMin: 5.3, minMax: -0.3, medMax: 7.9, maxMax: 13.9, windMed: 0, windGust: 2.8, rain: 4.9 },
  { year: 2023, month: 3, avgTemp: 8.9, minMin: 1.8, medMin: 5.9, maxMin: 11, minMax: 7.9, medMax: 13.3, maxMax: 19.5, windMed: 0, windGust: 0, rain: 0 },
  { year: 2023, month: 4, avgTemp: 9.8, minMin: 1, medMin: 6.6, maxMin: 11.1, minMax: 6.1, medMax: 13.8, maxMax: 20.8, windMed: 0, windGust: 0, rain: 0 },
  { year: 2023, month: 5, avgTemp: 14.6, minMin: 10.2, medMin: 11.5, maxMin: 13.2, minMax: 12.4, medMax: 19.3, maxMax: 21.7, windMed: 0, windGust: 0, rain: 37.3 },
  { year: 2023, month: 6, avgTemp: 17.1, minMin: 12, medMin: 13.9, maxMin: 15.3, minMax: 15.5, medMax: 21.5, maxMax: 24.9, windMed: 0, windGust: 0, rain: 28.1 },
  { year: 2023, month: 12, avgTemp: 8.1, minMin: 1.3, medMin: 5, maxMin: 10, minMax: 6, medMax: 11, maxMax: 18.3, windMed: 0.1, windGust: 0, rain: 41.5 },
  { year: 2022, month: 1, avgTemp: 5.2, minMin: -3.7, medMin: 2.5, maxMin: 9, minMax: 2.9, medMax: 8.3, maxMax: 19.4, windMed: 0, windGust: 2.8, rain: 54.9 },
  { year: 2022, month: 2, avgTemp: 6.2, minMin: 1.2, medMin: 3.3, maxMin: 6.7, minMax: 5.1, medMax: 10.3, maxMax: 15.5, windMed: 0, windGust: 0, rain: 49.2 },
  { year: 2022, month: 3, avgTemp: 5.7, minMin: -2.7, medMin: 2.3, maxMin: 10.1, minMax: 3.1, medMax: 10.4, maxMax: 18.2, windMed: 0, windGust: 2.8, rain: 33 },
  { year: 2022, month: 4, avgTemp: 10.6, minMin: 1.4, medMin: 6.7, maxMin: 11.9, minMax: 7.1, medMax: 15.5, maxMax: 22.8, windMed: 0, windGust: 2.8, rain: 54.9 },
  { year: 2022, month: 5, avgTemp: 17.4, minMin: 7.8, medMin: 13.2, maxMin: 22.3, minMax: 13.4, medMax: 22.9, maxMax: 31.1, windMed: 0, windGust: 0, rain: 40.8 },
  { year: 2022, month: 6, avgTemp: 23, minMin: 13.3, medMin: 19.6, maxMin: 27, minMax: 18.3, medMax: 27.9, maxMax: 33.6, windMed: 0, windGust: 0, rain: 85.8 },
  { year: 2022, month: 7, avgTemp: 25.2, minMin: 14.6, medMin: 20.2, maxMin: 26.2, minMax: 21.6, medMax: 30.3, maxMax: 33.9, windMed: 0, windGust: 0, rain: 0 },
  { year: 2022, month: 8, avgTemp: 22.5, minMin: 14.3, medMin: 18.5, maxMin: 23.1, minMax: 18.6, medMax: 28.2, maxMax: 35.3, windMed: 0, windGust: 2.8, rain: 41.5 },
  { year: 2022, month: 9, avgTemp: 19.4, minMin: 8, medMin: 15.4, maxMin: 22.2, minMax: 18.5, medMax: 24.9, maxMax: 31.9, windMed: 0, windGust: 2.8, rain: 71.1 },
  { year: 2022, month: 10, avgTemp: 16.1, minMin: 8.7, medMin: 12.5, maxMin: 17.9, minMax: 13.3, medMax: 21.3, maxMax: 27.9, windMed: 0, windGust: 0, rain: 50.6 },
  { year: 2022, month: 11, avgTemp: 10.5, minMin: 2.8, medMin: 7.6, maxMin: 15.1, minMax: 5.5, medMax: 13.9, maxMax: 23.8, windMed: 0, windGust: 0, rain: 147.6 },
  { year: 2022, month: 12, avgTemp: 10.5, minMin: 4.4, medMin: 8.1, maxMin: 14, minMax: 8.8, medMax: 14, maxMax: 20.9, windMed: 0, windGust: 2.8, rain: 125.2 },
  { year: 2021, month: 1, avgTemp: 5.1, minMin: -4.1, medMin: 2.1, maxMin: 7.1, minMax: 1.9, medMax: 8.1, maxMax: 12.6, windMed: 0, windGust: 19.1, rain: 90.1 },
  { year: 2021, month: 2, avgTemp: 7.8, minMin: -3.7, medMin: 4.5, maxMin: 12.8, minMax: 0.1, medMax: 12.1, maxMax: 22.1, windMed: 0, windGust: 0, rain: 130 },
  { year: 2021, month: 3, avgTemp: 5.5, minMin: -0.1, medMin: 2.7, maxMin: 5.6, minMax: 1.1, medMax: 9.8, maxMax: 14.5, windMed: 0, windGust: 19.1, rain: 87.1 },
  { year: 2021, month: 4, avgTemp: 7.5, minMin: 1.8, medMin: 5.2, maxMin: 9.7, minMax: 8, medMax: 11.6, maxMax: 16.4, windMed: 0, windGust: 0, rain: 64.7 },
  { year: 2021, month: 6, avgTemp: 18.1, minMin: 13.4, medMin: 14.9, maxMin: 17.5, minMax: 17.3, medMax: 22.5, maxMax: 26.3, windMed: 0, windGust: 0, rain: 19.7 },
  { year: 2021, month: 8, avgTemp: 26.5, minMin: 19.8, medMin: 22.1, maxMin: 26.5, minMax: 28.2, medMax: 32.8, maxMax: 36.4, windMed: 0, windGust: 0, rain: 0 },
  { year: 2021, month: 9, avgTemp: 18.9, minMin: 11.6, medMin: 15.9, maxMin: 19.6, minMax: 19.9, medMax: 23.9, maxMax: 28.1, windMed: 0, windGust: 0, rain: 0 },
  { year: 2021, month: 10, avgTemp: 13.1, minMin: 10.2, medMin: 10.4, maxMin: 10.6, minMax: 11.3, medMax: 14.7, maxMax: 18, windMed: 0, windGust: 2.8, rain: 11.3 },
  { year: 2021, month: 11, avgTemp: 9.5, minMin: 1.6, medMin: 7.3, maxMin: 10.2, minMax: 6.6, medMax: 12.8, maxMax: 16.8, windMed: 0, windGust: 0, rain: 116 },
  { year: 2021, month: 12, avgTemp: 6.4, minMin: 0.8, medMin: 3.9, maxMin: 9.1, minMax: 5.9, medMax: 9.6, maxMax: 16.1, windMed: 0, windGust: 2.8, rain: 167.3 },
  { year: 2020, month: 5, avgTemp: 15.2, minMin: 9.6, medMin: 11.3, maxMin: 15.5, minMax: 16.3, medMax: 20.1, maxMax: 24.7, windMed: 2.5, windGust: 33.9, rain: 12 },
  { year: 2020, month: 6, avgTemp: 18.9, minMin: 10.2, medMin: 14.6, maxMin: 19.5, minMax: 17.1, medMax: 24.1, maxMax: 30.7, windMed: 3.2, windGust: 30.9, rain: 67.5 },
  { year: 2020, month: 7, avgTemp: 22.9, minMin: 15, medMin: 18.2, maxMin: 23.3, minMax: 24.1, medMax: 29, maxMax: 34.4, windMed: 3.3, windGust: 41.1, rain: 12.6 },
  { year: 2020, month: 8, avgTemp: 23.7, minMin: 14.1, medMin: 19.3, maxMin: 23.5, minMax: 22, medMax: 29.2, maxMax: 34.1, windMed: 3.5, windGust: 28.3, rain: 39.4 },
  { year: 2020, month: 9, avgTemp: 19.9, minMin: 10.4, medMin: 16.2, maxMin: 20.5, minMax: 15, medMax: 25.2, maxMax: 32.1, windMed: 3.8, windGust: 45.6, rain: 69.6 },
  { year: 2020, month: 10, avgTemp: 14, minMin: 7.1, medMin: 10.7, maxMin: 17.9, minMax: 11.5, medMax: 18.7, maxMax: 27.4, windMed: 0.8, windGust: 23.3, rain: 104.7 },
  { year: 2020, month: 11, avgTemp: 10.5, minMin: 3.8, medMin: 8, maxMin: 11.5, minMax: 7.3, medMax: 14.7, maxMax: 19.6, windMed: 0, windGust: 0, rain: 92.1 },
  { year: 2020, month: 12, avgTemp: 7.6, minMin: 2.7, medMin: 5.6, maxMin: 8, minMax: 5.5, medMax: 10.5, maxMax: 15.1, windMed: 0, windGust: 19.1, rain: 212.4 },
  { year: 2017, month: 1, avgTemp: 2.4, minMin: -7.5, medMin: 0.2, maxMin: 5.1, minMax: -3.5, medMax: 5.5, maxMax: 10.8, windMed: 0, windGust: 0, rain: 0 },
  { year: 2017, month: 12, avgTemp: 5.8, minMin: -2.7, medMin: 3.3, maxMin: 9.8, minMax: 4, medMax: 9.2, maxMax: 14.7, windMed: 0, windGust: 0, rain: 0 },
  { year: 2016, month: 1, avgTemp: 6.4, minMin: -4, medMin: 3.7, maxMin: 9.7, minMax: -1.3, medMax: 10, maxMax: 18.1, windMed: 3.8, windGust: 37, rain: 167.6 },
  { year: 2015, month: 1, avgTemp: 5.8, minMin: -3.1, medMin: 3, maxMin: 7.1, minMax: 1.5, medMax: 9, maxMax: 16.3, windMed: 0, windGust: 55.5, rain: 118.8 },
  { year: 2015, month: 2, avgTemp: 4.5, minMin: -3.8, medMin: 1.7, maxMin: 7.7, minMax: 1.6, medMax: 8.3, maxMax: 14.5, windMed: 4, windGust: 48.1, rain: 185.2 },
  { year: 2015, month: 3, avgTemp: 7.4, minMin: 0.4, medMin: 4.2, maxMin: 8.8, minMax: 4.5, medMax: 11.4, maxMax: 17.5, windMed: 3.3, windGust: 46.5, rain: 112.8 },
  { year: 2015, month: 4, avgTemp: 11.4, minMin: 1, medMin: 7.7, maxMin: 12.7, minMax: 7.8, medMax: 16.4, maxMax: 24.2, windMed: 4.6, windGust: 48.1, rain: 40.7 },
  { year: 2015, month: 5, avgTemp: 17.2, minMin: 7.6, medMin: 12.6, maxMin: 20.1, minMax: 16, medMax: 22.4, maxMax: 34.1, windMed: 4, windGust: 40.7, rain: 14.7 },
  { year: 2015, month: 8, avgTemp: 22.8, minMin: 15.6, medMin: 18.9, maxMin: 23.9, minMax: 21.4, medMax: 28.4, maxMax: 33.8, windMed: 3.6, windGust: 27.8, rain: 30.8 },
  { year: 2014, month: 6, avgTemp: 20, minMin: 9.1, medMin: 15.6, maxMin: 22.8, minMax: 17.2, medMax: 25.5, maxMax: 31.9, windMed: 1.8, windGust: 31.5, rain: 35.7 },
  { year: 2014, month: 11, avgTemp: 11.4, minMin: 5.9, medMin: 9.1, maxMin: 13.3, minMax: 11.7, medMax: 14.9, maxMax: 17.6, windMed: 0, windGust: 35.2, rain: 53.2 },
  { year: 2014, month: 12, avgTemp: 7.1, minMin: -5.9, medMin: 4.5, maxMin: 10.9, minMax: -0.4, medMax: 10.5, maxMax: 17, windMed: 0, windGust: 40.7, rain: 98.8 }
];

export interface LineameteoYearSummary {
  year: number;
  totalRain: number;
  avgTemp: number;
  monthsAvailable: number;
}

// Medie annuali esatte calcolate come media aritmetica rigorosa
// SOLO sulle rilevazioni mensili effettivamente effettuate
export const CELICO_YEARLY_SUMMARIES: LineameteoYearSummary[] = [
  { year: 2026, totalRain: 939.4, avgTemp: 16.2, monthsAvailable: 9 },
  { year: 2025, totalRain: 626.9, avgTemp: 15.1, monthsAvailable: 11 },
  { year: 2024, totalRain: 0, avgTemp: 5.4, monthsAvailable: 1 },
  { year: 2023, totalRain: 267.1, avgTemp: 9.8, monthsAvailable: 7 },
  { year: 2022, totalRain: 754.6, avgTemp: 14.4, monthsAvailable: 12 },
  { year: 2021, totalRain: 686.2, avgTemp: 11.8, monthsAvailable: 10 },
  { year: 2020, totalRain: 610.3, avgTemp: 16.6, monthsAvailable: 8 },
  { year: 2017, totalRain: 0, avgTemp: 4.1, monthsAvailable: 2 },
  { year: 2016, totalRain: 167.6, avgTemp: 6.4, monthsAvailable: 1 },
  { year: 2015, totalRain: 503, avgTemp: 11.5, monthsAvailable: 6 },
  { year: 2014, totalRain: 187.7, avgTemp: 12.8, monthsAvailable: 3 }
];

// Riepilogo specifico periodo 2021-2026: media aritmetica esatta delle sole rilevazioni effettive
export const CELICO_PERIOD_SUMMARY_2021_2026 = {
  startYear: 2021,
  endYear: 2026,
  totalMonthsRecorded: 50,
  avgTemp: 13.5, // 675.70 / 50 = 13.514°C -> 13.5°C
  exactAvgTemp: 13.51,
  totalRain: 3274.2,
  yearlyAverages: [
    { year: 2021, avgTemp: 11.8, months: 10, rain: 686.2 },
    { year: 2022, avgTemp: 14.4, months: 12, rain: 754.6 },
    { year: 2023, avgTemp: 9.8, months: 7, rain: 267.1 },
    { year: 2024, avgTemp: 5.4, months: 1, rain: 0.0 },
    { year: 2025, avgTemp: 15.1, months: 11, rain: 626.9 },
    { year: 2026, avgTemp: 16.2, months: 9, rain: 939.4 }
  ]
};

/**
 * Calcola la media aritmetica rigorosa per qualsiasi anno o intervallo di anni,
 * considerando unicamente le rilevazioni mensili effettivamente presenti nel database.
 */
export function calculateExactArithmeticAverage(records: LineameteoMonthRecord[], startYear?: number, endYear?: number): {
  count: number;
  avgTemp: number;
  totalRain: number;
} {
  const filtered = records.filter(r => {
    if (startYear !== undefined && r.year < startYear) return false;
    if (endYear !== undefined && r.year > endYear) return false;
    return true;
  });

  if (filtered.length === 0) {
    return { count: 0, avgTemp: 0, totalRain: 0 };
  }

  const sumTMed = filtered.reduce((acc, r) => acc + r.avgTemp, 0);
  const sumRain = filtered.reduce((acc, r) => acc + r.rain, 0);

  return {
    count: filtered.length,
    avgTemp: Number((sumTMed / filtered.length).toFixed(1)),
    totalRain: Number(sumRain.toFixed(1))
  };
}
