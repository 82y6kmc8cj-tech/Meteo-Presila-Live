export type FeedClassification = 
  | 'NEWS' 
  | 'OSSERVAZIONE' 
  | 'PREVISIONE' 
  | 'SEGNALE' 
  | 'INTERPRETAZIONE' 
  | 'IPOTESI';

export type SignalStatus = 
  | 'nuovo'
  | 'conferma'
  | 'invariato'
  | 'cambiamento';

export type TimeHorizon = 
  | '0-3gg'
  | '4-10gg'
  | '11-15gg'
  | '16-46gg'
  | '1-3mesi'
  | 'autunno_inverno_cli';

export type FeedTheme =
  | 'calabria'
  | 'atlantico'
  | 'mediterraneo'
  | 'autunno2026'
  | 'inverno2026_27'
  | 'indici'
  | 'oceani'
  | 'sinottica';

export type FeedStreamCategory = 'INSIGHT_PRESILA' | 'CLIMA_NEWS';

export interface SourceMetadata {
  name: string;
  priorityRank: number;
  category: 
    | 'ECMWF'
    | 'Copernicus_C3S'
    | 'NOAA'
    | 'WMO'
    | 'Met_Office'
    | 'DWD'
    | 'MeteoFrance'
    | 'CMCC'
    | 'MeteoAM_ARPACAL'
    | 'Universita_Enti'
    | 'Siti_Specializzati'
    | 'Stampa_Generalista';
  url?: string;
  isOriginalScientificSource: boolean;
}

export interface IntelligenceItem {
  id: string;
  title: string;
  theme: FeedTheme;
  themeLabel: string;
  feedCategory?: FeedStreamCategory;
  classification: FeedClassification;
  signalStatus: SignalStatus;
  timeHorizon: TimeHorizon;
  timeHorizonLabel: string;
  source: SourceMetadata;
  publishedDate: string;
  publishedAtTime: string;
  lastUpdatedAt: string;
  isHighlightToday: boolean;
  whatHappened: string;
  whatChangedVsYesterday: string;
  whyMattersForCalabriaAndPresila: string;
  microclimaticImpactCelico: string;
  confidenceLevel: 'Alta' | 'Media' | 'Bassa' | 'Sperimentale';
  summary: string;
  content: string;
  tags: string[];
  keyDataMetrics?: {
    observedParam?: string;
    anomalyDelta?: string;
    modelConsensus?: string;
    warningNote?: string;
  };
}

export interface AtmosphericIndexItem {
  id: string;
  code: string;
  name: string;
  currentValue: string;
  unit?: string;
  trend: 'In ascesa' | 'In discesa' | 'Stabile' | 'Neutro' | 'Nessun nuovo dato';
  forecastTrend: string;
  potentialMeaning: string;
  confidence: 'Alta' | 'Media' | 'Bassa';
  weightPriority: 'Primario' | 'Secondario' | 'Sperimentale';
  isUpdatedToday: boolean;
  status: SignalStatus;
  lastUpdatedDate: string;
  source: string;
}

export interface OceanSstItem {
  id: string;
  basin: string;
  nature: 'OSSERVAZIONE' | 'PREVISIONE';
  currentTempC: number;
  anomalyC: number;
  anomalyTrend: string;
  marineHeatwaveRisk: 'Assente' | 'Moderata' | 'Marcata' | 'Severa';
  source: string;
  status: SignalStatus;
  whyMattersForCalabria: string;
  lastUpdated: string;
}

export interface PresilaDedicatedSynthesis {
  title: string;
  date: string;
  cascade: {
    globalPattern: string;
    europeanPattern: string;
    mediterraneanBasin: string;
    calabriaRegional: string;
    presilaAndCelico: string;
  };
  windAndOrographyNote: string;
  cautionsAndLimits: string;
  fourQuestions?: {
    last24Hours: string;
    whatChangedVsYesterday: string;
    atmosphereCalabriaPresila: string;
    seasonalSignals: string;
  };
}

export interface HistoricalArchiveEntry {
  id: string;
  date: string;
  theme: string;
  signal: string;
  status: SignalStatus;
  source: string;
  noveltyNote: string;
  category: FeedTheme;
  classification: FeedClassification;
  timeHorizon: TimeHorizon;
}

export interface DailyScanMetadata {
  scanId: string;
  lastScanTimestamp: string;
  formattedLastScan: string;
  hoursSinceLastScan: number;
  isStale: boolean;
  sourcesAnalyzedCount: number;
  articlesFoundCount: number;
  newSignalsCount: number;
  confirmedSignalsCount: number;
  unchangedSignalsCount: number;
  changedSignalsCount: number;
  updatedTopics: string[];
}

export interface TimelineMilestone {
  id: string;
  dateLabel: string;
  timeframe: string;
  title: string;
  synopticSituation: string;
  presilaImpact: string;
  status: SignalStatus;
  confidence: 'Alta' | 'Media' | 'Bassa';
  classification: FeedClassification;
}

export interface SeasonalSignalAnalysis {
  signalName: string;
  currentObservation: string;
  potentialMeaning: string;
  confidenceLevel: 'Alta' | 'Media' | 'Bassa';
  sources: string[];
  status: SignalStatus;
}

export interface IntelligenceFeedPayload {
  scanMetadata: DailyScanMetadata;
  highlightsToday: IntelligenceItem[];
  items: IntelligenceItem[];
  presilaSynthesis: PresilaDedicatedSynthesis;
  atmosphericIndices: AtmosphericIndexItem[];
  oceanSstMetrics: OceanSstItem[];
  historicalArchive: HistoricalArchiveEntry[];
  dailyTimeline: TimelineMilestone[];
  seasonalTimeline: TimelineMilestone[];
  autumnSignals: SeasonalSignalAnalysis[];
  winterSignals: SeasonalSignalAnalysis[];
}
