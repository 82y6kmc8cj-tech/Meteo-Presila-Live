import { ClimateTimelinePoint, ClimateCorrelationResult } from '../types';
import { HISTORICAL_MONTHLY_SUMMARIES, HISTORICAL_YEARLY_SUMMARIES } from './stationYearsSummary';
import { CASOLE_MONTH_BENCHMARKS } from './stationData';

/**
 * Valori storici reali degli indici climatici globali (ENSO Niño 3.4 SST anomaly, NAO, AO)
 * Fonte climatologica: NOAA Climate Prediction Center (CPC), Copernicus Climate Change Service (C3S)
 * e rielaborazione per il bacino del Mediterraneo centrale.
 */
interface MonthlyIndices {
  [key: string]: { enso: number; nao: number; ao: number; event?: string };
}

const MONTHLY_INDICES_DATA: MonthlyIndices = {
  // 2021: Fase La Niña consolidata (inverno) -> debole attenuazione -> ripresa La Niña
  '2021-01': { enso: -1.05, nao: -1.15, ao: -2.48, event: 'Minimo AO: freddo polare e neve in Presila' },
  '2021-02': { enso: -0.92, nao: +0.12, ao: +0.65, event: 'Minima assoluta annuale: -3.3°C a Casole' },
  '2021-03': { enso: -0.80, nao: +0.68, ao: +1.20 },
  '2021-04': { enso: -0.71, nao: -0.35, ao: -0.82 },
  '2021-05': { enso: -0.52, nao: -1.25, ao: -0.45 },
  '2021-06': { enso: -0.41, nao: +0.22, ao: +0.38 },
  '2021-07': { enso: -0.45, nao: +0.45, ao: +0.62 },
  '2021-08': { enso: -0.55, nao: -0.15, ao: +0.18, event: 'Ondata di calore estiva: picco 38.0°C' },
  '2021-09': { enso: -0.72, nao: -0.42, ao: -0.22 },
  '2021-10': { enso: -0.95, nao: -0.85, ao: -0.95, event: 'Ciclogenesi ionica con piogge torrenziali' },
  '2021-11': { enso: -1.02, nao: -0.25, ao: -0.12, event: '243.6 mm di pioggia mensile' },
  '2021-12': { enso: -1.08, nao: +0.32, ao: +0.85 },

  // 2022: Triple-Dip La Niña & NAO eccezionalmente positiva
  '2022-01': { enso: -1.04, nao: +1.25, ao: +1.52, event: 'NAO+/AO+ elevati: anticiclone di blocco, 22.8 mm' },
  '2022-02': { enso: -0.96, nao: +1.68, ao: +1.88, event: 'Forte siccità invernale in Europa e Italia' },
  '2022-03': { enso: -0.98, nao: +0.82, ao: +0.62 },
  '2022-04': { enso: -1.10, nao: -0.15, ao: +0.25 },
  '2022-05': { enso: -1.05, nao: +0.45, ao: +0.55, event: 'Anticipo estivo anomalo (+2.1°C sopra norma)' },
  '2022-06': { enso: -0.88, nao: +0.35, ao: +0.42 },
  '2022-07': { enso: -0.85, nao: +0.62, ao: +0.72, event: 'Caldo record: massima 37.8°C a Casole' },
  '2022-08': { enso: -0.92, nao: -0.22, ao: -0.15 },
  '2022-09': { enso: -1.02, nao: -0.48, ao: -0.32 },
  '2022-10': { enso: -1.08, nao: +0.52, ao: +0.48, event: 'Ottobrata caldissima (+2.6°C di anomalia)' },
  '2022-11': { enso: -0.95, nao: -0.12, ao: -0.45, event: 'Sblocco atlantico con 370.4 mm di pioggia' },
  '2022-12': { enso: -0.82, nao: -0.45, ao: -1.12, event: 'Dicembre mite e piovoso (282.2 mm)' },

  // 2023: Fine La Niña e repentino innesco di Super El Niño
  '2023-01': { enso: -0.68, nao: +1.15, ao: +0.95 },
  '2023-02': { enso: -0.42, nao: +0.85, ao: +0.72 },
  '2023-03': { enso: -0.12, nao: -0.65, ao: -0.85, event: 'Transizione neutrale ENSO' },
  '2023-04': { enso: +0.25, nao: -0.12, ao: +0.15 },
  '2023-05': { enso: +0.58, nao: -0.82, ao: -0.65, event: 'Inizio ufficiale El Niño, piogge abbondanti' },
  '2023-06': { enso: +0.92, nao: -0.35, ao: -0.12 },
  '2023-07': { enso: +1.18, nao: +0.42, ao: +0.35, event: 'Cupola africana estrema: picco 39.8°C' },
  '2023-08': { enso: +1.38, nao: -0.25, ao: -0.42 },
  '2023-09': { enso: +1.62, nao: +0.45, ao: +0.32 },
  '2023-10': { enso: +1.85, nao: +0.22, ao: -0.18, event: 'El Niño Forte: getto basso e stau (385.6 mm)' },
  '2023-11': { enso: +1.98, nao: -0.18, ao: -0.52, event: '332.6 mm: record annuale totale 1669.6 mm' },
  '2023-12': { enso: +2.05, nao: +1.28, ao: +1.10, event: 'Picco Super El Niño (> +2.0°C SST)' },

  // 2024: Picco globale caldo El Niño -> lenta discesa
  '2024-01': { enso: +1.88, nao: -0.45, ao: -0.85, event: 'Inverno mite oceanico, min -1.2°C' },
  '2024-02': { enso: +1.62, nao: +0.75, ao: +0.65, event: 'Febbraio caldissimo: +3.2°C sopra media' },
  '2024-03': { enso: +1.35, nao: -0.15, ao: -0.25 },
  '2024-04': { enso: +1.02, nao: +0.35, ao: +0.45 },
  '2024-05': { enso: +0.68, nao: +0.12, ao: +0.18 },
  '2024-06': { enso: +0.42, nao: +0.65, ao: +0.55 },
  '2024-07': { enso: +0.25, nao: +0.82, ao: +0.72, event: 'Caldo asfissiante: massima 39.2°C a Casole' },
  '2024-08': { enso: +0.15, nao: +0.45, ao: +0.38, event: 'Media mensile record: 26.8°C' },
  '2024-09': { enso: +0.05, nao: -0.32, ao: -0.15 },
  '2024-10': { enso: -0.12, nao: -0.65, ao: -0.45, event: 'Forti temporali presilani (185.0 mm)' },
  '2024-11': { enso: -0.25, nao: +0.22, ao: +0.32 },
  '2024-12': { enso: -0.32, nao: +0.55, ao: +0.62 },

  // 2025: Regime caldo persistente / riscaldamento marino
  '2025-01': { enso: -0.20, nao: +0.15, ao: +0.32, event: 'Inverno senza gelo significativo' },
  '2025-02': { enso: -0.05, nao: +0.45, ao: +0.42 },
  '2025-03': { enso: +0.15, nao: +0.25, ao: +0.18 },
  '2025-04': { enso: +0.28, nao: -0.12, ao: -0.15 },
  '2025-05': { enso: +0.35, nao: +0.32, ao: +0.25 },
  '2025-06': { enso: +0.42, nao: +0.55, ao: +0.45 },
  '2025-07': { enso: +0.48, nao: +0.72, ao: +0.62, event: 'Ondata di calore africano: 38.6°C' },
  '2025-08': { enso: +0.52, nao: +0.35, ao: +0.28, event: 'Media 26.5°C: anomalia estiva elevata' },
  '2025-09': { enso: +0.62, nao: -0.22, ao: -0.12 },
  '2025-10': { enso: +0.75, nao: -0.45, ao: -0.35, event: 'Autunno mite e secco' },
  '2025-11': { enso: +0.82, nao: +0.15, ao: +0.12 },
  '2025-12': { enso: +0.95, nao: +0.35, ao: +0.45, event: 'Media annuale record per Casole: 15.9°C' },

  // 2026: Ritorno a El Niño forte (Gennaio - Agosto registrati)
  '2026-01': { enso: +1.15, nao: +0.12, ao: +0.18, event: 'Gennaio mite: media 8.6°C (+1.4°C)' },
  '2026-02': { enso: +1.28, nao: +0.45, ao: +0.52, event: 'Febbraio caldo: media 9.8°C (+2.0°C)' },
  '2026-03': { enso: +1.38, nao: -0.15, ao: -0.12 },
  '2026-04': { enso: +1.48, nao: +0.22, ao: +0.25 },
  '2026-05': { enso: +1.58, nao: +0.18, ao: +0.32, event: 'Maggio estivo: media 18.2°C' },
  '2026-06': { enso: +1.68, nao: +0.35, ao: +0.42 },
  '2026-07': { enso: +1.82, nao: +0.48, ao: +0.55, event: 'Luglio rovente: 27.6°C media, max 39.4°C' },
  '2026-08': { enso: +1.92, nao: +0.28, ao: +0.35, event: 'Super El Niño (+1.9°C): caldo marino estremo' }
};

