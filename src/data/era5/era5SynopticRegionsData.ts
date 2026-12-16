export interface SynopticMacroArea {
  id: string;
  name: string;
  latRange: string;
  lonRange: string;
  z500Gpm: number;
  z500AnomalyGpm: number;
  slpHpa: number;
  slpAnomalyHpa: number;
  t850C: number;
  t850AnomalyC: number;
  wind850Kmh: number;
  wind850Dir: string;
  wind300Kmh: number;
  sstC?: number;
  sstAnomalyC?: number;
  climatologicalSignificance: string;
}

export const SYNOPTIC_12_MACRO_AREAS: SynopticMacroArea[] = [
  {
    id: 'north_atlantic',
    name: 'Atlantico Settentrionale',
    latRange: '50°N - 70°N',
    lonRange: '40°W - 10°W',
    z500Gpm: 5320,
    z500AnomalyGpm: -80,
    slpHpa: 1004.2,
    slpAnomalyHpa: -6.5,
    t850C: -4.5,
    t850AnomalyC: -1.2,
    wind850Kmh: 68,
    wind850Dir: 'WSW',
    wind300Kmh: 175,
    climatologicalSignificance: 'Sede della Depressione d\'Islanda e genesi delle tempeste atlantiche zonali.'
  },
  {
    id: 'central_atlantic',
    name: 'Atlantico Centrale',
    latRange: '35°N - 50°N',
    lonRange: '40°W - 10°W',
    z500Gpm: 5680,
    z500AnomalyGpm: +40,
    slpHpa: 1018.6,
    slpAnomalyHpa: +2.1,
    t850C: 11.2,
    t850AnomalyC: +0.6,
    wind850Kmh: 42,
    wind850Dir: 'W',
    wind300Kmh: 130,
    climatologicalSignificance: 'Regione di transizione baroclina tra flusso polare e ramo azzorriano.'
  },
  {
    id: 'subtropical_atlantic',
    name: 'Atlantico Subtropicale',
    latRange: '20°N - 35°N',
    lonRange: '40°W - 15°W',
    z500Gpm: 5880,
    z500AnomalyGpm: +75,
    slpHpa: 1024.5,
    slpAnomalyHpa: +3.8,
    t850C: 18.4,
    t850AnomalyC: +1.4,
    wind850Kmh: 26,
    wind850Dir: 'ENE',
    wind300Kmh: 85,
    sstC: 25.4,
    sstAnomalyC: +1.1,
    climatologicalSignificance: 'Cella di Hadley discendente, anticiclone delle Azzorre e trasporto d\'aria calda tropicale.'
  },
  {
    id: 'west_europe',
    name: 'Europa Occidentale',
    latRange: '40°N - 60°N',
    lonRange: '10°W - 10°E',
    z500Gpm: 5580,
    z500AnomalyGpm: +15,
    slpHpa: 1015.4,
    slpAnomalyHpa: +0.4,
    t850C: 10.8,
    t850AnomalyC: +0.9,
    wind850Kmh: 35,
    wind850Dir: 'WNW',
    wind300Kmh: 120,
    climatologicalSignificance: 'Corridoio di ingresso dei fronti oceanici perturbati verso il golfo di Genova.'
  },
  {
    id: 'central_europe',
    name: 'Europa Centrale',
    latRange: '45°N - 60°N',
    lonRange: '10°E - 25°E',
    z500Gpm: 5520,
    z500AnomalyGpm: -30,
    slpHpa: 1013.2,
    slpAnomalyHpa: -1.2,
    t850C: 8.2,
    t850AnomalyC: -0.4,
    wind850Kmh: 38,
    wind850Dir: 'NW',
    wind300Kmh: 145,
    climatologicalSignificance: 'Serbatoio d\'aria fresca/fredda continentale con influenza sulle correnti di Grecale in Calabria.'
  },
  {
    id: 'west_med',
    name: 'Mediterraneo Occidentale',
    latRange: '35°N - 44°N',
    lonRange: '5°W - 10°E',
    z500Gpm: 5740,
    z500AnomalyGpm: +50,
    slpHpa: 1017.0,
    slpAnomalyHpa: +1.5,
    t850C: 16.5,
    t850AnomalyC: +1.2,
    wind850Kmh: 28,
    wind850Dir: 'SW',
    wind300Kmh: 95,
    sstC: 24.8,
    sstAnomalyC: +1.5,
    climatologicalSignificance: 'Bacino delle ciclogenesi iberiche e baleariche che pilotano correnti umide da SW su Cosenza.'
  },
  {
    id: 'central_med',
    name: 'Mediterraneo Centrale',
    latRange: '30°N - 42°N',
    lonRange: '10°E - 20°E',
    z500Gpm: 5790,
    z500AnomalyGpm: +65,
    slpHpa: 1016.8,
    slpAnomalyHpa: +1.2,
    t850C: 17.8,
    t850AnomalyC: +1.6,
    wind850Kmh: 30,
    wind850Dir: 'WSW',
    wind300Kmh: 110,
    sstC: 25.6,
    sstAnomalyC: +1.8,
    climatologicalSignificance: 'Sede diretta della Calabria: crocevia tra afflussi atlantici, scirocco sahariano e grecale balcanico.'
  },
  {
    id: 'east_med',
    name: 'Mediterraneo Orientale',
    latRange: '30°N - 40°N',
    lonRange: '20°E - 35°E',
    z500Gpm: 5820,
    z500AnomalyGpm: +45,
    slpHpa: 1015.0,
    slpAnomalyHpa: -0.5,
    t850C: 20.2,
    t850AnomalyC: +1.3,
    wind850Kmh: 32,
    wind850Dir: 'NNW',
    wind300Kmh: 80,
    sstC: 26.8,
    sstAnomalyC: +1.4,
    climatologicalSignificance: 'Regime dei venti Etesii estivi e retroflussi freddi invernali verso il Canale d\'Otranto.'
  },
  {
    id: 'tyrrhenian',
    name: 'Mar Tirreno Meridionale',
    latRange: '38°N - 44°N',
    lonRange: '9°E - 16°E',
    z500Gpm: 5780,
    z500AnomalyGpm: +60,
    slpHpa: 1016.5,
    slpAnomalyHpa: +1.1,
    t850C: 17.5,
    t850AnomalyC: +1.5,
    wind850Kmh: 34,
    wind850Dir: 'W',
    wind300Kmh: 115,
    sstC: 25.8,
    sstAnomalyC: +1.9,
    climatologicalSignificance: 'Superficie marina forzante per la Presila occidentale (libeccio e maestrale con sollevamento orografico su Celico).'
  },
  {
    id: 'ionian',
    name: 'Mar Ionio Settentrionale',
    latRange: '35°N - 40°N',
    lonRange: '15°E - 22°E',
    z500Gpm: 5795,
    z500AnomalyGpm: +62,
    slpHpa: 1016.2,
    slpAnomalyHpa: +0.9,
    t850C: 18.1,
    t850AnomalyC: +1.7,
    wind850Kmh: 28,
    wind850Dir: 'SSW',
    wind300Kmh: 105,
    sstC: 26.2,
    sstAnomalyC: +2.1,
    climatologicalSignificance: 'Bacino ad alto calore latente per ciclogenesi ioniche, Medicane e precipitazioni alluvionali sul versante est.'
  },
  {
    id: 'south_italy',
    name: 'Italia Meridionale',
    latRange: '36.5°N - 42°N',
    lonRange: '12°E - 19°E',
    z500Gpm: 5785,
    z500AnomalyGpm: +58,
    slpHpa: 1016.4,
    slpAnomalyHpa: +1.0,
    t850C: 17.4,
    t850AnomalyC: +1.5,
    wind850Kmh: 32,
    wind850Dir: 'WSW',
    wind300Kmh: 118,
    climatologicalSignificance: 'Quadro orografico complesso appenninico con forti gradienti tra versanti tirrenico, ionico e conche interne.'
  },
  {
    id: 'calabria',
    name: 'Calabria & Presila Cosentina',
    latRange: '37.8°N - 40.2°N',
    lonRange: '15.5°E - 17.5°E',
    z500Gpm: 5790,
    z500AnomalyGpm: +60,
    slpHpa: 1016.3,
    slpAnomalyHpa: +1.1,
    t850C: 17.6,
    t850AnomalyC: +1.6,
    wind850Kmh: 30,
    wind850Dir: 'WSW',
    wind300Kmh: 112,
    climatologicalSignificance: 'Dominio target: Catena Costiera a ovest, Sila a est, Crati a valle; microclimi estremi tra Celico (820m) e Casole (650m).'
  }
];
