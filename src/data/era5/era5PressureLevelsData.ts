import { ERA5PressureLevelObservation, AtmosphericPressureLevel } from '../../types';

export interface SynopticAtmosphericProfile {
  date: string;
  t850: number; // °C
  z850: number; // gpm
  wind850Speed: number; // km/h
  wind850Dir: string;
  airMassType: 'Artica' | 'Polare Marittima' | 'Continentale Fredda' | 'Subtropicale Continentale' | 'Mediterranea Umida';
  thermalAdvection: 'Forte Calda' | 'Moderata Calda' | 'Neutra' | 'Moderata Fredda' | 'Forte Fredda';

  t700: number; // °C
  z700: number; // gpm
  rh700: number; // %
  orographicStauLikelihood: 'Bassa' | 'Moderata' | 'Elevata (Stau Presila Occidentale)' | 'Elevata (Stau Ionico)';

  t500: number; // °C
  z500: number; // gpm
  z500Anomaly: number; // gpm vs climo 1991-2020
  synopticPattern500: 'Saccatura Atlantica' | 'Cut-Off Mediterraneo' | 'Goccia Fredda' | 'Promontorio Subtropicale Africano' | 'Blocco Scandinavo / Omega' | 'Flusso Zonale Libero';

  wind300SpeedKmh: number; // km/h
  jetStreamPosition: 'A nord della Calabria' | 'Sulla Calabria (Jet Streak Attivo)' | 'A sud della Calabria' | 'Ondulazione Meriodionale Pronunciata';
  divergenceInAltitude: 'Neutra' | 'Divergenza Positiva (Ciclogenesi)' | 'Convergenza (Subsidenza)';
}

// Representative historical pressure profiles spanning major synoptic regimes (1940 to 2026)
export const HISTORICAL_PRESSURE_PROFILES: SynopticAtmosphericProfile[] = [
  {
    date: '2026-08-12',
    t850: 25.8,
    z850: 1540,
    wind850Speed: 24,
    wind850Dir: 'SW',
    airMassType: 'Subtropicale Continentale',
    thermalAdvection: 'Forte Calda',
    t700: 11.2,
    z700: 3180,
    rh700: 22,
    orographicStauLikelihood: 'Bassa',
    t500: -8.5,
    z500: 5920,
    z500Anomaly: +180,
    synopticPattern500: 'Promontorio Subtropicale Africano',
    wind300SpeedKmh: 65,
    jetStreamPosition: 'A nord della Calabria',
    divergenceInAltitude: 'Convergenza (Subsidenza)'
  },
  {
    date: '2026-02-14',
    t850: 3.2,
    z850: 1420,
    wind850Speed: 58,
    wind850Dir: 'W',
    airMassType: 'Mediterranea Umida',
    thermalAdvection: 'Neutra',
    t700: -3.8,
    z700: 2980,
    rh700: 94,
    orographicStauLikelihood: 'Elevata (Stau Presila Occidentale)',
    t500: -24.5,
    z500: 5460,
    z500Anomaly: -110,
    synopticPattern500: 'Saccatura Atlantica',
    wind300SpeedKmh: 165,
    jetStreamPosition: 'Sulla Calabria (Jet Streak Attivo)',
    divergenceInAltitude: 'Divergenza Positiva (Ciclogenesi)'
  },
  {
    date: '2023-07-24',
    t850: 26.5,
    z850: 1555,
    wind850Speed: 28,
    wind850Dir: 'SSW',
    airMassType: 'Subtropicale Continentale',
    thermalAdvection: 'Forte Calda',
    t700: 12.0,
    z700: 3200,
    rh700: 18,
    orographicStauLikelihood: 'Bassa',
    t500: -7.2,
    z500: 5950,
    z500Anomaly: +210,
    synopticPattern500: 'Promontorio Subtropicale Africano',
    wind300SpeedKmh: 55,
    jetStreamPosition: 'A nord della Calabria',
    divergenceInAltitude: 'Convergenza (Subsidenza)'
  },
  {
    date: '2023-02-07',
    t850: -7.8,
    z850: 1460,
    wind850Speed: 48,
    wind850Dir: 'NE',
    airMassType: 'Continentale Fredda',
    thermalAdvection: 'Forte Fredda',
    t700: -14.2,
    z700: 2990,
    rh700: 82,
    orographicStauLikelihood: 'Elevata (Stau Ionico)',
    t500: -32.0,
    z500: 5380,
    z500Anomaly: -190,
    synopticPattern500: 'Cut-Off Mediterraneo',
    wind300SpeedKmh: 140,
    jetStreamPosition: 'Sulla Calabria (Jet Streak Attivo)',
    divergenceInAltitude: 'Divergenza Positiva (Ciclogenesi)'
  },
  {
    date: '2017-01-07',
    t850: -12.5,
    z850: 1430,
    wind850Speed: 62,
    wind850Dir: 'NNE',
    airMassType: 'Artica',
    thermalAdvection: 'Forte Fredda',
    t700: -18.5,
    z700: 2940,
    rh700: 88,
    orographicStauLikelihood: 'Elevata (Stau Ionico)',
    t500: -36.0,
    z500: 5290,
    z500Anomaly: -280,
    synopticPattern500: 'Goccia Fredda',
    wind300SpeedKmh: 185,
    jetStreamPosition: 'Sulla Calabria (Jet Streak Attivo)',
    divergenceInAltitude: 'Divergenza Positiva (Ciclogenesi)'
  },
  {
    date: '1985-01-09',
    t850: -14.2,
    z850: 1410,
    wind850Speed: 55,
    wind850Dir: 'ENE',
    airMassType: 'Artica',
    thermalAdvection: 'Forte Fredda',
    t700: -20.2,
    z700: 2910,
    rh700: 85,
    orographicStauLikelihood: 'Elevata (Stau Ionico)',
    t500: -38.5,
    z500: 5210,
    z500Anomaly: -340,
    synopticPattern500: 'Blocco Scandinavo / Omega',
    wind300SpeedKmh: 195,
    jetStreamPosition: 'Ondulazione Meriodionale Pronunciata',
    divergenceInAltitude: 'Divergenza Positiva (Ciclogenesi)'
  },
  {
    date: '1956-02-04',
    t850: -13.8,
    z850: 1415,
    wind850Speed: 68,
    wind850Dir: 'NE',
    airMassType: 'Artica',
    thermalAdvection: 'Forte Fredda',
    t700: -19.6,
    z700: 2920,
    rh700: 90,
    orographicStauLikelihood: 'Elevata (Stau Ionico)',
    t500: -37.8,
    z500: 5230,
    z500Anomaly: -320,
    synopticPattern500: 'Blocco Scandinavo / Omega',
    wind300SpeedKmh: 210,
    jetStreamPosition: 'Ondulazione Meriodionale Pronunciata',
    divergenceInAltitude: 'Divergenza Positiva (Ciclogenesi)'
  }
];

/**
 * Classifies an air mass based on 850 hPa Temperature and Wind Vector
 */
export function classifyAirMass(t850: number, windDirDeg: number, season: string): 'Artica' | 'Polare Marittima' | 'Continentale Fredda' | 'Subtropicale Continentale' | 'Mediterranea Umida' {
  if (t850 <= -6) {
    if (windDirDeg >= 350 || windDirDeg <= 70) return 'Artica';
    return 'Continentale Fredda';
  }
  if (t850 >= 18) {
    return 'Subtropicale Continentale';
  }
  if (windDirDeg >= 220 && windDirDeg <= 320) {
    return t850 < 8 ? 'Polare Marittima' : 'Mediterranea Umida';
  }
  return 'Mediterranea Umida';
}
