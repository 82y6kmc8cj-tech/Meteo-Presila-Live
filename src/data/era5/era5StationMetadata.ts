import { ERA5StationMetadata } from '../../types';

export const CELICO_ERA5_METADATA: ERA5StationMetadata = {
  id: 'celico_era5',
  name: 'Celico (CS) - Stazione #2610 vs Griglia ERA5',
  stationRealElevation: 820,
  stationRealCoords: { lat: 39.317, lon: 16.333 },
  era5GridPointCoords: { lat: 39.250, lon: 16.250 },
  era5ModelElevation: 520, // Media orografica della cella ERA5 a 0.25° (~28 km)
  elevationDelta: 300, // Celico reale è 300 metri più in alto dell'orografia media del modello
  gridCellResolution: '0.25° x 0.25° (~27.8 km N-S x 21.6 km E-W)',
  periodAvailable: '1940-01-01 -> Oggi'
};

export const CASOLE_ERA5_METADATA: ERA5StationMetadata = {
  id: 'casole_era5',
  name: 'Casole Bruzio (CS) - Stazione vs Griglia ERA5',
  stationRealElevation: 650,
  stationRealCoords: { lat: 39.290, lon: 16.315 },
  era5GridPointCoords: { lat: 39.250, lon: 16.250 },
  era5ModelElevation: 520,
  elevationDelta: 130, // Casole reale è 130 metri più in alto del piano medio della cella ERA5
  gridCellResolution: '0.25° x 0.25° (~27.8 km N-S x 21.6 km E-W)',
  periodAvailable: '1940-01-01 -> Oggi'
};

/**
 * Standard environmental lapse rate: 6.5 °C / 1000 m (0.0065 °C / m)
 * Used to calculate the thermal correction from the 0.25° model orography to real station elevation.
 */
export const STANDARD_LAPSE_RATE_C_PER_M = 0.0065;

export function calculateLapseRateCorrection(elevationDeltaMeters: number): number {
  return Number((elevationDeltaMeters * STANDARD_LAPSE_RATE_C_PER_M).toFixed(2));
}

/**
 * Barometric formula correction for sea-level pressure vs station elevation
 */
export function calculateBarometricPressureAtElevation(slpHpa: number, elevationMeters: number, tempC: number): number {
  const tempK = tempC + 273.15;
  const pStation = slpHpa * Math.exp((-9.80665 * 0.0289644 * elevationMeters) / (8.3144598 * tempK));
  return Number(pStation.toFixed(1));
}