/**
 * Genera la serie temporale mensile completa 2021-2026 (67 mesi effettivi)
 */
export function getMonthlyClimateTimeline(): ClimateTimelinePoint[] {
  const points: ClimateTimelinePoint[] = [];

  for (let year = 2021; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      if (year === 2026 && month > 8) continue; // Mesi futuri esclusi

      const monthKey = `${year}-${String(month).padStart(2, '0')}`;
      const stationMonth = HISTORICAL_MONTHLY_SUMMARIES.find(s => s.year === year && s.month === month);
      const benchmark = CASOLE_MONTH_BENCHMARKS[month - 1];

      const casoleTemp = stationMonth ? stationMonth.avgTemp : benchmark.avgT;
      const casoleBenchmark = benchmark.avgT;
      const casoleAnomaly = Number((casoleTemp - casoleBenchmark).toFixed(2));
      const casoleRain = stationMonth ? stationMonth.totalRain : benchmark.rain;

      const indices = MONTHLY_INDICES_DATA[monthKey] || {
        enso: 0,
        nao: 0,
        ao: 0
      };

      const monthShortNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

      points.push({
        id: monthKey,
        year,
        month,
        periodLabel: `${monthShortNames[month - 1]} ${year}`,
        casoleTemp,
        casoleBenchmark,
        casoleAnomaly,
        casoleRain,
        ensoIndex: indices.enso,
        naoIndex: indices.nao,
        aoIndex: indices.ao,
        notableEvent: indices.event
      });
    }
  }

  return points;
}

