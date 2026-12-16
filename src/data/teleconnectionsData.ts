export interface TeleconnectionIndex {
  id: 'ENSO' | 'AO' | 'NAO' | 'MJO' | 'QBO' | 'SST_MED';
  name: string;
  fullName: string;
  currentValue: number | string;
  unit?: string;
  phase: string;
  phaseType: 'positive' | 'neutral' | 'negative' | 'warm' | 'cold';
  trend: string;
  description: string;
  mediterraneanImpact: string;
  casoleImpact: string;
  lastUpdated: string;
}

export interface MonthlyTeleconnectionOutlook {
  monthKey: string; // "2026-09"
  monthName: string; // "Settembre 2026"
  season: 'Autunno' | 'Inverno' | 'Primavera' | 'Estate';
  expectedTempAnomaly: number; // e.g. +0.8 °C
  expectedPrecipAnomaly: number; // e.g. -15% or +20%
  dominantPattern: string;
  confidenceLevel: 'Medio-Alta' | 'Media' | 'Bassa (Tendenza Climatica)';
  scenarioProbabilities: {
    aboveNormal: number; // %
    nearNormal: number; // %
    belowNormal: number; // %
  };
  keyDrivers: string[];
  synopticAnalysis: string;
  localImpactPresila: string;
  snowLevelExpected?: string;
}

