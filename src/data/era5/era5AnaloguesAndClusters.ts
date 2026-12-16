import { HistoricalAnalogueCase, AirMassClusterItem } from '../../types';

export const AIR_MASS_CLUSTERS: AirMassClusterItem[] = [
  {
    id: 'cluster_subtropical_continental',
    name: 'Massa Tropicale Continentale Sahariana (cT)',
    frequencyAnnualPercent: 18.5,
    typicalT850Range: '+18°C a +28°C',
    typicalZ500Gpm: '5880 a 5960 gpm',
    prevailingWindSector: 'SW / S (Libeccio secco o Scirocco caldo)',
    presilaWeatherSignature: 'Caldo intenso, cieli lattiginosi con polveri sahariane, forte escursione termica a Celico diurna ma notti tropicali (Tmin > 20°C). Foehn nei versanti sottovento.',
    identifiedSeasonality: 'Maggio - Settembre (picco Luglio-Agosto)'
  },
  {
    id: 'cluster_polar_maritime',
    name: 'Massa Polare Marittima Atlantica (mP)',
    frequencyAnnualPercent: 26.2,
    typicalT850Range: '+2°C a +10°C',
    typicalZ500Gpm: '5480 a 5650 gpm',
    prevailingWindSector: 'W / NW (Ponente / Maestrale)',
    presilaWeatherSignature: 'Aria tersa, ottima visibilità, frequenti rovesci da Stau sui contrafforti occidentali della Sila a Celico (820m). Venti a raffiche sostenute, clima fresco e dinamico.',
    identifiedSeasonality: 'Tutto l\'anno (dominante in Autunno e Primavera)'
  },
  {
    id: 'cluster_arctic_continental',
    name: 'Massa Artica Continentale Siberiana (cA / Burian)',
    frequencyAnnualPercent: 4.8,
    typicalT850Range: '-8°C a -14°C',
    typicalZ500Gpm: '5220 a 5380 gpm',
    prevailingWindSector: 'NE / ENE (Grecale scuro)',
    presilaWeatherSignature: 'Gelo acuto, bufere di neve fino a quote collinari e pianeggianti (effetto ASE ionico). Celico frequentemente sepolta da neve con temperature sottomero continuative per più giorni.',
    identifiedSeasonality: 'Dicembre - Febbraio'
  },
  {
    id: 'cluster_mediterranean_cyclonic',
    name: 'Massa Mediterranea Umida da Cut-Off (mM)',
    frequencyAnnualPercent: 19.4,
    typicalT850Range: '+6°C a +14°C',
    typicalZ500Gpm: '5420 a 5600 gpm',
    prevailingWindSector: 'Variabile ciclonico (rotazione E -> S -> SW)',
    presilaWeatherSignature: 'Precipitazioni diffuse, abbondanti e prolungate (oltre 80-120 mm/evento). Nebbia orografica densa persistente a Celico, piogge battenti su Casole con rischio idrogeologico.',
    identifiedSeasonality: 'Ottobre - Dicembre e Marzo - Maggio'
  },
  {
    id: 'cluster_azores_anticyclonic',
    name: 'Massa Subtropicale Oceanica delle Azzorre (mT)',
    frequencyAnnualPercent: 22.1,
    typicalT850Range: '+12°C a +17°C',
    typicalZ500Gpm: '5740 a 5840 gpm',
    prevailingWindSector: 'NW debole / Regime di brezze locali',
    presilaWeatherSignature: 'Tempo stabile, soleggiato ma senza eccessi termici; brezze di monte notturne a Celico e brezze di valle diurne. Forte inversione termica notturna nelle conche di Casole.',
    identifiedSeasonality: 'Giugno - Settembre e pause anticicloniche invernali'
  },
  {
    id: 'cluster_polar_continental',
    name: 'Massa Polare Continentale Balcanica (cP)',
    frequencyAnnualPercent: 9.0,
    typicalT850Range: '-2°C a -7°C',
    typicalZ500Gpm: '5360 a 5500 gpm',
    prevailingWindSector: 'NNE / ENE (Tramontana fredda secca)',
    presilaWeatherSignature: 'Freddo pungente asciutto, cieli limpidissimi o nubi basse da Stau sul versante ionico silano. Gelo notturno severo a Casole (-3°C / -5°C) per irraggiamento.',
    identifiedSeasonality: 'Novembre - Marzo'
  }
];

