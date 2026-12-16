/**
 * MOTORE SINOTTICO UNIFICATO (SINGLE SOURCE OF TRUTH)
 * Funzione centralizzata getSinotticaState() condivisa obbligatoriamente da:
 * - Card superiore ("Sintesi Sinottica Presilana" + Badge + 4 Impact Pills)
 * - Sezione inferiore ("Evoluzione Atmosferica & Previsione Sinottica", Punti 1–4)
 * - Servizi Open-Meteo Synoptic, Pattern Recognition, Consistency Evaluator e Bollettino
 *
 * Soglie fisiche calibrate per la Calabria e la Presila Cosentina (Celico 820m / Casole Bruzio 671m).
 */

import { enforceRainCoherence } from '../../utils/rainCoherence';

export type SynopticPatternId =
  | 'FLUSSO_UMIDO_OCCIDENTALE'
  | 'BLANDO_PROMONTORIO'
  | 'ANTICICLONE_AFRICANO'
  | 'ANTICICLONE_AZZORRE'
  | 'SACCATURA_BALCANICA'
  | 'SACCATURA_ATLANTICA'
  | 'GOCCIA_FREDDA'
  | 'CICLONE_MEDITERRANEO'
  | 'PALUDE_BARICA';

export type BaricPatternType =
  | 'MINIMO_DEPRESSIONARIO'
  | 'SACCATURA_CICLONICA'
  | 'CAMPO_LIVELLATO_INTERMEDIO'
  | 'BLANDO_PROMONTORIO'
  | 'PROMONTORIO_ANTICICLONICO'
  | 'FLUSSO_UMIDO_OCCIDENTALE';

export interface SynopticPatternConfig {
  id: SynopticPatternId;
  badgeLabel: string;
  badgeSubtitle: string;
  fullTitle: string;
  colorTheme: string;
  gradientClass: string;
  borderClass: string;
  indicatorDotClass: string;
  badgeStyle: {
    background: string;
    borderColor: string;
    color: string;
    boxShadow: string;
  };
  presilaMicroclimaticSynthesis: string;
  presilaLocalImpactDetails: {
    stauOrFoehn: string;
    windDynamics: string;
    temperatureRegime: string;
    convectiveRisk: string;
  };
}

export interface SinotticaInput {
  mslpHpa: number;
  z500Gpm: number;
  t850C: number;
  t500C?: number;
  wind850SpeedKmh: number;
  wind850DirDeg: number;
  wind850DirName?: string;
  cloudCoverPct?: number;
  precipProbPct?: number;
  precipNowMm?: number;
  rain24hMm?: number;
  humidity850Pct?: number;
  deltaZ500?: number;
  deltaT850?: number;
  deltaP6h?: number;
  deltaP24h?: number;
  deltaT850_24h?: number;
  t850Plus24?: number;
  t850Plus48?: number;
  celicoTemp?: number | null;
  casoleTemp?: number | null;
}

export interface UnifiedSinotticaState {
  patternId: SynopticPatternId;
  baricPatternType: BaricPatternType;
  scenarioId: 'mediterranean_low_rain' | 'balkan_trough_cold_ne' | 'atlantic_trough_passage' | 'subtropical_heatwave';
  isStableOrAnticyclonic: boolean;
  badgeLabel: string;
  badgeSubtitle: string;
  fullTitle: string;
  colorTheme: string;
  gradientClass: string;
  borderClass: string;
  indicatorDotClass: string;
  badgeStyle: {
    background: string;
    borderColor: string;
    color: string;
    boxShadow: string;
  };
  confidenceScore: number;
  diagnosticExplanation: string;
  presilaMicroclimaticSynthesis: string;
  topSynthesisText: string;
  impactDetails: {
    stauOrFoehn: string;
    windDynamics: string;
    temperatureRegime: string;
    convectiveRisk: string;
  };
  boxes: {
    box1Barica: string;
    box2MasseAria: string;
    box3CalabriaPresila: string;
    box4CelicoCasole: string;
  };
  analysisCompat: {
    baricPatternType: BaricPatternType;
    airMassType: string;
    instabilityEvaluation: string;
    baricTrendDescription: string;
    shortTermTrend: string;
    synthesizedParagraph: string;
    whatTheMapsSay: {
      z500: string;
      t850: string;
      slp: string;
      wind850: string;
      precip: string;
      conclusion: string;
    };
  };
  metrics: {
    mslp: number;
    z500: number;
    t850: number;
    t500: number;
    lapseRate: number;
    windDir: number;
    windDirName: string;
    windSpeed: number;
    cloudCover: number;
    precipProb: number;
    precipNow: number;
    rain24h: number;
  };
}

export function formatItalianWindDirection(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'N (Tramontana)';
  if (normalized >= 22.5 && normalized < 67.5) return 'NE (Grecale)';
  if (normalized >= 67.5 && normalized < 112.5) return 'E (Levante)';
  if (normalized >= 112.5 && normalized < 157.5) return 'SE (Scirocco)';
  if (normalized >= 157.5 && normalized < 202.5) return 'S (Ostro)';
  if (normalized >= 202.5 && normalized < 247.5) return 'SW (Libeccio)';
  if (normalized >= 247.5 && normalized < 292.5) return 'W (Ponente)';
  return 'NW (Maestrale)';
}

