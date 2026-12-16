import { ExtremeWeatherEventCatalogItem } from '../../types';
import {
  TOP_10_HEATWAVES,
  TOP_10_COLDWAVES,
  ALL_COMBINED_EXTREME_EVENTS
} from '../../services/era5ClimatologyService';

export {
  TOP_10_HEATWAVES,
  TOP_10_COLDWAVES,
  ALL_COMBINED_EXTREME_EVENTS
};

export const HISTORIC_EXTREME_EVENTS: ExtremeWeatherEventCatalogItem[] = ALL_COMBINED_EXTREME_EVENTS;