export const TELECONNECTION_INDICES: TeleconnectionIndex[] = [
  {
    id: 'ENSO',
    name: 'ENSO (El Niño / La Niña)',
    fullName: 'El Niño-Southern Oscillation (Niño 3.4)',
    currentValue: +1.9,
    unit: '°C SST',
    phase: 'Fase El Niño Forte (Super Niño)',
    phaseType: 'warm',
    trend: 'consolidato / picco caldo',
    description: 'Forte anomalia termica positiva delle acque superficiali nel Pacifico equatoriale centro-orientale (Niño 3.4 > +1.5°C / +2.0°C).',
    mediterraneanImpact: 'Durante una fase di El Niño forte, la Corrente a Getto Subtropicale (Subtropical Jet Stream) si intensifica e si abbassa di latitudine verso il bacino del Mediterraneo. Questo assetto stimola un\'intensa attività ciclonica tra il Tirreno e le Baleari, con frequenti richiami di masse d\'aria caldo-umide sciroccali e libecciate nordafricane verso il Sud Italia. Le temperature tendono a collocarsi costantemente sopra la media climatica (+1.0°C / +2.0°C), con piogge autunnali abbondanti da sbarramento orografico sui versanti occidentali ma quota neve molto elevata in montagna.',
    casoleImpact: 'A Casole Bruzio (671m Presila Cosentina): autunno molto piovoso con accumuli pluviometrici significativi per effetto stau delle correnti sud-occidentali; temperature miti con minime notturne elevate e assenza di gelate precoci. Sulla Sila la neve cadrà abbondante quasi solo ad alta quota (>1600-1800m), mentre a quote intermedie le precipitazioni saranno a prevalente carattere piovoso.',
    lastUpdated: 'Settembre 2026'
  },
  {
    id: 'AO',
    name: 'AO (Arctic Oscillation)',
    fullName: 'Oscillazione Artica',
    currentValue: +0.35,
    unit: 'indice adimensionale',
    phase: 'Neutro-Positiva',
    phaseType: 'positive',
    trend: 'stazionario',
    description: 'Misura la differenza di pressione tra il polo artico e le medie latitudini (37°-45°N), definendo la compattezza del Vortice Polare.',
    mediterraneanImpact: 'Fase debolmente positiva: Vortice Polare moderatamente compatto. Ridotta frequenza di grandi irruzioni artiche premature nel Mediterraneo, con tempo più temperato al Sud.',
    casoleImpact: 'Regime termico spesso vicino o leggermente superiore alla norma climatica nella Presila, con escursioni termiche marcate tra notte (inversione termica nella valle del Crati) e pomeriggio soleggiato.',
    lastUpdated: 'Settembre 2026'
  },
  {
    id: 'NAO',
    name: 'NAO (North Atlantic Oscillation)',
    fullName: 'Oscillazione Nord-Atlantica',
    currentValue: +0.28,
    unit: 'indice adimensionale',
    phase: 'Neutro-Debolmente Positiva',
    phaseType: 'positive',
    trend: 'stazionario',
    description: 'Gradiente barico tra la depressione d\'Islanda e l\'anticiclone subtropicale delle Azzorre.',
    mediterraneanImpact: 'Con NAO debolmente positiva il flusso perturbato oceanico scorre prevalentemente sull\'Europa centro-settentrionale, ma consente periodiche saccature tirreniche con ciclogenesi secondarie.',
    casoleImpact: 'Alternanza tra parentesi stabili anticicloniche e rapide perturbazioni atlantiche da W/SW con piogge moderate sui versanti occidentali presilani.',
    lastUpdated: 'Settembre 2026'
  },
  {
    id: 'SST_MED',
    name: 'SST Mediterraneo (Tirreno & Ionio)',
    fullName: 'Sea Surface Temperature Anomaly bacini meridionali',
    currentValue: +1.6,
    unit: '°C sopra media',
    phase: 'Molto Caldo / Anomalia Positiva Elevata',
    phaseType: 'warm',
    trend: 'in discesa lenta',
    description: 'Temperatura superficiale marina di Tirreno e Ionio, eccezionalmente calda dopo i mesi estivi.',
    mediterraneanImpact: 'Enorme serbatoio di vapore acqueo e calore latente disponibile (CAPE elevato). All\'ingresso delle perturbazioni atlantiche guidate dal getto di El Niño, i contrasti termici generano temporali marittimi violenti e linee temporalesche (squall-line).',
    casoleImpact: 'Forte potenziale di rovesci ad alta intensità oraria (rain rate > 40 mm/h) qualora si attivino correnti marittime umide da Sud-Ovest o da Sud-Est.',
    lastUpdated: 'Settembre 2026'
  },
  {
    id: 'MJO',
    name: 'MJO (Madden-Julian Oscillation)',
    fullName: 'Oscillazione di Madden-Julian Tropicale',
    currentValue: 'Fase 5',
    unit: 'Continente Marittimo',
    phase: 'Fase 5 (Ampiezza moderata)',
    phaseType: 'neutral',
    trend: 'in salita verso Fase 6',
    description: 'Onda convettiva tropicale planetaria che modula la propagazione dei treni d\'onda di Rossby verso l\'emisfero nord.',
    mediterraneanImpact: 'La fase 5/6 in inizio autunno sostiene temporanei promontori anticiclonici sul Mediterraneo centrale con richiami caldi nordafricani.',
    casoleImpact: 'Ottima stabilità pomeridiana, cielo sereno e giornate tipiche dell\'"Ottobrata calabrese".',
    lastUpdated: 'Settembre 2026'
  },
  {
    id: 'QBO',
    name: 'QBO (Quasi-Biennial Oscillation)',
    fullName: 'Oscillazione Quasi-Biennale (30-50 hPa)',
    currentValue: -14.2,
    unit: 'm/s (Venti Orientali)',
    phase: 'Fase QBO- (Orientale / Easterly)',
    phaseType: 'cold',
    trend: 'stazionario',
    description: 'Direzione dei venti stratosferici equatoriali che inverte senso ogni 28-29 mesi circa.',
    mediterraneanImpact: 'La combinazione di QBO- (orientale) con El Niño forte amplifica l\'attività delle onde planetarie 1 e 2 verso la stratosfera polare, aumentando la probabilità di un Sudden Stratospheric Warming (SSW) tardivo in inverno.',
    casoleImpact: 'Possibile instabilità dinamica nel cuore dell\'inverno con temporanee ma violente oscillazioni tra fasi miti atlantiche e brevi colate artiche.',
    lastUpdated: 'Settembre 2026'
  }
];

