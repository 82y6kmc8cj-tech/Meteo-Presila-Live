// Registry and metadata for Tables 01 to 21
import { DataProvenanceTier } from '../../types';

export interface DatabaseTableDefinition {
  id: string;
  tableCode: string;
  tableName: string;
  tier: DataProvenanceTier;
  tierLabel: string;
  tierColor: string;
  recordCount: number;
  period: string;
  description: string;
  keyFields: string[];
}

export const DATABASE_TABLES_REGISTRY: DatabaseTableDefinition[] = [
  {
    id: '01_STAZIONI',
    tableCode: '01_STAZIONI',
    tableName: 'Anagrafica Stazioni & Punti Griglia ERA5',
    tier: 'TIER_A_LOCAL_OBSERVATION',
    tierLabel: 'Livello A - Osservazione Locale',
    tierColor: 'emerald',
    recordCount: 4,
    period: '2021 - Oggi',
    description: 'Coordinate GPS, altimetria reale, quota modello ERA5, sensori e schermature per Celico e Casole Bruzio.',
    keyFields: ['station_id', 'latitude', 'longitude', 'elevation_real', 'elevation_era5', 'sensor_model']
  },
  {
    id: '02_CELICO_RAW',
    tableCode: '02_CELICO_RAW',
    tableName: 'Celico Stazione #2610 - Dati Grezzi (RAW)',
    tier: 'TIER_A_LOCAL_OBSERVATION',
    tierLabel: 'Livello A - Osservazione Locale',
    tierColor: 'emerald',
    recordCount: 4200,
    period: '2014 - Oggi',
    description: 'Archivio grezzo non manipolato di Rete Linea Meteo #2610 e Weather Underground ICELIC2.',
    keyFields: ['timestamp_utc', 'temp_c', 'temp_min', 'temp_max', 'rain_rate', 'wind_speed', 'raw_flags']
  },
  {
    id: '03_CASOLE_RAW',
    tableCode: '03_CASOLE_RAW',
    tableName: 'Casole Bruzio - Dati Grezzi (RAW)',
    tier: 'TIER_A_LOCAL_OBSERVATION',
    tierLabel: 'Livello A - Osservazione Locale',
    tierColor: 'emerald',
    recordCount: 2045,
    period: '2021 - 2026',
    description: 'Archivio storico giornaliero originale della stazione di Casole Bruzio con registro correzioni tracciate.',
    keyFields: ['date', 'tmedia_raw', 'tmin_raw', 'tmax_raw', 'rain_raw', 'pressure_raw', 'qc_status']
  },
  {
    id: '04_ERA5_CELICO_GIORNALIERO',
    tableCode: '04_ERA5_CELICO_GIORNALIERO',
    tableName: 'ERA5 Reanalysis Superficie - Punto Celico (39.25°N, 16.25°E)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940-01-01 - 2026-08-31',
    description: 'Serie storica 86 anni a risoluzione 0.25°: T2m, Tmin, Tmax, DewPoint, SLP, Vento 10m, Pioggia, Neve, Radiazione.',
    keyFields: ['date', 't2m_mean', 't2m_min', 't2m_max', 'slp_hpa', 'precip_mm', 'wind_ms', 'soil_temp']
  },
  {
    id: '05_ERA5_CASOLE_GIORNALIERO',
    tableCode: '05_ERA5_CASOLE_GIORNALIERO',
    tableName: 'ERA5 Reanalysis Superficie - Punto Casole Bruzio (39.25°N, 16.25°E)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940-01-01 - 2026-08-31',
    description: 'Serie orizzontale coerente con correzione barica e gradiente orografico per la quota di Casole (~650m).',
    keyFields: ['date', 't2m_mean', 't2m_min', 't2m_max', 'slp_hpa', 'precip_mm', 'u10', 'v10']
  },
  {
    id: '06_ERA5_850',
    tableCode: '06_ERA5_850',
    tableName: 'ERA5 Livello 850 hPa (~1500 gpm) - Masse d\'Aria & Termodinamica',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Temperatura e geopotenziale a 850 hPa: tracciamento avvezioni calde nord-africane, irruzioni polari e artiche.',
    keyFields: ['date', 'time_utc', 't850_c', 'z850_gpm', 'wind_u', 'wind_v', 'air_mass_cluster', 'thermal_adv']
  },
  {
    id: '07_ERA5_700',
    tableCode: '07_ERA5_700',
    tableName: 'ERA5 Livello 700 hPa (~3000 gpm) - Umidità Media & Orografia',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Umidità della colonna atmosferica, forzanti orografiche di sollevamento (Stau Presila) e moti verticali Omega.',
    keyFields: ['date', 'time_utc', 't700_c', 'z700_gpm', 'rh700_pct', 'omega_pas', 'moisture_flux']
  },
  {
    id: '08_ERA5_500',
    tableCode: '08_ERA5_500',
    tableName: 'ERA5 Livello 500 hPa (~5500 gpm) - Onde di Rossby & Saccature',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Livello guida per saccature atlantiche, promontori di blocco sub-tropicali, cut-off mediterranei e gocce fredde.',
    keyFields: ['date', 'time_utc', 'z500_gpm', 't500_c', 'vorticity', 'z500_anomaly', 'synoptic_regime']
  },
  {
    id: '09_ERA5_300',
    tableCode: '09_ERA5_300',
    tableName: 'ERA5 Livello 300 hPa (~9000 gpm) - Corrente a Getto (Jet Stream)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Velocità e direzione del vento nella tropopausa: Polar Jet, Subtropical Jet, divergenza in quota e ciclogenesi.',
    keyFields: ['date', 'time_utc', 'wind300_speed_kmh', 'wind300_dir', 'jet_core_proximity', 'divergence']
  },
  {
    id: '10_ERA5_CLIMATOLOGIA',
    tableCode: '10_ERA5_CLIMATOLOGIA',
    tableName: 'Climatologie Standard WMO (1991-2020, 1961-1990, 1981-2010)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 48,
    period: '1961 - 2020',
    description: 'Medie mensili, stagionali ed estreme di riferimento per i 4 trentenni standard dell\'Organizzazione Meteorologica Mondiale.',
    keyFields: ['period_wmo', 'month', 'mean_temp', 'mean_min', 'mean_max', 'mean_precip', 'frost_days', 'std_dev']
  },
  {
    id: '11_ERA5_ANOMALIE',
    tableCode: '11_ERA5_ANOMALIE',
    tableName: 'Anomalie Termo-Pluviometriche & Z-Scores Giornalieri',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi ERA5 0.25°',
    tierColor: 'blue',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Deviazioni giornaliere rispetto alla norma climatica 1991-2020 calcolate con z-score: z = (valore - media) / sigma.',
    keyFields: ['date', 'location', 'temp_anomaly_c', 'temp_zscore', 'rain_anomaly_mm', 'rain_pct_norm']
  },
  {
    id: '12_CONFRONTO_CELICO_ERA5',
    tableCode: '12_CONFRONTO_CELICO_ERA5',
    tableName: 'Validazione: Stazione Celico #2610 vs ERA5 (2021-2026)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B / Confronto Validazione',
    tierColor: 'indigo',
    recordCount: 2045,
    period: '2021 - 2026',
    description: 'Metriche statistiche di performance: Mean Bias, MAE, RMSE, Pearson r, scarti orografici e stagionali.',
    keyFields: ['metric_category', 'variable', 'bias', 'mae', 'rmse', 'pearson_r', 'confidence_interval']
  },
  {
    id: '13_CONFRONTO_CASOLE_ERA5',
    tableCode: '13_CONFRONTO_CASOLE_ERA5',
    tableName: 'Validazione: Stazione Casole Bruzio vs ERA5 (2021-2026)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B / Confronto Validazione',
    tierColor: 'indigo',
    recordCount: 2045,
    period: '2021 - 2026',
    description: 'Analisi dell\'errore sistematico del modello grigliato rispetto al microclima di fondovalle/colle di Casole.',
    keyFields: ['metric_category', 'variable', 'bias', 'mae', 'rmse', 'pearson_r', 'inversion_error']
  },
  {
    id: '14_CELICO_VS_CASOLE',
    tableCode: '14_CELICO_VS_CASOLE',
    tableName: 'Coppia Microclimatica Presila (Celico 820m - Casole 650m)',
    tier: 'TIER_A_LOCAL_OBSERVATION',
    tierLabel: 'Livello A - Diagnostica Microclimatica',
    tierColor: 'emerald',
    recordCount: 2045,
    period: '2021 - 2026',
    description: 'Differenziali giornalieri d\'altitudine: Delta T, Delta P, Delta Pioggia in correlazione ai settori di vento e inversione.',
    keyFields: ['date', 'delta_t_mean', 'delta_t_min', 'delta_t_max', 'delta_rain', 'wind_sector', 'inversion_flag']
  },
  {
    id: '15_EVENTI_METEO',
    tableCode: '15_EVENTI_METEO',
    tableName: 'Catalogo Eventi Storici Estremi Presila (1940-2026)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Reanalisi & Climatologia',
    tierColor: 'rose',
    recordCount: 165,
    period: '1940 - 2026',
    description: 'Archivio analitico di ondate di calore, gelate storiche, nevicate record, alluvioni e ciclogenesi esplosive ioniche.',
    keyFields: ['event_id', 'event_name', 'category', 'start_date', 'end_date', 'zscore', 't850_peak', 'slp_min']
  },
  {
    id: '16_ANALOGHI_STORICI',
    tableCode: '16_ANALOGHI_STORICI',
    tableName: 'Motore di Ricerca Analoghi Sinottici Storici (1940-2026)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Diagnostica Statistica',
    tierColor: 'indigo',
    recordCount: 500,
    period: '1940 - 2026',
    description: 'Algoritmo k-Nearest Neighbors sinottico per individuare configurazioni Z500/T850/SLP simili e la loro evoluzione.',
    keyFields: ['reference_event', 'analogue_date', 'similarity_score', 'z500_rmse', 'outcome_celico', 'outcome_casole']
  },
  {
    id: '17_CONFIGURAZIONI_ATMOSFERICHE',
    tableCode: '17_CONFIGURAZIONI_ATMOSFERICHE',
    tableName: 'Cluster Statistici delle Masse d\'Aria & Regimi Sinottici',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Analisi Circolazione',
    tierColor: 'purple',
    recordCount: 8,
    period: '1940 - 2026',
    description: 'Classificazione oggettiva delle 8 masse d\'aria dominanti in Calabria con frequenza percentuale e firma locale.',
    keyFields: ['cluster_id', 'cluster_name', 'annual_frequency_pct', 'typical_t850', 'typical_wind', 'presila_effect']
  },
  {
    id: '18_INDICI_CLIMATICI',
    tableCode: '18_INDICI_CLIMATICI',
    tableName: 'Teleconnessioni & Indici Climatici (NAO, AO, WeMOI, ENSO, EA)',
    tier: 'TIER_C_REMOTE_SENSING',
    tierLabel: 'Livello C - Teleconnessioni Esterne',
    tierColor: 'amber',
    recordCount: 31650,
    period: '1950 - 2026',
    description: 'Serie storiche esterne separate da ERA5: correlazione con temperature e precipitazioni di Celico e Casole.',
    keyFields: ['date', 'nao_index', 'ao_index', 'wemoi_index', 'oni_enso', 'ea_index', 'calabria_rain_corr']
  },
  {
    id: '19_SST',
    tableCode: '19_SST',
    tableName: 'Temperatura Superficiale Marina (SST) Tirreno & Ionio',
    tier: 'TIER_C_REMOTE_SENSING',
    tierLabel: 'Livello C - Reanalisi & Satellite Marino',
    tierColor: 'cyan',
    recordCount: 31650,
    period: '1940 - 2026',
    description: 'Andamento termico superficiale dei mari adiacenti la Calabria, anomalie calde marine (MHW) e forzante convettiva.',
    keyFields: ['date', 'sst_tyrrhenian_c', 'sst_ionian_c', 'sst_anomaly', 'marine_heatwave_flag', 'rain_potential']
  },
  {
    id: '20_TREND',
    tableCode: '20_TREND',
    tableName: 'Trend Climatici Decennali & Test di Significatività (1940-2026)',
    tier: 'TIER_B_ERA5_REANALYSIS',
    tierLabel: 'Livello B - Trend Analitici',
    tierColor: 'rose',
    recordCount: 24,
    period: '1940 - 2026',
    description: 'Pendenze lineari Theil-Sen e Mann-Kendall per Tmedia, Tmin, Tmax, notti tropicali, gelo e piogge estreme.',
    keyFields: ['metric_name', 'trend_per_decade', 'p_value', 'r_squared', 'is_significant', 'ci_lower', 'ci_upper']
  },
  {
    id: '21_CONTROLLO_QUALITA',
    tableCode: '21_CONTROLLO_QUALITA',
    tableName: 'Registro Controllo Qualità (QA/QC) & Audit Trasparenza',
    tier: 'TIER_A_LOCAL_OBSERVATION',
    tierLabel: 'Livello A - Integrità e Metrologia',
    tierColor: 'emerald',
    recordCount: 15,
    period: '2021 - 2026',
    description: 'Verifica sistematica: rimozione duplicati, gestione gap, conformità unità di misura (K -> °C, Pa -> hPa) e conservazione copie RAW.',
    keyFields: ['audit_target', 'total_records', 'purged_duplicates', 'interpolated_gaps', 'unit_checks', 'audit_date']
  }
];
