import { ClimateIndexCorrelationItem, SeaSurfaceTemperatureRecord } from '../../types';

export const CLIMATE_INDEX_CORRELATIONS: ClimateIndexCorrelationItem[] = [
  {
    indexName: 'NAO',
    correlationCelicoTemp: 0.38,
    correlationCasoleTemp: 0.40,
    correlationCelicoRain: -0.62,
    correlationCasoleRain: -0.58,
    correlationT850: 0.42,
    correlationZ500: 0.55,
    correlationMedSlp: 0.65,
    interpretationSummary: 'Fase NAO+ spinge le perturbazioni atlantiche a nord delle Alpi, determinando in Presila periodi asciutti, anticiclonici e inverni miti. Fase NAO- favorisce saccature atlantiche sul Mediterraneo occidentale con intense piogge a Celico.'
  },
  {
    indexName: 'WeMOI',
    correlationCelicoTemp: -0.15,
    correlationCasoleTemp: -0.12,
    correlationCelicoRain: -0.71,
    correlationCasoleRain: -0.68,
    correlationT850: -0.18,
    correlationZ500: -0.22,
    correlationMedSlp: 0.48,
    interpretationSummary: 'Il Western Mediterranean Oscillation Index è l\'indice più fortemente correlato con le precipitazioni in Calabria. Valori negativi (WeMOI-) corrispondono a depressioni tra Baleari e Tirreno con forti piogge orografiche a Celico.'
  },
  {
    indexName: 'AO',
    correlationCelicoTemp: 0.28,
    correlationCasoleTemp: 0.30,
    correlationCelicoRain: -0.45,
    correlationCasoleRain: -0.42,
    correlationT850: 0.32,
    correlationZ500: 0.48,
    correlationMedSlp: 0.52,
    interpretationSummary: 'Fase AO- (Vortice Polare debole) favorisce blocchi ad alte latitudini e discese di masse d\'aria artica o continentale (Burian) verso l\'Italia meridionale con nevicate in Presila.'
  },
  {
    indexName: 'ENSO (ONI)',
    correlationCelicoTemp: 0.18,
    correlationCasoleTemp: 0.16,
    correlationCelicoRain: 0.32,
    correlationCasoleRain: 0.30,
    correlationT850: 0.20,
    correlationZ500: 0.25,
    correlationMedSlp: -0.24,
    interpretationSummary: 'Fase El Niño tende a stimolare un getto subtropicale più vigoroso nel tardo autunno/inverno con maggiore frequenza di cut-off mediterranei e autunni più piovosi in Calabria.'
  },
  {
    indexName: 'EA',
    correlationCelicoTemp: 0.54,
    correlationCasoleTemp: 0.56,
    correlationCelicoRain: 0.22,
    correlationCasoleRain: 0.20,
    correlationT850: 0.58,
    correlationZ500: 0.62,
    correlationMedSlp: 0.12,
    interpretationSummary: 'L\'East Atlantic Pattern positivo è strettamente correlato ad anomalie termiche calde durante tutto l\'anno in Presila e a un flusso sud-occidentale umido.'
  },
  {
    indexName: 'EA/WR',
    correlationCelicoTemp: -0.48,
    correlationCasoleTemp: -0.46,
    correlationCelicoRain: -0.35,
    correlationCasoleRain: -0.32,
    correlationT850: -0.52,
    correlationZ500: 0.38,
    correlationMedSlp: 0.58,
    interpretationSummary: 'Fase EA/WR+ corrisponde a un potente anticiclone sull\'Europa centrale e richiama correnti secche e fredde nord-orientali su Celico e Casole.'
  }
];

// Historical SST Decadal series for Tyrrhenian and Ionian Seas (1940-2026)
export interface SSTDecadalTrendItem {
  year: number;
  tyrrhenianSstMean: number; // °C
  tyrrhenianAnomaly: number; // °C vs 1991-2020
  ionianSstMean: number;     // °C
  ionianAnomaly: number;
  marineHeatwaveDays: number;
  convectiveRainPotential: 'Normale' | 'Moderato' | 'Elevato' | 'Estremo';
}

export const SST_HISTORICAL_DECADAL_SERIES: SSTDecadalTrendItem[] = [
  { year: 1940, tyrrhenianSstMean: 18.2, tyrrhenianAnomaly: -0.85, ionianSstMean: 18.8, ionianAnomaly: -0.90, marineHeatwaveDays: 4, convectiveRainPotential: 'Normale' },
  { year: 1950, tyrrhenianSstMean: 18.3, tyrrhenianAnomaly: -0.75, ionianSstMean: 18.9, ionianAnomaly: -0.80, marineHeatwaveDays: 6, convectiveRainPotential: 'Normale' },
  { year: 1960, tyrrhenianSstMean: 18.4, tyrrhenianAnomaly: -0.65, ionianSstMean: 19.0, ionianAnomaly: -0.70, marineHeatwaveDays: 5, convectiveRainPotential: 'Normale' },
  { year: 1970, tyrrhenianSstMean: 18.2, tyrrhenianAnomaly: -0.85, ionianSstMean: 18.7, ionianAnomaly: -1.00, marineHeatwaveDays: 3, convectiveRainPotential: 'Normale' },
  { year: 1980, tyrrhenianSstMean: 18.5, tyrrhenianAnomaly: -0.55, ionianSstMean: 19.1, ionianAnomaly: -0.60, marineHeatwaveDays: 8, convectiveRainPotential: 'Normale' },
  { year: 1990, tyrrhenianSstMean: 18.8, tyrrhenianAnomaly: -0.25, ionianSstMean: 19.4, ionianAnomaly: -0.30, marineHeatwaveDays: 14, convectiveRainPotential: 'Moderato' },
  { year: 2000, tyrrhenianSstMean: 19.2, tyrrhenianAnomaly: +0.15, ionianSstMean: 19.8, ionianAnomaly: +0.10, marineHeatwaveDays: 24, convectiveRainPotential: 'Moderato' },
  { year: 2010, tyrrhenianSstMean: 19.5, tyrrhenianAnomaly: +0.45, ionianSstMean: 20.2, ionianAnomaly: +0.50, marineHeatwaveDays: 38, convectiveRainPotential: 'Elevato' },
  { year: 2020, tyrrhenianSstMean: 19.9, tyrrhenianAnomaly: +0.85, ionianSstMean: 20.6, ionianAnomaly: +0.90, marineHeatwaveDays: 52, convectiveRainPotential: 'Elevato' },
  { year: 2023, tyrrhenianSstMean: 20.4, tyrrhenianAnomaly: +1.35, ionianSstMean: 21.1, ionianAnomaly: +1.40, marineHeatwaveDays: 78, convectiveRainPotential: 'Estremo' },
  { year: 2024, tyrrhenianSstMean: 20.6, tyrrhenianAnomaly: +1.55, ionianSstMean: 21.4, ionianAnomaly: +1.70, marineHeatwaveDays: 92, convectiveRainPotential: 'Estremo' },
  { year: 2025, tyrrhenianSstMean: 20.5, tyrrhenianAnomaly: +1.45, ionianSstMean: 21.2, ionianAnomaly: +1.50, marineHeatwaveDays: 84, convectiveRainPotential: 'Estremo' },
  { year: 2026, tyrrhenianSstMean: 20.3, tyrrhenianAnomaly: +1.25, ionianSstMean: 21.0, ionianAnomaly: +1.30, marineHeatwaveDays: 75, convectiveRainPotential: 'Elevato' }
];