export const MONTHLY_TELECONNECTION_OUTLOOKS: MonthlyTeleconnectionOutlook[] = [
  {
    monthKey: '2026-09',
    monthName: 'Settembre 2026',
    season: 'Autunno',
    expectedTempAnomaly: +1.3,
    expectedPrecipAnomaly: +5,
    dominantPattern: 'El Niño Forte + Calore Tirrenico: Richiami Caldi da SW e Temporali Termoconvettivi',
    confidenceLevel: 'Medio-Alta',
    scenarioProbabilities: {
      aboveNormal: 70,
      nearNormal: 20,
      belowNormal: 10
    },
    keyDrivers: ['El Niño Forte (Niño 3.4: +1.9°C)', 'SST Tirreno e Ionio caldissimo (+1.6°C)', 'Getto subtropicale basso'],
    synopticAnalysis: 'Settembre è dominato dall\'assetto di El Niño forte: masse d\'aria calda nordafricana alimentano valori termici costantemente sopra la media climatica, con massime oltre 27-28°C nella Presila. L\'energia termica marina superficiale (SST oltre 26°C) fornisce combustibile latente a improvvise linee temporalesche marittime e pomeridiane sulla dorsale silana.',
    localImpactPresila: 'A Casole Bruzio (671m): serate miti con minime notturne sui 14-17°C e pomeriggi caldi. Rovesci convettivi pomeridiani a ridosso delle alture silane.',
    snowLevelExpected: 'Assente (zero termico oltre 3900m)'
  },
  {
    monthKey: '2026-10',
    monthName: 'Ottobre 2026',
    season: 'Autunno',
    expectedTempAnomaly: +1.4,
    expectedPrecipAnomaly: +30,
    dominantPattern: 'Ciclogenesi Tirreniche da Jet Stream basso & Frequenti Sciroccate Calde',
    confidenceLevel: 'Media',
    scenarioProbabilities: {
      aboveNormal: 65,
      nearNormal: 25,
      belowNormal: 10
    },
    keyDrivers: ['El Niño Forte consolidato', 'Jet Stream subtropicale ondulato', 'SST Tirreno molto caldo (+1.5°C)'],
    synopticAnalysis: 'In ottobre il getto subtropicale indotto da El Niño forte scava profonde depressioni tra le Baleari e il Tirreno. Questo meccanismo genera violente avvezioni caldo-umide sciroccali e libecciate cariche di pioggia contro i rilievi calabresi occidentali, mantenendo le temperature nettamente sopra la media stagionale.',
    localImpactPresila: 'Piogge abbondanti per stau orografico della Presila (120-170 mm stimati a Casole Bruzio), clima insolitamente mite con minime notturne oltre 12-14°C e massime gradevoli sui 20-23°C.',
    snowLevelExpected: 'Assente o relegata alle vette silane oltre 2000m'
  },
  {
    monthKey: '2026-11',
    monthName: 'Novembre 2026',
    season: 'Autunno',
    expectedTempAnomaly: +1.1,
    expectedPrecipAnomaly: +35,
    dominantPattern: 'Flussi Umidi da W/SW indotti da El Niño con Stau Presilano Persistente',
    confidenceLevel: 'Media',
    scenarioProbabilities: {
      aboveNormal: 55,
      nearNormal: 30,
      belowNormal: 15
    },
    keyDrivers: ['El Niño Forte attivo', 'Getto subtropicale spinto a sud', 'Frequente richiamo sciroccale'],
    synopticAnalysis: 'Novembre conferma la tipica impronta di El Niño forte: piogge autunnali sopra la media da sbarramento orografico tirrenico e presilano. L\'aria mite oceanica e subtropicale limita l\'arrivo di precoci irruzioni fredde continentali, mantenendo lo zero termico alto.',
    localImpactPresila: 'Mese molto piovoso a Casole (>160 mm), clima umido ma senza gelate precoci. Giornate nebbiose con nubi basse appoggiate ai versanti presilani.',
    snowLevelExpected: 'Quota neve elevata (oltre 1650-1850m in Sila su Botte Donato e Curcio)'
  },
  {
    monthKey: '2026-12',
    monthName: 'Dicembre 2026',
    season: 'Inverno',
    expectedTempAnomaly: +0.8,
    expectedPrecipAnomaly: +15,
    dominantPattern: 'Dinamismo Atlantico Umido e Mite con Scarse Irruzioni Siberiane',
    confidenceLevel: 'Bassa (Tendenza Climatica)',
    scenarioProbabilities: {
      aboveNormal: 50,
      nearNormal: 35,
      belowNormal: 15
    },
    keyDrivers: ['Assetto El Niño Forte', 'Scarsa tendenza al blocco scandinavo freddo', 'Dominanza venti occidentali'],
    synopticAnalysis: 'Dicembre mostra una decisa prevalenza di correnti miti oceaniche e mediterranee rispetto a colate siberiane. Il Vortice Polare subisce ondulazioni ma il freddo intenso rimane perlopiù deviato sull\'Europa orientale, con il Sud Italia protetto da un regime prevalentemente mite e piovoso.',
    localImpactPresila: 'Temperature superiori alla norma (+0.8°C), piogge frequenti e nevicate che interesseranno la Sila solo oltre i 1400-1600m durante le fasi post-frontali.',
    snowLevelExpected: 'Oltre 1400-1600m in Sila, scarse probabilità a quote collinari'
  },
  {
    monthKey: '2027-01_02',
    monthName: 'Inverno 2027 (Gennaio - Febbraio)',
    season: 'Inverno',
    expectedTempAnomaly: +0.4,
    expectedPrecipAnomaly: +20,
    dominantPattern: 'Forte Instabilità Mediterranea con Possibile SSW Tardivo (El Niño + QBO-)',
    confidenceLevel: 'Bassa (Tendenza Climatica)',
    scenarioProbabilities: {
      aboveNormal: 45,
      nearNormal: 35,
      belowNormal: 20
    },
    keyDrivers: ['El Niño Forte (riscaldamento troposferico)', 'QBO- favorevole a rottura del Vortice Polare tardivo', 'Intense perturbazioni atlantiche'],
    synopticAnalysis: 'La combinazione tra El Niño forte e fase QBO negativa crea le condizioni statistiche per un forte disturbo stratosferico (Sudden Stratospheric Warming) nella seconda parte dell\'inverno. Se l\'evento si realizzasse tra fine gennaio e febbraio, potrebbe innescare una fase di gelo improvviso, preceduta tuttavia da un inizio d\'inverno spiccatamente mite e bagnato.',
    localImpactPresila: 'Inverno termicamente dinamico: prevalenza di perturbazioni sciroccali e libecciate miti, con possibile sblocco di un evento freddo e nevoso tardivo su Casole (671m) in caso di split polare.',
    snowLevelExpected: 'Mediamente over 1300-1500m, con potenziale calo a 600m in caso di split polare'
  }
];