export const SYNOPTIC_PATTERNS_CONFIG: Record<SynopticPatternId, SynopticPatternConfig> = {
  FLUSSO_UMIDO_OCCIDENTALE: {
    id: 'FLUSSO_UMIDO_OCCIDENTALE',
    badgeLabel: 'Flusso Umido Occidentale / Stau Tirrenico',
    badgeSubtitle: 'Ponente/Libeccio & Sbarramento Orografico',
    fullTitle: 'Flusso Umido Occidentale / Stau Tirrenico (Richiamo da Ponente-Libeccio)',
    colorTheme: 'cyan-blue',
    gradientClass: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-700',
    borderClass: 'border-cyan-300',
    indicatorDotClass: 'bg-cyan-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #1d4ed8 0%, #0891b2 50%, #0f766e 100%)',
      borderColor: '#38bdf8',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(8, 145, 178, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      "Flusso umido atlantico / richiamo da Ponente-Libeccio in quota con pressione al suolo livellata (~1020 hPa) e azione di sbarramento orografico (stau) sul versante tirrenico e sui contrafforti occidentali della Presila. L'impatto delle correnti umide oceaniche contro la barriera orografica presilana genera sollevamento forzato della colonna d'aria, addensamenti nuvolosi compatti e precipitazioni persistenti o intermittenti a Celico (#2610, 820m) e Casole Bruzio (671m), mentre le aree sottovento ioniche rimangono riparate.",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Marcato stau orografico tirrenico sui contrafforti occidentali della Presila',
      windDynamics: 'Venti moderati o tesi da W/SW (Ponente/Libeccio, 180°-300°) a 25-45 km/h in quota',
      temperatureRegime: "Aria umida temperata oceanica; colonna d'aria prossima alla saturazione tra 671m e 820m",
      convectiveRisk: 'Piogge continue/intermittenti da sbarramento orografico (stau) con rovesci localizzati'
    }
  },

  BLANDO_PROMONTORIO: {
    id: 'BLANDO_PROMONTORIO',
    badgeLabel: 'Campo Barico Livellato / Blando Promontorio',
    badgeSubtitle: 'Aria Fresca in Quota & Stabilità',
    fullTitle: 'Campo Barico Livellato / Blando Promontorio con Aria Fresca in Quota',
    colorTheme: 'sky-slate',
    gradientClass: 'bg-gradient-to-r from-sky-700 via-blue-700 to-slate-700',
    borderClass: 'border-sky-300',
    indicatorDotClass: 'bg-sky-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #0369a1 0%, #1d4ed8 55%, #334155 100%)',
      borderColor: '#7dd3fc',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(3, 105, 161, 0.4)'
    },
    presilaMicroclimaticSynthesis:
      'Campo Barico Livellato / Blando Promontorio con Aria Fresca in Quota sulla Calabria e sulla Presila Cosentina. Pur in presenza di valori geopotenziali moderatamente bassi e aria fresca nella media troposfera, la pressione livellata medio-alta al suolo e la mancanza di forzanti cicloniche assicurano stabilità atmosferica prevalente, nuvolosità irregolare o velature innocue e assenza di fenomeni organizzati tra Celico (#2610, 820m) e Casole Bruzio (671m).',
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Regime Stabile / Assenza di Stau significativo',
      windDynamics: 'Ventilazione debole o moderata in quota con brezze locali regolari tra Celico e Casole Bruzio',
      temperatureRegime: 'Aria fresca in quota senza instabilità attiva; escursione termica diurna regolare al suolo',
      convectiveRisk: 'Nullo o trascurabile (nuvolosità irregolare o velature innocue, assenza di fenomeni organizzati)'
    }
  },

  ANTICICLONE_AFRICANO: {
    id: 'ANTICICLONE_AFRICANO',
    badgeLabel: 'Promontorio Subtropicale Africano',
    badgeSubtitle: 'Stabilità & Subsidenza',
    fullTitle: 'Promontorio Subtropicale Africano (Stabilità & Subsidenza Dinamica)',
    colorTheme: 'red-orange',
    gradientClass: 'bg-gradient-to-r from-red-600 via-orange-600 to-amber-600',
    borderClass: 'border-amber-300',
    indicatorDotClass: 'bg-amber-400',
    badgeStyle: {
      background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 50%, #d97706 100%)',
      borderColor: '#fcd34d',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(234, 88, 12, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      "Promontorio Subtropicale Africano in espansione sul Mediterraneo centrale. La robusta subsidenza dinamica e la decisa compressione della colonna atmosferica inibiscono ogni sviluppo convettivo, assicurando stabilità atmosferica duratura. Nel periodo autunnale/invernale, gli effetti reali al suolo sono dominati dall'inversione termica notturna nella conca di Casole Bruzio (671m): l'aria calma e l'irraggiamento notturno favoriscono ristagno freddo, clima pungente al mattino e locali foschie, mentre a Celico (820m) l'aria resta asciutta e limpida.",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Regime Stabile / Assenza di Stau significativo',
      windDynamics: 'Calma di vento notturna da irraggiamento a Casole, deboli brezze orografiche diurne (S/SW)',
      temperatureRegime: "Marcata inversione notturna a Casole (più fredda di Celico all'alba); aria mite e asciutta in quota",
      convectiveRisk: 'Nullo (colonna atmosferica compressa e fortemente stabile, zero moti ascensionali)'
    }
  },

  ANTICICLONE_AZZORRE: {
    id: 'ANTICICLONE_AZZORRE',
    badgeLabel: 'Anticiclone Oceanico delle Azzorre',
    badgeSubtitle: 'Aria Temperata & Stabilità',
    fullTitle: 'Anticiclone Oceanico delle Azzorre (Aria Temperata Oceanica)',
    colorTheme: 'cyan-blue',
    gradientClass: 'bg-gradient-to-r from-teal-600 via-cyan-700 to-blue-700',
    borderClass: 'border-cyan-300',
    indicatorDotClass: 'bg-cyan-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #0d9488 0%, #0e7490 50%, #1d4ed8 100%)',
      borderColor: '#67e8f9',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(14, 116, 144, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      "Anticiclone delle Azzorre proteso verso la penisola italiana con asse euro-atlantico. L'afflusso di masse d'aria oceanica temperata garantisce stabilità barica duratura. Sulla Presila Cosentina la ventilazione debole o moderata dai quadranti occidentali assicura ottima visibilità sulla Valle del Crati, inversioni termiche notturne nella conca di Casole Bruzio (671m) e giornate terse e stabili a Celico (820m).",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Regime Stabile / Assenza di Stau significativo',
      windDynamics: 'Ventilazione debole/moderata da W/NW con calma notturna da irraggiamento a Casole',
      temperatureRegime: 'Valori in media stagionale WMO con inversione termica notturna nelle conche vallive',
      convectiveRisk: 'Nullo o trascurabile (assenza di moti convettivi o temporali orografici)'
    }
  },

  SACCATURA_BALCANICA: {
    id: 'SACCATURA_BALCANICA',
    badgeLabel: 'Saccatura Balcanica / Rientro Freddo da Est',
    badgeSubtitle: 'Stau Orientale & Foehn Favonico',
    fullTitle: 'Saccatura Balcanica / Rientro Freddo da Est (Stau Ionico & Calo Termico)',
    colorTheme: 'blue-cobalt',
    gradientClass: 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900',
    borderClass: 'border-blue-300',
    indicatorDotClass: 'bg-blue-400',
    badgeStyle: {
      background: 'linear-gradient(135deg, #1d4ed8 0%, #4338ca 50%, #1e3a8a 100%)',
      borderColor: '#93c5fd',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(29, 78, 216, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      "Saccatura Balcanica con discesa di masse d'aria fredda continentale nord-orientale verso il Mezzogiorno. Sul versante presilano l'interazione orografica con l'altopiano della Sila è netta: stau lungo i versanti ionici orientali, mentre su Celico (820m) e Casole Bruzio (671m) i venti di Grecale e Tramontana valicano il crinale silano generando aria più secca al suolo, calo termico e possibili addensamenti sui rilievi.",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Marcato stau su Sila orientale, parziale Foehn favonico verso Celico/Valle del Crati',
      windDynamics: 'Raffiche fredde e sostenute di Grecale/Tramontana (N/NE, 0°-110°) fino a 35-50 km/h',
      temperatureRegime: 'Forte anomalia termica negativa a 850 hPa (aria fredda artica/continentale)',
      convectiveRisk: 'Rovesci orografici intermittenti su crinali orientali, nubi compatte a Celico'
    }
  },

  SACCATURA_ATLANTICA: {
    id: 'SACCATURA_ATLANTICA',
    badgeLabel: "Saccatura Atlantica / Cavo d'Onda Occidentale",
    badgeSubtitle: 'Flusso Umido Sud-Occidentale',
    fullTitle: "Saccatura Atlantica / Cavo d'Onda Occidentale (Flusso Umido Sud-Occidentale)",
    colorTheme: 'sky-blue',
    gradientClass: 'bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700',
    borderClass: 'border-sky-300',
    indicatorDotClass: 'bg-sky-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 50%, #4338ca 100%)',
      borderColor: '#7dd3fc',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(2, 132, 199, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      "Saccatura Atlantica in affondo sul Mediterraneo occidentale con vivace cavo d'onda depressionario. Il flusso sud-occidentale caldo-umido convoglia masse d'aria instabile dal Tirreno verso la Calabria, con incremento della copertura nuvolosa, ventilazione sostenuta lungo i crinali presilani e piogge in risalita verso Celico (820m) e Casole Bruzio (671m).",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Sollevamento orografico forzato (stau tirrenico) con raffiche sottovento',
      windDynamics: 'Venti tesi e rafficati da S/SW/W (180°-270°) con rinforzi sul Cannavino',
      temperatureRegime: 'Aria mite e umida in risalita, gradiente termico verticale omogeneo',
      convectiveRisk: 'Elevato per fronti perturbati organizzati e rovesci di pioggia'
    }
  },

  GOCCIA_FREDDA: {
    id: 'GOCCIA_FREDDA',
    badgeLabel: 'Goccia Fredda / Cut-off Ciclonico',
    badgeSubtitle: 'Instabilità Baroclina in Quota',
    fullTitle: 'Goccia Fredda / Cut-off Ciclonico (Aria Gelida & Instabilità in Quota)',
    colorTheme: 'purple-violet',
    gradientClass: 'bg-gradient-to-r from-purple-700 via-violet-700 to-purple-900',
    borderClass: 'border-purple-300',
    indicatorDotClass: 'bg-purple-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #7e22ce 0%, #6d28d9 50%, #581c87 100%)',
      borderColor: '#d8b4fe',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(126, 34, 206, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      'Goccia Fredda / Cut-off Ciclonico attivo sulla Calabria con nucleo freddo marcato in quota (Z500 <= 5560 gpm / T500 <= -22°C oppure instabilità convettiva reale). La spiccata instabilità verticale attiva rovesci, possibili temporali o graupel tra Celico (820m) e Casole Bruzio (671m) e sensibile calo della quota neve sui rilievi silani.',
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Moti ascensionali convettivi intensi e circolazione ciclonica in quota',
      windDynamics: 'Venti ciclonici a raffica variabile durante i nuclei precipitativi',
      temperatureRegime: 'Brusco calo termico nei rovesci; forte gradiente T850-T500 con rischio graupel/neve in Sila',
      convectiveRisk: 'Elevato (rovesci orografici, temporali e grandine/graupel a carattere locale)'
    }
  },

  CICLONE_MEDITERRANEO: {
    id: 'CICLONE_MEDITERRANEO',
    badgeLabel: 'Depressione Ciclonica Mediterranea',
    badgeSubtitle: 'Vortice Ciclonico Severo',
    fullTitle: 'Depressione Ciclonica Mediterranea (Vortice Ciclonico Severo)',
    colorTheme: 'rose-dark',
    gradientClass: 'bg-gradient-to-r from-rose-800 via-pink-900 to-purple-950',
    borderClass: 'border-rose-300',
    indicatorDotClass: 'bg-rose-400',
    badgeStyle: {
      background: 'linear-gradient(135deg, #9f1239 0%, #831843 50%, #3b0764 100%)',
      borderColor: '#fda4af',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(159, 18, 57, 0.5)'
    },
    presilaMicroclimaticSynthesis:
      "Depressione Ciclonica Mediterranea profonda con minimo barico inferiore a 1005 hPa centrata sui mari meridionali. Il marcato gradiente barico orizzontale alimenta correnti sostenute a rotazione ciclonica, piogge diffuse e raffiche intense tra Celico (820m) e Casole Bruzio (671m).",
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Stau orografico massivo e forzato su entrambi i versanti montuosi',
      windDynamics: 'Venti sostenuti di burrasca (>40 km/h) con forti raffiche sui crinali',
      temperatureRegime: "Colonna d'aria omotermica e satura dal suolo alle alte quote",
      convectiveRisk: 'Critico per precipitazioni intense e rovesci persistenti'
    }
  },

  PALUDE_BARICA: {
    id: 'PALUDE_BARICA',
    badgeLabel: 'Campo Barico Livellato',
    badgeSubtitle: 'Gradienti Deboli & Variabilità Locale',
    fullTitle: 'Campo Barico Livellato (Gradienti Deboli & Termo-Convezione Locale)',
    colorTheme: 'amber-emerald',
    gradientClass: 'bg-gradient-to-r from-amber-600 via-yellow-700 to-emerald-800',
    borderClass: 'border-amber-300',
    indicatorDotClass: 'bg-amber-300',
    badgeStyle: {
      background: 'linear-gradient(135deg, #d97706 0%, #b45309 50%, #065f46 100%)',
      borderColor: '#fde047',
      color: '#FFFFFF',
      boxShadow: '0 4px 14px rgba(217, 119, 6, 0.45)'
    },
    presilaMicroclimaticSynthesis:
      'Campo barico livellato (1010–1014 hPa) con gradienti orizzontali deboli sulla Calabria. La dinamica locale sulla Presila è modulata soprattutto dal ciclo termico diurno, con mattinate tranquille, brezze vallive tra Casole Bruzio (671m) e Celico (820m) e possibile sviluppo cumuliforme pomeridiano sui rilievi.',
    presilaLocalImpactDetails: {
      stauOrFoehn: 'Regime di brezza con debole convezione termo-orografica diurna',
      windDynamics: 'Regime di deboli brezze (< 15 km/h), eventuali rinforzi solo sotto i cumuli',
      temperatureRegime: 'Escursione termica regolare tra fondovalle e fascia montana presilana',
      convectiveRisk: 'Basso o moderato nelle ore centrali lungo i crinali silani'
    }
  }
};

