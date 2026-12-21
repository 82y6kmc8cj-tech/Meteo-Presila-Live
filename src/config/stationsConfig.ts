export interface StationConfig {
  id: string;
  wundergroundId: string;
  name: string;
  location: string;
  elevationMeters: number;
  latitude: number;
  longitude: number;
  weathercloudId?: string;
  weathercloudUrl?: string;
  lineameteoId?: string;
  lineameteoUrl?: string;
}

export const CELICO_STATION_CONFIG: StationConfig = {
  id: 'CELICO',
  wundergroundId: 'ICELIC2',
  name: 'Celico',
  location: 'Presila Cosentina (CS), Calabria',
  elevationMeters: 820,
  latitude: 39.3148,
  longitude: 16.3338,
  weathercloudId: '2984012423',
  weathercloudUrl: 'https://app.weathercloud.net/d2984012423',
  lineameteoId: '2610',
  lineameteoUrl: 'https://www.lineameteo.it/stazioni.php?id=2610'
};

export const CASOLE_STATION_CONFIG: StationConfig = {
  id: 'CASOLE_BRUZIO',
  wundergroundId: 'ICASAL84',
  name: 'Casole Bruzio',
  location: 'Casali del Manco (CS), Calabria',
  elevationMeters: 671,
  latitude: 39.2886,
  longitude: 16.3361,
  lineameteoId: '2716',
  lineameteoUrl: 'https://www.lineameteo.it/stazioni.php?id=2716'
};

export const STATIONS = [CELICO_STATION_CONFIG, CASOLE_STATION_CONFIG];
export const STATIONS_CONFIG = {
  CELICO: CELICO_STATION_CONFIG,
  CASOLE: CASOLE_STATION_CONFIG,
  list: STATIONS
};