export interface ScenarioSimulationResult {
  patternTitle: string;
  temperatureTendency: string;
  precipitationTendency: string;
  snowChancesSila: string;
  prevailingWinds: string;
  calabriaRisk: string;
  casoleSummary: string;
}

export function simulateTeleconnectionScenario(
  enso: 'EL_NINO' | 'NEUTRAL' | 'LA_NINA',
  ao: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE',
  nao: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE'
): ScenarioSimulationResult {
  // Logic matrix for Mediterranean teleconnection impacts
  if (enso === 'EL_NINO' && ao === 'NEGATIVE') {
    return {
      patternTitle: 'El Niño Forte + AO Negativa: Tempeste Tirreniche e Scirocco Caldo',
      temperatureTendency: 'Sopramedia marcato (+1.5°C / +2.5°C), clima umido subtropicale',
      precipitationTendency: 'Molto abbondante (+40% / +70%), accumuli orografici eccezionali',
      snowChancesSila: 'Quota neve molto alta (neve solo >1650-1850m, piogge battenti a quote collinari)',
      prevailingWinds: 'Libeccio e Scirocco burrascosi con raffiche forti',
      calabriaRisk: 'Elevato rischio dissesti idrogeologici per piogge prolungate e piene torrentizie.',
      casoleSummary: 'Forte sbarramento orografico a Casole Bruzio con nubifragi, cieli chiusi, assenza di freddo e abbondante apporto idrico.'
    };
  }

  if (enso === 'EL_NINO') {
    return {
      patternTitle: 'Assetto El Niño Forte: Flusso Umido Subtropicale & Clima Mite',
      temperatureTendency: 'Sopramedia (+1.0°C / +1.8°C rispetto alla norma climatica)',
      precipitationTendency: 'Sopramedia da stau (+25% / +45%) sui versanti occidentali',
      snowChancesSila: 'Limitata alle alte vette silane (>1600m), pioggia prevalente a quote medie',
      prevailingWinds: 'Venti occidentali e meridionali miti (Ponente, Libeccio, Scirocco)',
      calabriaRisk: 'Rischio frane e allagamenti localizzati per piogge persistenti a carattere caldo.',
      casoleSummary: 'Clima caldo e umido a Casole Bruzio con frequenti perturbazioni cariche di pioggia ma minime notturne insolitamente elevate.'
    };
  }

  if (ao === 'NEGATIVE' && nao === 'NEGATIVE') {
    return {
      patternTitle: 'Saccatura Atlantica Profonda & Blocco Artico (Grande Freddo / Maltempo)',
      temperatureTendency: 'Marcatamente sottomedia (-1.5°C / -3.0°C)',
      precipitationTendency: 'Fortemente sopramedia (+30% / +60%)',
      snowChancesSila: 'Molto Elevata (neve copiosa fino a 900-1100m, possibili episodi a 600m)',
      prevailingWinds: 'Libeccio burrascoso ruotante a Tramontana/Grecale',
      calabriaRisk: 'Elevato rischio dissesti idrogeologici per piogge prolungate e forti mareggiate tirreniche.',
      casoleSummary: 'Periodo rigido e piovoso a Casole Bruzio con frequenti rovesci, nebbie fitte e sensazione di freddo accentuata dal vento forte.'
    };
  }

  if (ao === 'POSITIVE' && nao === 'POSITIVE') {
    return {
      patternTitle: 'Vortice Polare Chiuso & Anticiclone Subtropicale Persistente',
      temperatureTendency: 'Sopramedia marcato (+1.5°C / +2.5°C)',
      precipitationTendency: 'Sottomedia severo (-40% / -70%)',
      snowChancesSila: 'Molto Bassa (inversione termica, neve confinata solo ad alta quota artificiale)',
      prevailingWinds: 'Brezze deboli, calma di vento con nebbie notturne nel Crati',
      calabriaRisk: 'Siccità invernale o autunnale, incremento dello stress idrico nei bacini silani.',
      casoleSummary: 'Tempo costantemente soleggiato e mite a Casole (oltre 18-20°C in autunno), notti fresche con marcata escursione termica.'
    };
  }

  if (enso === 'LA_NINA' && ao === 'NEGATIVE') {
    return {
      patternTitle: 'Pattern da La Niña con Scambi Meridiani & Burian Balcanico',
      temperatureTendency: 'Sottomedia (-1.0°C / -2.0°C)',
      precipitationTendency: 'In media sul versante tirrenico, sopramedia sul versante ionico',
      snowChancesSila: 'Elevata con freddo secco e nevicate da stau sul versante est della Sila',
      prevailingWinds: 'Grecale e Tramontana freddi e rafficosi',
      calabriaRisk: 'Gelate estese nei fondovalle e nelle colture della Presila.',
      casoleSummary: 'Cielo terso ma aria molto pungente a 671m con raffiche da NE e temperature minime attorno o sotto zero.'
    };
  }

  if (nao === 'NEGATIVE' && ao !== 'NEGATIVE') {
    return {
      patternTitle: 'Porta Atlantica Aperta con Ciclogenesi Tirreniche',
      temperatureTendency: 'In media o debolmente sopra media (+0.5°C)',
      precipitationTendency: 'Sopramedia rilevante (+20% / +45%)',
      snowChancesSila: 'Media, limitata alle alte quote (>1400-1600m)',
      prevailingWinds: 'Libeccio e Ponente umidi',
      calabriaRisk: 'Allagamenti locali e nubifragi sul Tirreno Cosentino in risalita verso Casole.',
      casoleSummary: 'Piogge continue di sbarramento orografico a Casole Bruzio con cieli coperti e clima umido.'
    };
  }

  // Default / Neutral mixed pattern
  return {
    patternTitle: 'Circolazione Zonale Tipica con Variabilità Mediterranea',
    temperatureTendency: 'Attorno alla media climatica 1991-2020 (±0.4°C)',
    precipitationTendency: 'Precipitazioni nella norma stagionale (±10%)',
    snowChancesSila: 'Normale stagionale (prime nevi a novembre/dicembre oltre 1400m)',
    prevailingWinds: 'Alternanza regolare tra venti di Ponente e Scirocco',
    calabriaRisk: 'Ordinaria criticità durante i normali passaggi frontali.',
    casoleSummary: 'Clima tipico presilano con alternanza equilibrata tra sole, piogge stagionali e frescura collinare.'
  };
}