export const HISTORICAL_ANALOGUES_DATABASE: HistoricalAnalogueCase[] = [
  {
    id: 'analogue_heatwave_2023',
    referenceDate: '2023-07-24 (Ondata Calore Record)',
    historicalDate: '1983-07-22',
    similarityScorePercent: 94.5,
    z500Pattern: 'Promontorio subtropicale africano con asse Tunisia-Calabria-Puglia (Z500 ~5940 gpm)',
    z500Val: 5940,
    t850Val: 26.2,
    slpVal: 1013.8,
    wind850Vector: 'SW a 25 km/h',
    subsequentCelicoWeather: 'Tmax 37.9°C a Celico con 6 giorni consecutivi oltre 35°C; assenza totale di precipitazioni per 22 giorni.',
    subsequentCasoleWeather: 'Tmax 39.2°C a Casole Bruzio con afa notturna severa.',
    subsequentAtmosphericEvolution: 'Lenta flessione del geopotenziale dopo 7 giorni per ingresso di un cavo d\'onda atlantico con temporali di calore sulla Sila.'
  },
  {
    id: 'analogue_cold_burian_2017',
    referenceDate: '2017-01-06 (Burian Siberiano)',
    historicalDate: '1985-01-09',
    similarityScorePercent: 92.8,
    z500Pattern: 'Blocco scandinavo a Omega con goccia fredda a -38°C a 500 hPa sullo Ionio meridionale',
    z500Val: 5280,
    t850Val: -13.8,
    slpVal: 1022.5,
    wind850Vector: 'ENE a 55 km/h',
    subsequentCelicoWeather: 'Nevicate storiche a Celico (accumulo 80 cm) e Tmin precipitata a -8.8°C; ghiaccio persistente per 12 giorni consecutivi.',
    subsequentCasoleWeather: 'Neve fino a 50 cm a Casole con gelo continuo.',
    subsequentAtmosphericEvolution: 'Isolamento del cut-off sul Mediterraneo orientale e lenta ripresa zonale atlantica con risalita termica graduale.'
  },
  {
    id: 'analogue_cyclonic_flood_2018',
    referenceDate: '2018-10-27 (Tempesta Alluvionale)',
    historicalDate: '1959-11-23',
    similarityScorePercent: 91.2,
    z500Pattern: 'Profonda saccatura baroclina atlantica inclinata negativamente con minimo tirrenico profondo',
    z500Val: 5460,
    t850Val: 16.8,
    slpVal: 996.0,
    wind850Vector: 'S / SSE a 85 km/h',
    subsequentCelicoWeather: '215 mm di pioggia in 48 ore a Celico per violento Stau orografico della Presila; raffiche di vento oltre 90 km/h.',
    subsequentCasoleWeather: '185 mm di pioggia con criticità idrauliche nel bacino del Crati.',
    subsequentAtmosphericEvolution: 'Rotazione del fronte a Libeccio e poi Maestrale con marcata diminuzione termica (-8°C in 24h).'
  },
  {
    id: 'analogue_summer_drought_2024',
    referenceDate: '2024-06-20 (Anticiclone Subtropicale Precoce)',
    historicalDate: '2003-06-18',
    similarityScorePercent: 93.1,
    z500Pattern: 'Espansione anomala precoce dell\'anticiclone africano con geopotenziali estivi anticipati di un mese',
    z500Val: 5910,
    t850Val: 24.5,
    slpVal: 1016.2,
    wind850Vector: 'SSW a 20 km/h',
    subsequentCelicoWeather: 'Inizio di una siccità estiva severa con deficit idrico del 75% nei mesi di giugno, luglio e agosto.',
    subsequentCasoleWeather: 'Stress termico prolungato con anomalie termiche mensili superiori a +2.8°C rispetto alla norma 1991-2020.',
    subsequentAtmosphericEvolution: 'Blocco estivo duraturo con ripetute pulsazioni calde dal Nord Africa fino alla fine di agosto.'
  }
];

/**
 * Historical analogue matching engine: Computes normalized phase space distance
 * across Z500, T850, and SLP using standard deviations of the Mediterranean synoptic domain.
 * NOTE: The resulting similarity index represents geometric configuration proximity in phase space,
 * NOT an empirical probability of event recurrence.
 */
export function findBestHistoricalAnalogues(
  targetZ500: number,
  targetT850: number,
  targetSlp: number
): { analogue: HistoricalAnalogueCase; calculatedSimilarity: number; phaseSpaceDistance: number }[] {
  // Typical synoptic standard deviations for Central Mediterranean (39°N, 16°E):
  const SIGMA_Z500 = 65.0; // gpm
  const SIGMA_T850 = 4.8;  // °C
  const SIGMA_SLP = 6.2;   // hPa

  return HISTORICAL_ANALOGUES_DATABASE.map(item => {
    const itemZ500 = item.z500Val ?? 5700;
    const normZ = (itemZ500 - targetZ500) / SIGMA_Z500;
    const normT = (item.t850Val - targetT850) / SIGMA_T850;
    const normP = (item.slpVal - targetSlp) / SIGMA_SLP;

    // Weighted Mahalanobis-like Euclidean distance (Z500 45%, T850 35%, SLP 20%)
    const distance = Math.sqrt(0.45 * normZ * normZ + 0.35 * normT * normT + 0.20 * normP * normP);

    // Exponential similarity kernel bounded between 0 and 100%
    const calculatedSimilarity = Number((100 * Math.exp(-0.45 * distance)).toFixed(1));

    return {
      analogue: item,
      calculatedSimilarity,
      phaseSpaceDistance: Number(distance.toFixed(2))
    };
  }).sort((a, b) => b.calculatedSimilarity - a.calculatedSimilarity);
}
