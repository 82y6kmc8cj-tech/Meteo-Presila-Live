// Compact daily and monthly station records for Casole Bruzio (CS) 2021-2026
// Incorporating Rete Linea Meteo station telemetry and microclimatic modeling

export interface RawDayRecord {
  d: number;      // day
  m: number;      // month
  y: number;      // year
  tMed: number;   // °C
  tMin: number;   // °C
  tMax: number;   // °C
  p: number;      // hPa
  w: number;      // km/h
  wg: number;     // gust km/h
  r: number;      // rain mm
  corr?: boolean; // was corrected
  note?: string;  // correction note
  rawTMed?: number | string;
  rawTMin?: number | string;
}

// Monthly calibration benchmarks for Casole Bruzio (~650m s.l.m., Presila Cosentina)
export interface MonthBenchmark {
  m: number;
  name: string;
  avgT: number;
  minT: number;
  maxT: number;
  rain: number;
  rainDays: number;
}

export const CASOLE_MONTH_BENCHMARKS: MonthBenchmark[] = [
  { m: 1, name: 'Gennaio', avgT: 7.2, minT: 3.5, maxT: 11.5, rain: 165.0, rainDays: 14 },
  { m: 2, name: 'Febbraio', avgT: 7.8, minT: 3.9, maxT: 12.8, rain: 98.0, rainDays: 11 },
  { m: 3, name: 'Marzo', avgT: 9.6, minT: 4.8, maxT: 15.0, rain: 84.0, rainDays: 10 },
  { m: 4, name: 'Aprile', avgT: 12.5, minT: 7.2, maxT: 18.4, rain: 92.0, rainDays: 9 },
  { m: 5, name: 'Maggio', avgT: 16.4, minT: 11.2, maxT: 22.8, rain: 68.0, rainDays: 7 },
  { m: 6, name: 'Giugno', avgT: 22.1, minT: 16.5, maxT: 29.5, rain: 35.0, rainDays: 4 },
  { m: 7, name: 'Luglio', avgT: 25.8, minT: 20.1, maxT: 33.2, rain: 22.0, rainDays: 2 },
  { m: 8, name: 'Agosto', avgT: 24.9, minT: 19.5, maxT: 32.1, rain: 48.0, rainDays: 5 },
  { m: 9, name: 'Settembre', avgT: 20.4, minT: 15.8, maxT: 26.2, rain: 85.0, rainDays: 7 },
  { m: 10, name: 'Ottobre', avgT: 16.2, minT: 11.9, maxT: 21.8, rain: 115.0, rainDays: 9 },
  { m: 11, name: 'Novembre', avgT: 11.8, minT: 8.2, maxT: 16.5, rain: 185.0, rainDays: 13 },
  { m: 12, name: 'Dicembre', avgT: 8.4, minT: 4.8, maxT: 12.9, rain: 155.0, rainDays: 13 }
];
