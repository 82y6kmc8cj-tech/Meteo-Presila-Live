import { PresilaMicroclimaticPairItem } from '../../types';

export interface MicroclimaticRegimeStats {
  regimeName: string;
  synopticDescription: string;
  sampleDays: number;
  avgDeltaT: number; // Celico - Casole (°C)
  avgDeltaTmin: number;
  avgDeltaTmax: number;
  avgDeltaRain: number; // mm
  frequencyPercent: number;
  physicalMechanism: string;
}

export const PRESILA_MICROCLIMATIC_REGIMES: MicroclimaticRegimeStats[] = [
  {
    regimeName: 'Flusso Umido da W / SW (Libeccio / Ponente)',
    synopticDescription: 'Saccatura atlantica o depressione tirrenica in transito verso est',
    sampleDays: 580,
    avgDeltaT: -1.25,
    avgDeltaTmin: -1.10,
    avgDeltaTmax: -1.45,
    avgDeltaRain: +4.8,
    frequencyPercent: 28.4,
    physicalMechanism: 'Stau orografico intenso sui primi rilievi silani di Celico (820m). Sollevamento adiabatico forzato dell\'aria umida dal Tirreno con condensazione precoce e piogge maggiorate su Celico.'
  },
  {
    regimeName: 'Correnti da NW (Maestrale Post-Frontale)',
    synopticDescription: 'Ingresso di aria polare marittima fresca e instabile dal Tirreno',
    sampleDays: 420,
    avgDeltaT: -1.15,
    avgDeltaTmin: -1.05,
    avgDeltaTmax: -1.30,
    avgDeltaRain: +2.4,
    frequencyPercent: 20.5,
    physicalMechanism: 'Instabilità termoconvettiva e rovesci orografici sparsi. Forte rimescolamento anemometrico che impedisce inversioni termiche sia a Celico che a Casole.'
  },
  {
    regimeName: 'Afflusso Orientale da E / NE (Grecale / Tramontana Sila)',
    synopticDescription: 'Anticiclone russo-siberiano o cut-off ionico con ventilazione balcanica',
    sampleDays: 310,
    avgDeltaT: -1.55,
    avgDeltaTmin: -1.85,
    avgDeltaTmax: -1.25,
    avgDeltaRain: +1.2,
    frequencyPercent: 15.2,
    physicalMechanism: 'L\'aria gelida continentale aggira l\'altopiano silano e si riversa dall\'alto su Celico, provocando tracolli termici notturni precoci rispetto a Casole, più riparata ad ovest.'
  },
  {
    regimeName: 'Scirocco Caldo da S / SE',
    synopticDescription: 'Depressione Nord-Africana con risalita di aria calda sahariana',
    sampleDays: 230,
    avgDeltaT: -0.75,
    avgDeltaTmin: -0.65,
    avgDeltaTmax: -0.85,
    avgDeltaRain: -0.5,
    frequencyPercent: 11.2,
    physicalMechanism: 'Effetto di caduta e debole Foehn appenninico sul versante cratense. Le temperature schizzano verso l\'alto in entrambi i centri con nubi stratiformi e sabbia del deserto.'
  },
  {
    regimeName: 'Regime Anticiclonico Calmo (Inversione Termica)',
    synopticDescription: 'Promontorio di alta pressione, calma di vento e cieli limpidi',
    sampleDays: 505,
    avgDeltaT: -0.45,
    avgDeltaTmin: +0.65, // Inversione notturna: Casole a fondovalle/pendio basso è PIÙ FREDDA di Celico!
    avgDeltaTmax: -1.65, // Di giorno il gradiente adiabatico si ristabilisce regolarmente
    avgDeltaRain: 0.0,
    frequencyPercent: 24.7,
    physicalMechanism: 'Disaccoppiamento radiativo notturno: l\'aria fredda densa scivola verso il fondovalle del Fiume Crati e ristagna a quote inferiori (inversione termica), rendendo Casole più gelida di Celico di notte.'
  }
];