/**
 * Classificatore fisico deterministico unico per tutta l'app.
 * Applica soglie fisiche realistiche per la Calabria (nessuna falsa Goccia Fredda).
 */
export function classifySynopticPatternCore(params: {
  mslp: number;
  z500: number;
  t850: number;
  t500?: number;
  windDir: number;
  windSpeed: number;
  cloudCover?: number;
  precipProb?: number;
  precipNow?: number;
  rain24h?: number;
  deltaZ500?: number;
  deltaT850?: number;
}): { patternId: SynopticPatternId; confidenceScore: number; diagnostic: string } {
  const { mslp, z500, t850, windDir, windSpeed } = params;
  const t500 = params.t500 ?? -15.0;
  const cloudCover = params.cloudCover ?? 20;
  const precipProb = params.precipProb ?? 0;
  const precipNow = params.precipNow ?? 0;
  const rain24h = params.rain24h ?? 0;
  const deltaZ500 = params.deltaZ500 ?? (z500 - 5760);
  const deltaT850 = params.deltaT850 ?? (t850 - 13.0);

  const isNorthEastSector = windDir >= 345 || windDir <= 115;
  const isSouthWestSector = windDir >= 140 && windDir <= 235;
  const isWestNorthWestSector = windDir >= 240 && windDir <= 340;
  const isWesterlySoutherlySector = windDir >= 165 && windDir <= 305;

  const isBreezeMicroNoise = windSpeed < 12.0;
  const isHighWind850 = windSpeed >= 24.5;
  const hasMoistureOrRain = cloudCover >= 70 || precipNow > 0 || rain24h > 0;
  const isFlussoUmidoOccidentale = isWesterlySoutherlySector && isHighWind850 && hasMoistureOrRain;

  // Soglie rigorose Goccia Fredda / Cut-off Ciclonico per la Calabria:
  // SOLO se Z500 <= 5560 gpm E T500 <= -22°C, oppure con instabilità/precipitazioni reali (precip_prob >= 60%)
  const isSevereColdCutOff = z500 <= 5560 && t500 <= -22.0;
  const isConvectiveCutOffWithRain =
    precipProb >= 60 &&
    (z500 <= 5640 || t500 <= -20.0 || (precipNow > 0.2 && z500 <= 5680 && t500 <= -18.5));
  const isGocciaFredda = isSevereColdCutOff || isConvectiveCutOffWithRain;

  // Soglia Blando Promontorio / Campo Barico Livellato con Aria Fresca in Quota:
  // Z500 tra 5600 e 5680 gpm, MSLP >= 1018 hPa e precip_prob < 30%
  // Estesa coerentemente anche tra 5565 e 5719 gpm con alta pressione e assenza di piogge/burrasche fredde
  const isExactBlandoPromontorio =
    z500 >= 5600 && z500 <= 5680 && mslp >= 1018.0 && precipProb < 30;
  const isExtendedBlandoPromontorio =
    z500 >= 5565 &&
    z500 < 5720 &&
    mslp >= 1016.5 &&
    precipProb < 30 &&
    precipNow <= 0.1 &&
    rain24h < 0.5 &&
    !(isNorthEastSector && windSpeed >= 25 && t850 <= 8.0);

  let patternId: SynopticPatternId;
  let confidenceScore: number;
  let diagnostic: string;

  if (isFlussoUmidoOccidentale) {
    patternId = 'FLUSSO_UMIDO_OCCIDENTALE';
    confidenceScore = 95;
    diagnostic = `Flusso umido atlantico / richiamo da Ponente-Libeccio in quota con pressione al suolo livellata (~${Math.round(mslp)} hPa) e azione di sbarramento orografico (stau) sul versante tirrenico e sui contrafforti occidentali della Presila.`;
  } else if (mslp < 1005.0 || (mslp < 1007.0 && (windSpeed >= 28 || rain24h >= 25.0))) {
    patternId = 'CICLONE_MEDITERRANEO';
    confidenceScore = mslp < 1002 ? 98 : 92;
    diagnostic = `MSLP marcatamente depressa (${mslp.toFixed(1)} hPa < 1005 hPa) con gradiente barico ciclonico severo e venti a ${windSpeed.toFixed(0)} km/h.`;
  } else if (isGocciaFredda) {
    patternId = 'GOCCIA_FREDDA';
    confidenceScore = isSevereColdCutOff ? 96 : 90;
    diagnostic = `Goccia Fredda / Cut-off Ciclonico attivo (Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C, probabilità pioggia ${precipProb}%): aria fredda in quota e instabilità convettiva sulla Presila.`;
  } else if (isExactBlandoPromontorio || isExtendedBlandoPromontorio) {
    patternId = 'BLANDO_PROMONTORIO';
    confidenceScore = 94;
    diagnostic = `Campo barico livellato al suolo (MSLP ${mslp.toFixed(1)} hPa >= 1018 hPa) con Z500 intermedio (${z500} gpm) e aria fresca in quota (T500 ${t500.toFixed(1)}°C), pioggia al ${precipProb}%: stabilità atmosferica prevalente, nuvolosità irregolare o velature innocue e assenza di fenomeni organizzati.`;
  } else if (
    isNorthEastSector &&
    (t850 <= 13.0 || deltaT850 <= 0.5 || mslp <= 1018.0 || windSpeed >= 12.0)
  ) {
    patternId = 'SACCATURA_BALCANICA';
    confidenceScore = windDir >= 20 && windDir <= 80 && t850 <= 9.0 ? 96 : 90;
    if (mslp >= 1016.0) {
      diagnostic = `Configurazione anticiclonica con rientro freddo continentale dai Balcani: correnti nord-orientali da ${windDir.toFixed(0)}° a ${windSpeed.toFixed(0)} km/h (T850 ${t850.toFixed(1)}°C) e parziale effetto di stau sui versanti orientali della Sila.`;
    } else {
      diagnostic = `Saccatura balcanica con afflusso fresco da est: MSLP ${mslp.toFixed(1)} hPa, ventilazione da ${windDir.toFixed(0)}° (N/NE/E) a ${windSpeed.toFixed(0)} km/h, T850 ${t850.toFixed(1)}°C.`;
    }
  } else if (mslp >= 1009.5 && mslp <= 1014.5 && windSpeed <= 15.0 && z500 <= 5780) {
    patternId = 'PALUDE_BARICA';
    confidenceScore = windSpeed <= 12 ? 93 : 86;
    diagnostic = `Gradiente barico livellato al suolo (${mslp.toFixed(1)} hPa) con deboli brezze orografiche (${windSpeed.toFixed(0)} km/h) e variabilità locale diurna.`;
  } else if (
    mslp <= 1015.0 &&
    windDir >= 170 &&
    windDir <= 280 &&
    (z500 <= 5755 || deltaZ500 <= -10 || windSpeed > 16 || rain24h > 1.5 || precipProb >= 40)
  ) {
    patternId = 'SACCATURA_ATLANTICA';
    confidenceScore = mslp <= 1012 ? 93 : 87;
    diagnostic = `Pressione al suolo in flessione (${mslp.toFixed(1)} hPa) sotto flusso umido instabile da ${windDir.toFixed(0)}° (S/SW/W) con Z500 a ${z500} gpm.`;
  } else if (
    mslp >= 1015.0 &&
    z500 >= 5720 &&
    (t850 >= 13.5 || deltaT850 >= 0.5) &&
    (isSouthWestSector || (isBreezeMicroNoise && z500 >= 5780))
  ) {
    patternId = 'ANTICICLONE_AFRICANO';
    confidenceScore = z500 >= 5800 && t850 >= 16 ? 96 : 90;
    diagnostic = `Campo anticiclonico solido (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm) con massa d'aria subtropicale calda a 850 hPa (${t850.toFixed(1)}°C).`;
  } else if (
    mslp >= 1015.5 &&
    z500 >= 5720 &&
    isWestNorthWestSector &&
    t850 <= 17.5 &&
    t850 >= 7.5 &&
    !isNorthEastSector &&
    rain24h === 0 &&
    !hasMoistureOrRain
  ) {
    patternId = 'ANTICICLONE_AZZORRE';
    confidenceScore = mslp >= 1018 ? 94 : 88;
    diagnostic = `Pressione al suolo elevata (${mslp.toFixed(1)} hPa, Z500 ${z500} gpm) con ventilazione oceanica da W/NW (${windDir.toFixed(0)}°) e T850 temperata (${t850.toFixed(1)}°C).`;
  } else if (mslp >= 1015.5) {
    if (z500 < 5720 && precipProb < 30) {
      patternId = 'BLANDO_PROMONTORIO';
      confidenceScore = 91;
      diagnostic = `Campo barico livellato (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C) con bassa probabilità di pioggia (${precipProb}%): stabilità prevalente e assenza di fenomeni organizzati.`;
    } else if (isNorthEastSector) {
      patternId = 'SACCATURA_BALCANICA';
      confidenceScore = 88;
      diagnostic = `Regime barico alto con influsso da Est-NordEst (${windDir.toFixed(0)}° Grecale/Tramontana) e T850 ${t850.toFixed(1)}°C.`;
    } else if (z500 >= 5780 && (t850 >= 14.0 || isSouthWestSector)) {
      patternId = 'ANTICICLONE_AFRICANO';
      confidenceScore = 86;
      diagnostic = `Regime anticiclonico prevalente a matrice subtropicale (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm, T850 ${t850.toFixed(1)}°C).`;
    } else if (z500 >= 5720 && !hasMoistureOrRain && rain24h === 0) {
      patternId = 'ANTICICLONE_AZZORRE';
      confidenceScore = 85;
      diagnostic = `Regime anticiclonico temperato di matrice oceanica (${mslp.toFixed(1)} hPa, Z500 ${z500} gpm, ventilazione da ${windDir.toFixed(0)}°).`;
    } else {
      patternId = 'PALUDE_BARICA';
      confidenceScore = 84;
      diagnostic = `Campo barico livellato (${mslp.toFixed(1)} hPa, Z500 ${z500} gpm) con variabilità locale e nuvolosità al ${cloudCover}%.`;
    }
  } else if (mslp <= 1011.0) {
    if (isNorthEastSector) {
      patternId = 'SACCATURA_BALCANICA';
      confidenceScore = 86;
      diagnostic = `Assetto barico ciclonico con curvatura da nord-est (${windDir.toFixed(0)}°).`;
    } else {
      patternId = 'SACCATURA_ATLANTICA';
      confidenceScore = 84;
      diagnostic = `Assetto barico ciclonico con curvatura da ovest/sud-ovest (${windDir.toFixed(0)}°).`;
    }
  } else {
    if (isNorthEastSector && (t850 <= 12.5 || deltaT850 <= -0.5)) {
      patternId = 'SACCATURA_BALCANICA';
      confidenceScore = 85;
      diagnostic = `Flusso fresco nord-orientale (${windDir.toFixed(0)}°) in regime barico intermedio (${mslp.toFixed(1)} hPa).`;
    } else if (z500 >= 5780 && t850 >= 14.0) {
      patternId = 'ANTICICLONE_AFRICANO';
      confidenceScore = 82;
      diagnostic = `Margine anticiclonico caldo con Z500 elevato (${z500} gpm).`;
    } else {
      patternId = 'PALUDE_BARICA';
      confidenceScore = 82;
      diagnostic = `Campo barico neutro intermedio (${mslp.toFixed(1)} hPa, Z500 ${z500} gpm, vento ${windSpeed.toFixed(0)} km/h).`;
    }
  }

  return { patternId, confidenceScore, diagnostic };
}