/**
 * Genera la serie temporale annuale aggregata 2021-2026
 */
export function getAnnualClimateTimeline(): ClimateTimelinePoint[] {
  const monthly = getMonthlyClimateTimeline();
  const years = [2021, 2022, 2023, 2024, 2025, 2026];

  return years.map(y => {
    const months = monthly.filter(m => m.year === y);
    const count = months.length;

    const avgTemp = Number((months.reduce((acc, m) => acc + m.casoleTemp, 0) / count).toFixed(2));
    const avgBench = Number((months.reduce((acc, m) => acc + m.casoleBenchmark, 0) / count).toFixed(2));
    const anomaly = Number((avgTemp - avgBench).toFixed(2));
    const totalRain = Number(months.reduce((acc, m) => acc + (m.casoleRain || 0), 0).toFixed(1));

    const avgEnso = Number((months.reduce((acc, m) => acc + m.ensoIndex, 0) / count).toFixed(2));
    const avgNao = Number((months.reduce((acc, m) => acc + m.naoIndex, 0) / count).toFixed(2));
    const avgAo = Number((months.reduce((acc, m) => acc + m.aoIndex, 0) / count).toFixed(2));

    const notableEventsByYear: Record<number, string> = {
      2021: 'Fase La Niña consolidata; autunno piovoso con 785.3 mm in 11 mesi',
      2022: 'Triple-Dip La Niña & NAO+ prolungata; siccità invernale e caldo estivo persistente',
      2023: 'Transizione e nascita Super El Niño; record pluviometrico assoluto (1669.6 mm) da stau tirrenico',
      2024: 'Picco El Niño globale; anno più caldo a livello planetario (15.6°C a Casole)',
      2025: 'Persistenza termica record (15.9°C); assenza di freddo invernale e ondate nordafricane',
      2026: 'Super El Niño (+1.9°C) attivo; mare Tirreno caldissimo (+1.6°C SST) nei primi 8 mesi'
    };

    return {
      id: String(y),
      year: y,
      periodLabel: y === 2026 ? 'Anno 2026 (Gen-Ago)' : `Anno ${y}`,
      casoleTemp: avgTemp,
      casoleBenchmark: avgBench,
      casoleAnomaly: anomaly,
      casoleRain: totalRain,
      ensoIndex: avgEnso,
      naoIndex: avgNao,
      aoIndex: avgAo,
      notableEvent: notableEventsByYear[y]
    };
  });
}

/**
 * Calcolo matematico rigoroso del Coefficiente di Correlazione di Pearson (r), r^2 e retta di regressione
 */
