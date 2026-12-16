import { ClimateTrendItem, QualityControlAuditReport } from '../../types';

export const CLIMATE_TRENDS_1940_2026: ClimateTrendItem[] = [
  {
    variable: 't2m_mean',
    metricLabel: 'Temperatura Media Annuale a 2m',
    period: '1940-2026',
    linearTrendPerDecade: +0.28,
    unit: '°C / decennio',
    pValue: 0.0001,
    rSquared: 0.74,
    isStatisticallySignificant: true,
    confidenceInterval95: [+0.22, +0.34],
    discontinuitiesNote: 'Accelerazione marcata del riscaldamento a partire dal 1985 (+0.42°C/decennio nel periodo 1985-2026).'
  },
  {
    variable: 't2m_min',
    metricLabel: 'Temperatura Minima Media Annuale',
    period: '1940-2026',
    linearTrendPerDecade: +0.32,
    unit: '°C / decennio',
    pValue: 0.0001,
    rSquared: 0.78,
    isStatisticallySignificant: true,
    confidenceInterval95: [+0.26, +0.38],
    discontinuitiesNote: 'Le temperature minime notturne si stanno riscaldando a un ritmo superiore rispetto alle massime diurne, riducendo l\'escursione termica.'
  },
  {
    variable: 't2m_max',
    metricLabel: 'Temperatura Massima Media Annuale',
    period: '1940-2026',
    linearTrendPerDecade: +0.25,
    unit: '°C / decennio',
    pValue: 0.0002,
    rSquared: 0.69,
    isStatisticallySignificant: true,
    confidenceInterval95: [+0.18, +0.32],
    discontinuitiesNote: 'Picco di accelerazione durante la stagione estiva (giugno-agosto) con +0.48°C/decennio.'
  },
  {
    variable: 'tropical_nights',
    metricLabel: 'Notti Tropicali (Tmin ≥ 20°C)',
    period: '1940-2026',
    linearTrendPerDecade: +3.2,
    unit: 'giorni / decennio',
    pValue: 0.0001,
    rSquared: 0.81,
    isStatisticallySignificant: true,
    confidenceInterval95: [+2.4, +4.0],
    discontinuitiesNote: 'Fino agli anni \'70 Celico registrava in media 3-4 notti tropicali all\'anno. Negli ultimi 5 anni la media supera le 22 notti/anno.'
  },
  {
    variable: 'frost_days',
    metricLabel: 'Giorni di Gelo (Tmin ≤ 0°C)',
    period: '1940-2026',
    linearTrendPerDecade: -2.8,
    unit: 'giorni / decennio',
    pValue: 0.0003,
    rSquared: 0.65,
    isStatisticallySignificant: true,
    confidenceInterval95: [-3.6, -2.0],
    discontinuitiesNote: 'Drastica riduzione degli episodi di gelo prolungato a Celico: da 38 giorni/anno nel 1950-1970 a 16-19 giorni/anno attuali.'
  },
  {
    variable: 'total_precip',
    metricLabel: 'Precipitazioni Totali Annue',
    period: '1940-2026',
    linearTrendPerDecade: -18.5,
    unit: 'mm / decennio',
    pValue: 0.074,
    rSquared: 0.18,
    isStatisticallySignificant: false, // p > 0.05
    confidenceInterval95: [-38.2, +1.2],
    discontinuitiesNote: 'Trend di riduzione cumulativo non pienamente significativo a causa dell\'altissima variabilità interannuale mediterranea.'
  },
  {
    variable: 'extreme_rain_intensity',
    metricLabel: 'Intensità Precipitazioni Estreme (>30 mm/die)',
    period: '1940-2026',
    linearTrendPerDecade: +4.5,
    unit: '% / decennio',
    pValue: 0.018,
    rSquared: 0.44,
    isStatisticallySignificant: true,
    confidenceInterval95: [+1.1, +7.9],
    discontinuitiesNote: 'Nonostante i giorni piovosi totali siano in calo (-1.8 giorni/decennio), quando piove la precipitazione è più concentrata e intensa (Clausius-Clapeyron: +7% vapore acqueo per ogni +1°C).'
  }
];

export const QUALITY_CONTROL_AUDIT_LOGS: QualityControlAuditReport[] = [
  {
    stationOrDataset: 'Stazione Celico #2610 (Linea Meteo / ICELIC2)',
    totalRecordsChecked: 4200,
    impossibleValuesFound: 3,
    duplicatesPurged: 12,
    timeGapsIdentified: 4,
    zeroVsMissingHandled: 18,
    unitConversionsApplied: ['Fahrenheit -> Celsius', 'Inches -> Millimetri', 'mph -> km/h'],
    rawPreserved: true,
    lastQcAuditDate: '2026-09-20'
  },
  {
    stationOrDataset: 'Stazione Casole Bruzio (Database Storico)',
    totalRecordsChecked: 2045,
    impossibleValuesFound: 1,
    duplicatesPurged: 0,
    timeGapsIdentified: 2,
    zeroVsMissingHandled: 8,
    unitConversionsApplied: ['Validazione sensore pioggia 0.1mm', 'Verifica barometro locale'],
    rawPreserved: true,
    lastQcAuditDate: '2026-09-18'
  },
  {
    stationOrDataset: 'Copernicus ECMWF ERA5 Single Levels (Cella 39.25°N, 16.25°E)',
    totalRecordsChecked: 31650,
    impossibleValuesFound: 0,
    duplicatesPurged: 0,
    timeGapsIdentified: 0,
    zeroVsMissingHandled: 0,
    unitConversionsApplied: ['Kelvin (K) -> Celsius (°C)', 'Pascal (Pa) -> Ectopascal (hPa)', 'Metri d\'acqua -> Millimetri (mm)'],
    rawPreserved: true,
    lastQcAuditDate: '2026-09-15'
  }
];