/**
 * UNICA FUNZIONE CENTRALIZZATA getSinotticaState():
 * Produce un solo oggetto di stato sinottico coerente al 100% tra:
 * - Card superiore ("Sintesi Sinottica Presilana" + 4 Impact Pills)
 * - Sezione inferiore ("Evoluzione Atmosferica & Previsione Sinottica" punti 1-4)
 */
export function getSinotticaState(input: SinotticaInput): UnifiedSinotticaState {
  const mslp = typeof input.mslpHpa === 'number' && !isNaN(input.mslpHpa) ? Number(input.mslpHpa.toFixed(1)) : 1016.0;
  const z500 = typeof input.z500Gpm === 'number' && !isNaN(input.z500Gpm) ? Math.round(input.z500Gpm) : 5720;
  const t850 = typeof input.t850C === 'number' && !isNaN(input.t850C) ? Number(input.t850C.toFixed(1)) : 10.0;
  const t500 = typeof input.t500C === 'number' && !isNaN(input.t500C) ? Number(input.t500C.toFixed(1)) : -15.0;
  const windDir = typeof input.wind850DirDeg === 'number' && !isNaN(input.wind850DirDeg) ? ((Math.round(input.wind850DirDeg) % 360) + 360) % 360 : 270;
  const windDirName = input.wind850DirName || formatItalianWindDirection(windDir);
  const windSpeed = typeof input.wind850SpeedKmh === 'number' && !isNaN(input.wind850SpeedKmh) ? Math.max(0, Math.round(input.wind850SpeedKmh)) : 12;
  const cloudCover = typeof input.cloudCoverPct === 'number' && !isNaN(input.cloudCoverPct) ? Math.max(0, Math.min(100, Math.round(input.cloudCoverPct))) : 20;
  const rawPrecipProb = typeof input.precipProbPct === 'number' && !isNaN(input.precipProbPct) ? Math.max(0, Math.min(100, Math.round(input.precipProbPct))) : 0;
  const precipNow = typeof input.precipNowMm === 'number' && !isNaN(input.precipNowMm) ? Math.max(0, Number(input.precipNowMm.toFixed(1))) : 0;
  const rawRain24h = typeof input.rain24hMm === 'number' && !isNaN(input.rain24hMm) ? Math.max(0, Number(input.rain24hMm.toFixed(1))) : 0;
  const coherent24h = enforceRainCoherence(
    rawRain24h,
    precipNow >= 0.2 ? Math.max(rawPrecipProb, 80) : rawPrecipProb
  );
  const rain24h = coherent24h.rainMm;
  const precipProb = coherent24h.rainProb;
  const probDisplay = coherent24h.rainProbDisplay;
  const humidity850 = typeof input.humidity850Pct === 'number' && !isNaN(input.humidity850Pct) ? Math.round(input.humidity850Pct) : 65;

  const deltaP6h = typeof input.deltaP6h === 'number' && !isNaN(input.deltaP6h) ? input.deltaP6h : 0;
  const deltaP24h = typeof input.deltaP24h === 'number' && !isNaN(input.deltaP24h) ? input.deltaP24h : 0;
  const deltaT850_24h = typeof input.deltaT850_24h === 'number' && !isNaN(input.deltaT850_24h) ? input.deltaT850_24h : 0;
  const lapseRate = Number((t850 - t500).toFixed(1));

  const classified = classifySynopticPatternCore({
    mslp,
    z500,
    t850,
    t500,
    windDir,
    windSpeed,
    cloudCover,
    precipProb,
    precipNow,
    rain24h,
    deltaZ500: input.deltaZ500,
    deltaT850: input.deltaT850
  });

  const patternId = classified.patternId;
  const config = SYNOPTIC_PATTERNS_CONFIG[patternId];

  const isStableOrAnticyclonic =
    patternId === 'BLANDO_PROMONTORIO' ||
    patternId === 'ANTICICLONE_AFRICANO' ||
    patternId === 'ANTICICLONE_AZZORRE' ||
    (patternId === 'PALUDE_BARICA' && precipProb < 30 && precipNow === 0);

  let baricPatternType: BaricPatternType = 'CAMPO_LIVELLATO_INTERMEDIO';
  let scenarioId: UnifiedSinotticaState['scenarioId'] = 'subtropical_heatwave';
  switch (patternId) {
    case 'FLUSSO_UMIDO_OCCIDENTALE':
      baricPatternType = 'FLUSSO_UMIDO_OCCIDENTALE';
      scenarioId = 'mediterranean_low_rain';
      break;
    case 'CICLONE_MEDITERRANEO':
      baricPatternType = 'MINIMO_DEPRESSIONARIO';
      scenarioId = 'mediterranean_low_rain';
      break;
    case 'GOCCIA_FREDDA':
    case 'SACCATURA_ATLANTICA':
      baricPatternType = 'SACCATURA_CICLONICA';
      scenarioId = 'mediterranean_low_rain';
      break;
    case 'SACCATURA_BALCANICA':
      baricPatternType = 'SACCATURA_CICLONICA';
      scenarioId = 'balkan_trough_cold_ne';
      break;
    case 'BLANDO_PROMONTORIO':
      baricPatternType = 'BLANDO_PROMONTORIO';
      scenarioId = 'subtropical_heatwave';
      break;
    case 'ANTICICLONE_AFRICANO':
    case 'ANTICICLONE_AZZORRE':
      baricPatternType = 'PROMONTORIO_ANTICICLONICO';
      scenarioId = 'subtropical_heatwave';
      break;
    case 'PALUDE_BARICA':
    default:
      baricPatternType = 'CAMPO_LIVELLATO_INTERMEDIO';
      scenarioId = 'subtropical_heatwave';
      break;
  }

  const t850Formatted = t850 > 0 ? `+${t850.toFixed(1)}` : `${t850.toFixed(1)}`;

  // 1. Descrizione Barica Unificata (Box 1)
  let baricDesc = '';
  if (patternId === 'FLUSSO_UMIDO_OCCIDENTALE') {
    baricDesc = `Flusso umido atlantico / richiamo da Ponente-Libeccio in quota con pressione al suolo livellata (~${Math.round(mslp)} hPa) e azione di sbarramento orografico (stau) sul versante tirrenico e sui contrafforti occidentali della Presila.`;
  } else if (patternId === 'BLANDO_PROMONTORIO') {
    baricDesc = `Campo Barico Livellato / Blando Promontorio con Aria Fresca in Quota (MSLP ${mslp.toFixed(1)} hPa, Geopotenziale Z500 a ${z500} gpm): pressione medio-alta e livellata al suolo senza minimi depressionari né saccature attive su Calabria e Presila; stabilità atmosferica prevalente con nuvolosità irregolare o velature innocue e assenza di fenomeni organizzati.`;
  } else if (patternId === 'ANTICICLONE_AFRICANO') {
    baricDesc = `Promontorio Subtropicale Africano ben strutturato (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): solida stabilità barica e subsidenza atmosferica su Calabria e Presila con cieli sereni o poco nuvolosi e assenza di precipitazioni.`;
  } else if (patternId === 'ANTICICLONE_AZZORRE') {
    baricDesc = `Anticiclone Oceanico delle Azzorre (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): stabilità barica diffusa con aria temperata oceanica, cieli sereni o poco nuvolosi e assenza di perturbazioni sulla Presila.`;
  } else if (patternId === 'GOCCIA_FREDDA') {
    baricDesc = `Goccia Fredda / Cut-off Ciclonico attivo (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C): circolazione depressionaria chiusa in quota capace di innescare instabilità convettiva e rovesci sulla Calabria e sui rilievi silani.`;
  } else if (patternId === 'CICLONE_MEDITERRANEO') {
    baricDesc = `Depressione Ciclonica Mediterranea profonda (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): isobare serrate e marcato gradiente barico con forte convergenza e precipitazioni diffuse sulla Calabria.`;
  } else if (patternId === 'SACCATURA_BALCANICA') {
    baricDesc = `Saccatura Balcanica / Rientro Freddo da Est (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): ventilazione da ${windDirName} (${windSpeed} km/h) con aria più fredda sui versanti orientali della Sila.`;
  } else if (patternId === 'SACCATURA_ATLANTICA') {
    baricDesc = `Saccatura Atlantica / Cavo d'Onda Occidentale (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): ondulazione baroclina in transito con richiamo umido sud-occidentale e nubi compatte.`;
  } else {
    baricDesc = `Campo Barico Livellato (MSLP ${mslp.toFixed(1)} hPa, Z500 ${z500} gpm): gradienti orizzontali deboli sulla Calabria in contesto di brezze locali.`;
  }

  // 2. Massa d'aria a 850 hPa e profilo in quota a 500 hPa (Box 2)
  const dirLower = windDirName.toLowerCase();
  const isMaritimeTyrrhenian =
    (windDir >= 180 && windDir <= 315) ||
    dirLower.includes('ponente') ||
    dirLower.includes('libeccio') ||
    dirLower.includes('maestrale');
  const isContinentalBalkan =
    (windDir >= 0 && windDir <= 110) ||
    windDir >= 345 ||
    dirLower.includes('grecale') ||
    dirLower.includes('tramontana') ||
    dirLower.includes('levante');

  let airMassDesc = '';
  if (patternId === 'FLUSSO_UMIDO_OCCIDENTALE') {
    airMassDesc = `Massa d'aria marittima atlantica temperata e umida a 850 hPa (${t850Formatted}°C), veicolata da sostenuto flusso da ${windDirName} (${windSpeed} km/h, UR ${humidity850}%), con sbarramento orografico (stau) sui versanti occidentali della Presila.`;
  } else if (patternId === 'BLANDO_PROMONTORIO') {
    airMassDesc = `Massa d'aria fresca in quota ma ben controllata al suolo (T850 ${t850Formatted}°C, T500 ${t500.toFixed(1)}°C, ΔT 850-500 = ${lapseRate.toFixed(1)}°C) con ventilazione da ${windDirName} a ${windSpeed} km/h: assenza di cut-off ciclonici attivi e stabilità atmosferica prevalente.`;
  } else if (isMaritimeTyrrhenian) {
    airMassDesc = `Massa d'aria marittima/oceanica a 850 hPa (${t850Formatted}°C) da ${windDirName} a ${windSpeed} km/h (UR ${humidity850}%).`;
  } else if (isContinentalBalkan) {
    airMassDesc = `Massa d'aria continentale/balcanica a 850 hPa (${t850Formatted}°C) con flussi da ${windDirName} a ${windSpeed} km/h, aria tersa e buona visibilità.`;
  } else {
    airMassDesc = `Massa d'aria temperata a 850 hPa (${t850Formatted}°C) con flusso da ${windDirName} a ${windSpeed} km/h.`;
  }

  let upperAirDesc = '';
  if (patternId === 'FLUSSO_UMIDO_OCCIDENTALE') {
    upperAirDesc = `Flusso zonale umido in quota (Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C) che alimenta addensamenti compatti e piogge orografiche sul versante tirrenico.`;
  } else if (patternId === 'BLANDO_PROMONTORIO') {
    upperAirDesc = `Il blando promontorio al suolo (${mslp.toFixed(1)} hPa) neutralizza la moderata freschezza in quota (Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C), impedendo l'innesco di fenomeni convettivi organizzati e limitando la fenomenologia a nuvolosità irregolare o velature innocue.`;
  } else if (patternId === 'ANTICICLONE_AFRICANO' || patternId === 'ANTICICLONE_AZZORRE') {
    upperAirDesc = `Geopotenziale Z500 elevato (${z500} gpm, T500 ${t500.toFixed(1)}°C): la subsidenza dinamica inibisce qualsiasi moto convettivo garantendo piena stabilità atmosferica su Celico e Casole Bruzio.`;
  } else if (patternId === 'GOCCIA_FREDDA') {
    upperAirDesc = `Nucleo freddo chiuso in quota (Z500 ${z500} gpm, T500 ${t500.toFixed(1)}°C, ΔT 850-500 = ${lapseRate.toFixed(1)}°C) con spiccata instabilità termodinamica e rischio rovesci sulla Presila.`;
  } else {
    upperAirDesc = `Profilo in quota con Z500 = ${z500} gpm e T500 = ${t500.toFixed(1)}°C (ΔT 850-500 = ${lapseRate.toFixed(1)}°C).`;
  }

  // 3. Cielo, precipitazioni e orografia Presila (Box 4)
  let orographicDesc = '';
  if (patternId === 'FLUSSO_UMIDO_OCCIDENTALE') {
    orographicDesc = `Flusso marittimo umido da ${windDirName}: attivo sollevamento orografico (stau tirrenico) con addensamenti serrati tra Celico (#2610, 820m) e Casole Bruzio (671m).`;
  } else if (patternId === 'BLANDO_PROMONTORIO') {
    orographicDesc =
      windSpeed < 20 && precipProb < 30
        ? `Regime Stabile / Assenza di Stau significativo: ventilazione da ${windDirName} (${windSpeed} km/h) debole o moderata sui crinali, con brezze locali regolari tra Celico (820m) e Casole Bruzio (671m).`
        : `Ventilazione da ${windDirName} a ${windSpeed} km/h in contesto di stabilità prevalente e assenza di precipitazioni organizzate tra Celico (820m) e Casole Bruzio (671m).`;
  } else if (isContinentalBalkan) {
    orographicDesc = `Ventilazione da ${windDirName} sul versante orientale della Sila: flusso che lambisce Celico (#2610, 820m) e Casole Bruzio (671m).`;
  } else if (dirLower.includes('ponente') || dirLower.includes('maestrale')) {
    orographicDesc = `Flusso marittimo da ${windDirName} con ventilazione locale debole o moderata tra Valle del Crati, Celico (820m) e Casole Bruzio (671m).`;
  } else {
    orographicDesc = `Flusso orografico da ${windDirName} a ${windSpeed} km/h con ventilazione locale tra Celico (820m) e Casole Bruzio (671m).`;
  }

  let skyPrecipDesc = '';
  if (precipNow >= 0.2) {
    skyPrecipDesc =
      rain24h >= 0.5
        ? `Copertura nuvolosa (${cloudCover}%) con precipitazioni in atto (attuale ${precipNow.toFixed(1)} mm/h; attesi ${rain24h.toFixed(1)} mm nelle prossime 24h, probabilità massima ${probDisplay}).`
        : `Copertura nuvolosa (${cloudCover}%) con precipitazioni in atto (attuale ${precipNow.toFixed(1)} mm/h; probabilità nelle prossime 24h ${probDisplay}).`;
  } else if (rain24h >= 0.5) {
    skyPrecipDesc = `Copertura nuvolosa (${cloudCover}%) con fase attualmente asciutta (attuale ${precipNow.toFixed(1)} mm/h); attesi ${rain24h.toFixed(1)} mm nelle prossime 24h (probabilità massima ${probDisplay}).`;
  } else if (rain24h >= 0.2) {
    skyPrecipDesc = `Copertura nuvolosa (${cloudCover}%) con fase attualmente asciutta (attuale 0.0 mm/h); possibili deboli piovaschi nelle prossime 24h (${rain24h.toFixed(1)} mm attesi, probabilità massima ${probDisplay}).`;
  } else if (cloudCover === 0 && precipProb === 0) {
    skyPrecipDesc = `Cielo sereno e terso (copertura nuvolosa 0%), tempo pienamente stabile e soleggiato con assenza di precipitazioni (probabilità pioggia 24h 0%).`;
  } else if (cloudCover <= 30 && precipProb < 30) {
    skyPrecipDesc = `Cielo sereno o con velature innocue (${cloudCover}% di copertura), tempo stabile e assenza di fenomeni organizzati (probabilità pioggia 24h ${probDisplay}).`;
  } else if (isStableOrAnticyclonic && precipProb < 30) {
    skyPrecipDesc = `Nuvolosità irregolare o velature innocue (${cloudCover}% di copertura), stabilità atmosferica prevalente e assenza di precipitazioni significative (probabilità pioggia 24h ${probDisplay}).`;
  } else if (cloudCover >= 70 && precipProb >= 30) {
    skyPrecipDesc = `Cielo nuvoloso (${cloudCover}% di copertura) con probabilità massima di pioggia nelle prossime 24h al ${probDisplay}.`;
  } else if (cloudCover >= 35) {
    skyPrecipDesc = `Cielo parzialmente nuvoloso o con nuvolosità irregolare (${cloudCover}% di copertura), fenomeni organizzati assenti (probabilità pioggia 24h ${probDisplay}).`;
  } else {
    skyPrecipDesc = `Cielo prevalentemente sereno o poco nuvoloso (${cloudCover}% di copertura), precipitazioni assenti (probabilità pioggia 24h ${probDisplay}).`;
  }

  // 4. Tendenza 6-12h (Pulizia testuale Punto 3)
  let trendDesc = '';
  if (deltaP6h <= -1.2) {
    trendDesc =
      precipProb < 30 && isStableOrAnticyclonic
        ? `Nelle prossime 6-12 ore: lieve calo barico (${deltaP6h.toFixed(1)} hPa) con mantenimento di condizioni stabili e asciutte sulla Presila.`
        : `Nelle prossime 6-12 ore: rapido calo barico (${deltaP6h.toFixed(1)} hPa) e intensificazione dei venti per avvicinamento di aria più instabile.`;
  } else if (deltaP6h >= 1.2) {
    if (precipProb < 30 || isStableOrAnticyclonic) {
      trendDesc = `Nelle prossime 6-12 ore: consolidamento dei valori barici (+${deltaP6h.toFixed(1)} hPa) con mantenimento di condizioni stabili e asciutte sulla Presila.`;
    } else {
      trendDesc = `Nelle prossime 6-12 ore: ripresa dei valori barici (+${deltaP6h.toFixed(1)} hPa) e graduale attenuazione dell'instabilità verso una fase di miglioramento.`;
    }
  } else {
    if (precipProb < 30 || isStableOrAnticyclonic) {
      trendDesc = `Nelle prossime 6-12 ore: assetto barico sostanzialmente stazionario (${deltaP6h >= 0 ? '+' : ''}${deltaP6h.toFixed(1)} hPa a 6h; ${deltaP24h >= 0 ? '+' : ''}${deltaP24h.toFixed(1)} hPa a 24h) con mantenimento di condizioni stabili e asciutte sulla Presila.`;
    } else {
      trendDesc = `Nelle prossime 6-12 ore: assetto barico sostanzialmente stazionario (${deltaP6h >= 0 ? '+' : ''}${deltaP6h.toFixed(1)} hPa a 6h; ${deltaP24h >= 0 ? '+' : ''}${deltaP24h.toFixed(1)} hPa a 24h).`;
    }
  }

  if (Math.abs(deltaT850_24h) >= 1.5) {
    trendDesc += ` Sul profilo termico in quota a 850 hPa è attesa una variazione di ${deltaT850_24h > 0 ? '+' : ''}${deltaT850_24h.toFixed(1)}°C nelle 24 ore.`;
  }

  // 5. Pills microclimatiche (con regola esplicita su Stau / Foehn)
  let stauOrFoehnPill = config.presilaLocalImpactDetails.stauOrFoehn;
  if (precipProb < 30 && windSpeed < 20) {
    stauOrFoehnPill = 'Regime Stabile / Assenza di Stau significativo';
  }

  const impactDetails = {
    stauOrFoehn: stauOrFoehnPill,
    windDynamics:
      patternId === 'BLANDO_PROMONTORIO'
        ? `Venti in quota a 850 hPa da ${windDirName} a ${windSpeed} km/h; ventilazione debole o moderata al suolo tra Celico (820m) e Casole Bruzio (671m)`
        : config.presilaLocalImpactDetails.windDynamics,
    temperatureRegime:
      patternId === 'BLANDO_PROMONTORIO'
        ? `Aria fresca in quota (T850 ${t850Formatted}°C, T500 ${t500.toFixed(1)}°C) senza instabilità convettiva attiva`
        : config.presilaLocalImpactDetails.temperatureRegime,
    convectiveRisk: config.presilaLocalImpactDetails.convectiveRisk
  };

  // 6. Testo Top Synthesis ("Sintesi Sinottica Presilana")
  const zeroTermicoQuota = Math.max(800, Math.round(1500 + t850 * 154));
  const t850Plus24 = input.t850Plus24 ?? Number((t850 - 0.5).toFixed(1));
  const t850Plus48 = input.t850Plus48 ?? Number((t850 - 0.8).toFixed(1));
  const t850Plus24Fmt = t850Plus24 > 0 ? `+${t850Plus24.toFixed(1)}` : `${t850Plus24.toFixed(1)}`;
  const t850Plus48Fmt = t850Plus48 > 0 ? `+${t850Plus48.toFixed(1)}` : `${t850Plus48.toFixed(1)}`;
  const delta24Val = Number((t850Plus24 - t850).toFixed(1));
  const delta24Fmt = delta24Val > 0 ? `+${delta24Val.toFixed(1)}` : `${delta24Val.toFixed(1)}`;
  const tCelicoStr = input.celicoTemp != null ? `${input.celicoTemp.toFixed(1)}°C` : '--';
  const tCasoleStr = input.casoleTemp != null ? `${input.casoleTemp.toFixed(1)}°C` : '--';

  const rainSummaryInline =
    rain24h >= 0.5
      ? `attesi ${rain24h.toFixed(1)} mm nelle prossime 24h, probabilità massima ${probDisplay}`
      : `probabilità pioggia 24h ${probDisplay}`;

  const topSynthesisText = `${config.presilaMicroclimaticSynthesis} [Telemetria & Termodinamica: Isoterma 850 hPa a ${t850Formatted}°C con Z500 a ${z500} gpm, T500 a ${t500.toFixed(1)}°C, MSLP ${mslp.toFixed(1)} hPa e zero termico a circa ${zeroTermicoQuota}m s.l.m.; tendenza a 24h a ${t850Plus24Fmt}°C (Δ ${delta24Fmt}°C) e a 48h a ${t850Plus48Fmt}°C. Vento in quota a 850 hPa previsto da ${windDirName} a ${windSpeed} km/h (${rainSummaryInline}). Rilevazioni in-situ attuali: Celico 820m ${tCelicoStr}, Casole Bruzio 671m ${tCasoleStr}].`;

  // 7. Contenuto unificato dei 4 Box inferiori ("Evoluzione Atmosferica & Previsione Sinottica")
  const box1Barica = `MSLP = ${mslp.toFixed(1)} hPa. ${baricDesc}`;
  const box2MasseAria = `Z500 = ${z500} gpm, T500 = ${t500.toFixed(1)}°C • T850 = ${t850Formatted}°C (ΔT 850-500: ${lapseRate.toFixed(1)}°C). ${airMassDesc} ${upperAirDesc}`;

  let box3CalabriaPresila = '';
  if (patternId === 'FLUSSO_UMIDO_OCCIDENTALE') {
    box3CalabriaPresila =
      `Quadro sinottico in tempo reale sulla Presila (Celico/Casole Bruzio): ${baricDesc} ` +
      `Addensamenti compatti e precipitazioni continue o intermittenti da stau sui contrafforti esposti di Celico (820m) e Casole Bruzio (671m), con parziale ombra pluviometrica sui versanti ionici orientali (${precipNow >= 0.2 ? `attuale ${precipNow.toFixed(1)} mm/h; ` : `attuale 0.0 mm/h; `}attesi ${rain24h.toFixed(1)} mm nelle prossime 24h, probabilità massima ${probDisplay}). ${trendDesc}`;
  } else {
    box3CalabriaPresila =
      `Quadro sinottico in tempo reale sulla Presila (Celico/Casole Bruzio): ${config.fullTitle}. ` +
      `${skyPrecipDesc} ${trendDesc}`;
  }

  const box4CelicoCasole = `Vento medio a 850 hPa da ${windDirName} con velocità di ${windSpeed} km/h. ${orographicDesc} • ${skyPrecipDesc}`;

  const whatTheMapsSay = {
    z500: `Z500 = ${z500} gpm, T500 = ${t500.toFixed(1)}°C. ${upperAirDesc}`,
    t850: `T850 = ${t850Formatted}°C. ${airMassDesc}`,
    slp: box1Barica,
    wind850: `Vento medio a 850 hPa da ${windDirName} con velocità di ${windSpeed} km/h. ${orographicDesc}`,
    precip: skyPrecipDesc,
    conclusion: box3CalabriaPresila
  };

  return {
    patternId,
    baricPatternType,
    scenarioId,
    isStableOrAnticyclonic,
    badgeLabel: config.badgeLabel,
    badgeSubtitle: config.badgeSubtitle,
    fullTitle: config.fullTitle,
    colorTheme: config.colorTheme,
    gradientClass: config.gradientClass,
    borderClass: config.borderClass,
    indicatorDotClass: config.indicatorDotClass,
    badgeStyle: config.badgeStyle,
    confidenceScore: classified.confidenceScore,
    diagnosticExplanation: classified.diagnostic,
    presilaMicroclimaticSynthesis: config.presilaMicroclimaticSynthesis,
    topSynthesisText,
    impactDetails,
    boxes: {
      box1Barica,
      box2MasseAria,
      box3CalabriaPresila,
      box4CelicoCasole
    },
    analysisCompat: {
      baricPatternType,
      airMassType: airMassDesc,
      instabilityEvaluation: upperAirDesc,
      baricTrendDescription: trendDesc,
      shortTermTrend: trendDesc,
      synthesizedParagraph: box3CalabriaPresila,
      whatTheMapsSay
    },
    metrics: {
      mslp,
      z500,
      t850,
      t500,
      lapseRate,
      windDir,
      windDirName,
      windSpeed,
      cloudCover,
      precipProb,
      precipNow,
      rain24h
    }
  };
}
