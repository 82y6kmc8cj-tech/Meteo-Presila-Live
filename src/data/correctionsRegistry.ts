import { CorrectionAuditItem } from '../types';

export const CORRECTIONS_AUDIT_LOG: CorrectionAuditItem[] = [
  {
    id: 'corr-2021-02-18',
    date: '2021-02-18',
    year: 2021,
    monthName: 'Febbraio',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 71,
    correctedValue: 7.1,
    reason: 'Errore OCR / tipografico: omesso il punto decimale (71 invece di 7.1). Con T Min 2.3°C e T Max 12.7°C, 71°C è fisicamente assurdo.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2021-03-22',
    date: '2021-03-22',
    year: 2021,
    monthName: 'Marzo',
    field: 'tMin',
    fieldName: 'Temperatura Minima (°C)',
    rawValue: '— (vuoto)',
    correctedValue: 2.3,
    reason: 'Dato mancante nel log stazione meteo. Ricostruito per interpolazione fisica con T Media 5.2°C e T Max 8.1°C (T Min stimata 2.3°C).',
    type: 'MISSING_INTERPOLATED'
  },
  {
    id: 'corr-2021-04-04',
    date: '2021-04-04',
    year: 2021,
    monthName: 'Aprile',
    field: 'tMin',
    fieldName: 'Temperatura Minima (°C)',
    rawValue: 77,
    correctedValue: 7.7,
    reason: 'Errore separatore decimale: 77°C registrato per T Min con T Media 10.6°C e T Max 16.4°C. Valore corretto: 7.7°C.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2021-05-02',
    date: '2021-05-02',
    year: 2021,
    monthName: 'Maggio',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 177,
    correctedValue: 17.7,
    reason: 'Errore separatore decimale: 177°C registrato per T Media con T Min 16.5°C e T Max 18.8°C. Valore corretto: 17.7°C.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2023-01-23',
    date: '2023-01-23',
    year: 2023,
    monthName: 'Gennaio',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 17,
    correctedValue: 4.7,
    reason: 'Errore di battitura nel tabulato (17°C). Con T Min 1.2°C e T Max 8.7°C a Gennaio, la T Media corretta e coerente con la media giornaliera è 4.7°C.',
    type: 'TYPO_CORRECTION'
  },
  {
    id: 'corr-2023-02-19',
    date: '2023-02-19',
    year: 2023,
    monthName: 'Febbraio',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 77,
    correctedValue: 7.7,
    reason: 'Errore separatore decimale (77°C invece di 7.7°C). Con T Min 3.8°C e T Max 10.4°C, il valore reale è 7.7°C.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2023-03-07',
    date: '2023-03-07',
    year: 2023,
    monthName: 'Marzo',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 77,
    correctedValue: 7.7,
    reason: 'Errore separatore decimale: 77°C registrato con T Min 5.0°C e T Max 12.4°C. Valore corretto: 7.7°C.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2024-04-02',
    date: '2024-04-02',
    year: 2024,
    monthName: 'Aprile',
    field: 'tMin',
    fieldName: 'Temperatura Minima (°C)',
    rawValue: '— (vuoto)',
    correctedValue: 6.9,
    reason: 'Campo T Min vuoto nel file di log. Interpolato da T Media 12.3°C e T Max 17.7°C.',
    type: 'MISSING_INTERPOLATED'
  },
  {
    id: 'corr-2024-04-25',
    date: '2024-04-25',
    year: 2024,
    monthName: 'Aprile',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: 77,
    correctedValue: 7.7,
    reason: 'Errore separatore decimale: 77°C registrato con T Min 4.2°C e T Max 13.1°C. Valore corretto: 7.7°C.',
    type: 'OCR_DECIMAL_ERROR'
  },
  {
    id: 'corr-2024-12-23',
    date: '2024-12-23',
    year: 2024,
    monthName: 'Dicembre',
    field: 'tMedia',
    fieldName: 'Temperatura Media (°C)',
    rawValue: '3 C',
    correctedValue: 3.0,
    reason: 'Errore di riconoscimento caratteri OCR ("3 C" invece di "3.0"). Con T Min 0.4°C e T Max 8.3°C, valore normalizzato a 3.0°C.',
    type: 'TYPO_CORRECTION'
  },
  {
    id: 'corr-2024-12-26',
    date: '2024-12-26',
    year: 2024,
    monthName: 'Dicembre',
    field: 'pressure',
    fieldName: 'Pressione Barometrica (hPa)',
    rawValue: 0.0,
    correctedValue: 1018.5,
    reason: 'Blackout sensore barometro stazione (0.0 hPa). Ricostruito dalla pressione atmosferica media locale dei giorni adiacenti (1018.5 hPa).',
    type: 'SENSOR_BLACKOUT'
  },
  {
    id: 'corr-2024-12-27',
    date: '2024-12-27',
    year: 2024,
    monthName: 'Dicembre',
    field: 'pressure',
    fieldName: 'Pressione Barometrica (hPa)',
    rawValue: 0.0,
    correctedValue: 1017.0,
    reason: 'Blackout sensore barometro stazione (0.0 hPa). Ricostruito da 1014-1019 hPa tipici del regime anticiclonico invernale.',
    type: 'SENSOR_BLACKOUT'
  }
];
