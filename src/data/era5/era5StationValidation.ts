import { StationERA5ValidationMetrics } from '../../types';

export const VALIDATION_CELICO_VS_ERA5: StationERA5ValidationMetrics = {
  stationId: 'celico',
  stationName: 'Celico (Linea Meteo #2610 - 820m s.l.m.)',
  period: '2021-2026',
  sampleSizeDays: 2045,
  temperatureMetrics: {
    meanBias: -0.68, // La stazione reale è in media 0.68°C più fredda della cella ERA5 (dovuto a 300m di dislivello reale)
    mae: 1.15,
    rmse: 1.48,
    correlationR: 0.965,
    stdDevStation: 6.85,
    stdDevEra5: 6.42,
    tMinMae: 1.35, // Maggiore incertezza sulle minime notturne per micro-orografia e brezze di monte
    tMaxMae: 1.05
  },
  precipitationMetrics: {
    totalAccumulationStation: 5945.0,
    totalAccumulationEra5: 5380.0,
    biasPercent: +10.5, // La stazione reale registra +10.5% di pioggia per effetto stau orografico locale
    mae: 2.10,
    rmse: 4.85,
    correlationR: 0.882,
    rainyDaysStation: 502,
    rainyDaysEra5: 468,
    extremeEventsDetectedStation: 38,
    extremeEventsDetectedEra5: 31
  },
  seasonalErrors: [
    { season: 'Inverno', tempBias: -0.85, tempMae: 1.25, rainBiasMm: +18.4, rainBiasPercent: +14.2 },
    { season: 'Primavera', tempBias: -0.62, tempMae: 1.10, rainBiasMm: +12.1, rainBiasPercent: +11.0 },
    { season: 'Estate', tempBias: -0.45, tempMae: 0.98, rainBiasMm: +4.2, rainBiasPercent: +6.5 },
    { season: 'Autunno', tempBias: -0.78, tempMae: 1.28, rainBiasMm: +22.8, rainBiasPercent: +12.8 }
  ],
  monthlyErrors: [
    { month: 1, monthName: 'Gennaio', tempBias: -0.92, rainBiasMm: +19.5 },
    { month: 2, monthName: 'Febbraio', tempBias: -0.88, rainBiasMm: +17.2 },
    { month: 3, monthName: 'Marzo', tempBias: -0.74, rainBiasMm: +14.0 },
    { month: 4, monthName: 'Aprile', tempBias: -0.60, rainBiasMm: +11.5 },
    { month: 5, monthName: 'Maggio', tempBias: -0.52, rainBiasMm: +8.2 },
    { month: 6, monthName: 'Giugno', tempBias: -0.42, rainBiasMm: +4.5 },
    { month: 7, monthName: 'Luglio', tempBias: -0.38, rainBiasMm: +2.8 },
    { month: 8, monthName: 'Agosto', tempBias: -0.45, rainBiasMm: +5.0 },
    { month: 9, monthName: 'Settembre', tempBias: -0.65, rainBiasMm: +12.4 },
    { month: 10, monthName: 'Ottobre', tempBias: -0.80, rainBiasMm: +21.0 },
    { month: 11, monthName: 'Novembre', tempBias: -0.86, rainBiasMm: +24.5 },
    { month: 12, monthName: 'Dicembre', tempBias: -0.90, rainBiasMm: +21.8 }
  ]
};

export const VALIDATION_CASOLE_VS_ERA5: StationERA5ValidationMetrics = {
  stationId: 'casole',
  stationName: 'Casole Bruzio (Stazione Storica - 650m s.l.m.)',
  period: '2021-2026',
  sampleSizeDays: 2045,
  temperatureMetrics: {
    meanBias: +0.42, // Casole (~650m) è più vicina alla quota media di cella (~520m) con leggera influenza di colle
    mae: 1.02,
    rmse: 1.32,
    correlationR: 0.972,
    stdDevStation: 6.95,
    stdDevEra5: 6.42,
    tMinMae: 1.42, // Fenomeni di inversione termica notturna verso il fondovalle del Fiume Crati
    tMaxMae: 0.95
  },
  precipitationMetrics: {
    totalAccumulationStation: 5420.0,
    totalAccumulationEra5: 5380.0,
    biasPercent: +0.74, // Eccellente corrispondenza volumetrica con la cella media ERA5
    mae: 1.85,
    rmse: 4.12,
    correlationR: 0.898,
    rainyDaysStation: 478,
    rainyDaysEra5: 468,
    extremeEventsDetectedStation: 33,
    extremeEventsDetectedEra5: 31
  },
  seasonalErrors: [
    { season: 'Inverno', tempBias: +0.32, tempMae: 1.15, rainBiasMm: +5.2, rainBiasPercent: +4.1 },
    { season: 'Primavera', tempBias: +0.44, tempMae: 0.98, rainBiasMm: +3.1, rainBiasPercent: +3.0 },
    { season: 'Estate', tempBias: +0.58, tempMae: 0.92, rainBiasMm: +1.2, rainBiasPercent: +2.1 },
    { season: 'Autunno', tempBias: +0.36, tempMae: 1.05, rainBiasMm: +6.8, rainBiasPercent: +3.9 }
  ],
  monthlyErrors: [
    { month: 1, monthName: 'Gennaio', tempBias: +0.28, rainBiasMm: +5.8 },
    { month: 2, monthName: 'Febbraio', tempBias: +0.31, rainBiasMm: +4.9 },
    { month: 3, monthName: 'Marzo', tempBias: +0.38, rainBiasMm: +3.5 },
    { month: 4, monthName: 'Aprile', tempBias: +0.45, rainBiasMm: +3.0 },
    { month: 5, monthName: 'Maggio', tempBias: +0.50, rainBiasMm: +2.5 },
    { month: 6, monthName: 'Giugno', tempBias: +0.55, rainBiasMm: +1.4 },
    { month: 7, monthName: 'Luglio', tempBias: +0.62, rainBiasMm: +0.8 },
    { month: 8, monthName: 'Agosto', tempBias: +0.58, rainBiasMm: +1.2 },
    { month: 9, monthName: 'Settembre', tempBias: +0.48, rainBiasMm: +3.8 },
    { month: 10, monthName: 'Ottobre', tempBias: +0.38, rainBiasMm: +6.2 },
    { month: 11, monthName: 'Novembre', tempBias: +0.32, rainBiasMm: +7.5 },
    { month: 12, monthName: 'Dicembre', tempBias: +0.30, rainBiasMm: +6.4 }
  ]
};
