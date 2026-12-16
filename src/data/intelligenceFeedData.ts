import { SourceMetadata } from '../types/intelligenceFeed';

export const OFFICIAL_SOURCES_HIERARCHY: Record<string, SourceMetadata> = {
  ECMWF: {
    name: 'ECMWF (European Centre for Medium-Range Weather Forecasts)',
    priorityRank: 1,
    category: 'ECMWF',
    url: 'https://www.ecmwf.int/',
    isOriginalScientificSource: true
  },
  COPERNICUS_C3S: {
    name: 'Copernicus Climate Change Service (C3S / ECMWF)',
    priorityRank: 2,
    category: 'Copernicus_C3S',
    url: 'https://climate.copernicus.eu/',
    isOriginalScientificSource: true
  },
  NOAA_CPC: {
    name: 'NOAA CPC - Climate Prediction Center (USA)',
    priorityRank: 3,
    category: 'NOAA',
    url: 'https://www.cpc.ncep.noaa.gov/',
    isOriginalScientificSource: true
  },
  WMO: {
    name: 'WMO - World Meteorological Organization (Ginevra)',
    priorityRank: 4,
    category: 'WMO',
    url: 'https://wmo.int/',
    isOriginalScientificSource: true
  },
  METEO_AM: {
    name: 'Servizio Meteorologico Aeronautica Militare',
    priorityRank: 5,
    category: 'MeteoAM_ARPACAL',
    url: 'https://meteoam.it/',
    isOriginalScientificSource: true
  },
  ARPACAL_CFD: {
    name: 'Centro Funzionale Multirischi ARPACAL Calabria',
    priorityRank: 6,
    category: 'MeteoAM_ARPACAL',
    url: 'https://www.cfd.calabria.it/',
    isOriginalScientificSource: true
  },
  MERCATOR_OCEAN: {
    name: 'Mercator Ocean / Copernicus Marine Environment Service',
    priorityRank: 7,
    category: 'Universita_Enti',
    url: 'https://marine.copernicus.eu/',
    isOriginalScientificSource: true
  },
  SPECIALIZED_SITES: {
    name: 'Rete Stazioni LineaMeteo & Wunderground Presila',
    priorityRank: 8,
    category: 'Siti_Specializzati',
    url: 'https://www.lineameteo.it/',
    isOriginalScientificSource: true
  }
};