// Sample of representative daily paired comparisons (2021-2026)
export const SAMPLE_MICROCLIMATIC_PAIRED_DAYS: PresilaMicroclimaticPairItem[] = [
  {
    date: '2026-02-14',
    synopticWindSector: 'W',
    synopticConfig: 'Fronte Atlantico con Stau',
    celicoT: 5.2,
    casoleT: 6.5,
    deltaT: -1.3,
    celicoTmin: 2.1,
    casoleTmin: 3.3,
    deltaTmin: -1.2,
    celicoTmax: 8.4,
    casoleTmax: 9.8,
    deltaTmax: -1.4,
    celicoThermalRange: 6.3,
    casoleThermalRange: 6.5,
    celicoRain: 28.5,
    casoleRain: 21.0,
    deltaRain: +7.5,
    celicoPressure: 924.5,
    casolePressure: 943.2,
    deltaPressure: -18.7
  },
  {
    date: '2026-01-20',
    synopticWindSector: 'Calma / NE',
    synopticConfig: 'Inversione Termica Anticiclonica',
    celicoT: 4.8,
    casoleT: 4.2,
    deltaT: +0.6,
    celicoTmin: 0.5,
    casoleTmin: -0.8, // Inversione notturna a Casole
    deltaTmin: +1.3,
    celicoTmax: 10.8,
    casoleTmax: 11.9,
    deltaTmax: -1.1,
    celicoThermalRange: 10.3,
    casoleThermalRange: 12.7,
    celicoRain: 0.0,
    casoleRain: 0.0,
    deltaRain: 0.0,
    celicoPressure: 932.0,
    casolePressure: 951.1,
    deltaPressure: -19.1
  },
  {
    date: '2025-11-28',
    synopticWindSector: 'SW',
    synopticConfig: 'Libeccio ciclonico intenso',
    celicoT: 9.4,
    casoleT: 10.8,
    deltaT: -1.4,
    celicoTmin: 6.8,
    casoleTmin: 8.0,
    deltaTmin: -1.2,
    celicoTmax: 12.5,
    casoleTmax: 14.1,
    deltaTmax: -1.6,
    celicoThermalRange: 5.7,
    casoleThermalRange: 6.1,
    celicoRain: 44.0,
    casoleRain: 32.5,
    deltaRain: +11.5,
    celicoPressure: 915.2,
    casolePressure: 933.8,
    deltaPressure: -18.6
  },
  {
    date: '2025-07-22',
    synopticWindSector: 'SSW',
    synopticConfig: 'Ondata Subtropicale Sahariana',
    celicoT: 28.5,
    casoleT: 29.8,
    deltaT: -1.3,
    celicoTmin: 20.8,
    casoleTmin: 22.4,
    deltaTmin: -1.6,
    celicoTmax: 35.8,
    casoleTmax: 37.2,
    deltaTmax: -1.4,
    celicoThermalRange: 15.0,
    casoleThermalRange: 14.8,
    celicoRain: 0.0,
    casoleRain: 0.0,
    deltaRain: 0.0,
    celicoPressure: 928.0,
    casolePressure: 946.5,
    deltaPressure: -18.5
  },
  {
    date: '2023-02-08',
    synopticWindSector: 'NE',
    synopticConfig: 'Gelo Balcanico & Burian Silano',
    celicoT: -1.5,
    casoleT: 0.2,
    deltaT: -1.7,
    celicoTmin: -4.8,
    casoleTmin: -2.9,
    deltaTmin: -1.9,
    celicoTmax: 2.2,
    casoleTmax: 3.8,
    deltaTmax: -1.6,
    celicoThermalRange: 7.0,
    casoleThermalRange: 6.7,
    celicoRain: 6.5, // Neve mista a pioggia
    casoleRain: 4.8,
    deltaRain: +1.7,
    celicoPressure: 927.8,
    casolePressure: 946.4,
    deltaPressure: -18.6
  }
];