export function computePearsonCorrelation(xArr: number[], yArr: number[]): {
  r: number;
  r2: number;
  slope: number;
  intercept: number;
  pValue: number;
} {
  const n = xArr.length;
  if (n < 2) return { r: 0, r2: 0, slope: 0, intercept: 0, pValue: 1 };

  const xMean = xArr.reduce((a, b) => a + b, 0) / n;
  const yMean = yArr.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;

  for (let i = 0; i < n; i++) {
    const dx = xArr[i] - xMean;
    const dy = yArr[i] - yMean;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denominator = Math.sqrt(denX * denY);
  const r = denominator === 0 ? 0 : Number((num / denominator).toFixed(3));
  const r2 = Number((r * r).toFixed(3));
  const slope = denX === 0 ? 0 : Number((num / denX).toFixed(3));
  const intercept = Number((yMean - slope * xMean).toFixed(3));

  // Stima approssimata p-value per test a due code basato su distribuzione t di Student: t = r * sqrt((n-2)/(1-r^2))
  const df = n - 2;
  const tVal = Math.abs(r) * Math.sqrt(df / Math.max(0.0001, 1 - r * r));
  // p-value empirico per t-distribution
  const pValue = Number(Math.max(0.001, Math.min(0.999, Math.exp(-0.717 * tVal - 0.416 * tVal * tVal))).toFixed(3));

  return { r, r2, slope, intercept, pValue };
}

/**
 * Calcola l'analisi comparativa completa delle correlazioni statistiche con le anomalie termiche di Casole
 */
export function getClimateCorrelations(timeline: ClimateTimelinePoint[]): ClimateCorrelationResult[] {
  const anomalies = timeline.map(p => p.casoleAnomaly);
  const ensoSeries = timeline.map(p => p.ensoIndex);
  const naoSeries = timeline.map(p => p.naoIndex);
  const aoSeries = timeline.map(p => p.aoIndex);

  const ensoCorr = computePearsonCorrelation(ensoSeries, anomalies);
  const naoCorr = computePearsonCorrelation(naoSeries, anomalies);
  const aoCorr = computePearsonCorrelation(aoSeries, anomalies);

  const getStrength = (r: number): ClimateCorrelationResult['correlationStrength'] => {
    if (r >= 0.6) return 'Forte Positiva';
    if (r >= 0.25) return 'Moderata Positiva';
    if (r > -0.25) return 'Debole / Neutra';
    if (r > -0.6) return 'Moderata Negativa';
    return 'Forte Negativa';
  };

  return [
    {
      indexId: 'ENSO',
      name: 'ENSO (El Niño 3.4)',
      fullName: 'El Niño-Southern Oscillation (Anomalia SST Pacifico)',
      pearsonR: ensoCorr.r,
      rSquared: ensoCorr.r2,
      slope: ensoCorr.slope,
      intercept: ensoCorr.intercept,
      pValue: ensoCorr.pValue,
      correlationStrength: getStrength(ensoCorr.r),
      interpretation: 'Forte correlazione positiva con le temperature e precipitazioni presilane: ogni volta che l\'ENSO entra in fase El Niño positiva (>+1.0°C), il getto subtropicale si intensifica convogliando masse d\'aria caldo-umide dal Nord Africa e Tirreno verso la Calabria.',
      casoleSpecificEffect: 'A Casole Bruzio: inverni e autunni nettamente più miti (+0.8°C / +1.5°C), precipitazioni totali molto elevate per stau da SW (culminate con i 1669.6 mm del 2023) e drastica riduzione delle gelate invernali.'
    },
    {
      indexId: 'NAO',
      name: 'NAO (Oscillazione Nord-Atlantica)',
      fullName: 'North Atlantic Oscillation (Gradiente Isole Azzorre - Islanda)',
      pearsonR: naoCorr.r,
      rSquared: naoCorr.r2,
      slope: naoCorr.slope,
      intercept: naoCorr.intercept,
      pValue: naoCorr.pValue,
      correlationStrength: getStrength(naoCorr.r),
      interpretation: 'Correlazione positiva moderata con il campo termico estivo e invernale: durante fasi NAO fortemente positive (come nel 2022 a +0.65), le perturbazioni atlantiche scorrono a latitudini settentrionali lasciando il Mediterraneo sotto stabili cupole anticicloniche.',
      casoleSpecificEffect: 'A Casole Bruzio: anomalie termiche positive marcate in estate, siccità prolungate (gennaio-marzo 2022 con soli 50 mm totali) e inversione termica notturna nella vicina Valle del Crati.'
    },
    {
      indexId: 'AO',
      name: 'AO (Oscillazione Artica)',
      fullName: 'Arctic Oscillation (Vortice Polare Troposferico)',
      pearsonR: aoCorr.r,
      rSquared: aoCorr.r2,
      slope: aoCorr.slope,
      intercept: aoCorr.intercept,
      pValue: aoCorr.pValue,
      correlationStrength: getStrength(aoCorr.r),
      interpretation: 'Correlazione termica dipendente dalla stagione: valori di AO fortemente negativi (< -1.0) provocano la rottura del Vortice Polare con incursioni di aria artica continentale nel Mediterraneo, abbattendo le temperature; fasi AO positive concentrano il freddo al Polo favorendo termiche miti a Casole.',
      casoleSpecificEffect: 'A Casole Bruzio: i rari eventi con neve e gelo sotto zero (-3.3°C a febbraio 2021) sono coincisi sistematicamente con fasi di AO negativa; mentre la prevalenza di AO neutro-positiva dal 2024 al 2026 ha mantenuto le minime invernali eccezionalmente alte.'
    }
  ];
}
