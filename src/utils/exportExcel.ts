import * as XLSX from 'xlsx';
import { WeatherRecord } from '../types';
import { HISTORICAL_MONTHLY_SUMMARIES, HISTORICAL_YEARLY_SUMMARIES } from '../data/stationYearsSummary';
import { CORRECTIONS_AUDIT_LOG } from '../data/correctionsRegistry';

export function exportToExcel(records: WeatherRecord[], filename = 'Dataset_Meteo_Casole_Bruzio_2021_2026.xlsx') {
  const wb = XLSX.utils.book_new();

  // 1. Foglio Principale con tutti i dati giornalieri
  const fullDataRows = records.map((r: any) => {
    const tMinVal = r.tMin ?? r.tempMin;
    const tMaxVal = r.tMax ?? r.tempMax;
    const tMedVal = r.tMed ?? r.tempAvg ?? (r.tMedia !== undefined ? r.tMedia : null);
    return {
      'Data': r.date,
      'Anno': r.year ?? parseInt(r.date.split('-')[0], 10),
      'Mese': r.month ?? parseInt(r.date.split('-')[1], 10),
      'Nome Mese': r.monthName || '',
      'Giorno': r.day ?? parseInt(r.date.split('-')[2], 10),
      'T Media (°C)': tMedVal !== null && tMedVal !== undefined ? tMedVal : 'N/D',
      'T Min (°C)': tMinVal,
      'T Max (°C)': tMaxVal,
      'Escursione Termica (°C)': r.thermalRange ?? (tMaxVal != null && tMinVal != null ? Number((tMaxVal - tMinVal).toFixed(1)) : 0),
      'Pressione (hPa)': r.pressure ?? r.pressureAvg ?? 1015,
      'Vento Medio (km/h)': r.wind ?? r.windSpeedAvg ?? 0,
      'Raffica Max (km/h)': r.windGust ?? r.windGustMax ?? 0,
      'Pioggia (mm)': r.rain ?? r.precipTotal ?? 0,
      'Dato Corretto?': r.isCorrected ? 'Sì (Correzione Errore)' : 'No',
      'Nota Correzione': r.correctionNote || '',
      'Sorgente': r.source || 'LineaMeteo / PWS'
    };
  });
  const wsFull = XLSX.utils.json_to_sheet(fullDataRows);
  XLSX.utils.book_append_sheet(wb, wsFull, 'Dati_Giornalieri');

  // 2. Foglio Riepilogo Annuale
  const yearlyRows = HISTORICAL_YEARLY_SUMMARIES.map((y: any) => ({
    'Anno': y.year,
    'T Media Annuale (°C)': y.avgTemp,
    'T Minima Assoluta (°C)': y.minTemp ?? y.minTempAbs,
    'Data T Minima': y.minTempDate ?? 'N/D',
    'T Massima Assoluta (°C)': y.maxTemp ?? y.maxTempAbs,
    'Data T Massima': y.maxTempDate ?? 'N/D',
    'Precipitazioni Totali (mm)': y.totalRain,
    'Giorni Piovosi (≥1mm)': y.rainyDays,
    'Giorni Pioggia Intensa (≥20mm)': y.heavyRainDays ?? 0,
    'Giorni di Gelo (Tmin < 0°C)': y.frostDays ?? 0,
    'Notti Tropicali (Tmin ≥ 20°C)': y.tropicalNights ?? 0,
    'Giorni Caldi (Tmax ≥ 30°C)': y.hotDays ?? 0,
    'Giorni Molto Caldi (Tmax ≥ 35°C)': y.veryHotDays ?? 0,
    'Pressione Media (hPa)': y.avgPressure ?? 1015,
    'Raffica Vento Max (km/h)': y.maxWindGust ?? 0
  }));
  const wsYearly = XLSX.utils.json_to_sheet(yearlyRows);
  XLSX.utils.book_append_sheet(wb, wsYearly, 'Riepilogo_Annuale');

  // 3. Foglio Riepilogo Mensile
  const monthlyRows = HISTORICAL_MONTHLY_SUMMARIES.map(m => ({
    'Anno': m.year,
    'Mese': m.month,
    'Nome Mese': m.monthName,
    'T Media (°C)': m.avgTemp,
    'Min Minima (°C)': m.absMinTemp,
    'Media Minime (°C)': m.avgMinTemp,
    'Max Minima (°C)': m.maxMin !== undefined ? m.maxMin : '',
    'Min Massima (°C)': m.minMax !== undefined ? m.minMax : '',
    'Media Massime (°C)': m.avgMaxTemp,
    'Max Massima (°C)': m.absMaxTemp,
    'Vento Medio (km/h)': m.avgWind !== undefined ? m.avgWind : '',
    'Raffica Max (km/h)': m.maxWindGust !== undefined ? m.maxWindGust : '',
    'Pioggia Totale (mm)': m.totalRain,
    'Giorni Piovosi': m.rainyDays,
    'Max Pioggia Giornaliera (mm)': m.maxDailyRain
  }));
  const wsMonthly = XLSX.utils.json_to_sheet(monthlyRows);
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Riepilogo_Mensile');

  // 4. Foglio Log Correzione Errori
  const auditRows = CORRECTIONS_AUDIT_LOG.map(c => ({
    'ID': c.id,
    'Data': c.date,
    'Anno': c.year,
    'Mese': c.monthName,
    'Parametro': c.fieldName,
    'Valore Grezzo Originale (Errato)': c.rawValue,
    'Valore Corretto': c.correctedValue,
    'Tipologia Errore': c.type,
    'Motivazione e Metodologia di Correzione': c.reason
  }));
  const wsAudit = XLSX.utils.json_to_sheet(auditRows);
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Audit_Errori_Corretti');

  // 5. Fogli singoli per Anno (2021-2026)
  [2021, 2022, 2023, 2024, 2025, 2026].forEach(yr => {
    const yrRecords = records.filter(r => (r.year ?? parseInt(r.date.split('-')[0], 10)) === yr).map((r: any) => {
      const tMinVal = r.tMin ?? r.tempMin;
      const tMaxVal = r.tMax ?? r.tempMax;
      const tMedVal = r.tMed ?? r.tempAvg ?? (r.tMedia !== undefined ? r.tMedia : null);
      return {
        'Data': r.date,
        'Giorno': r.day ?? parseInt(r.date.split('-')[2], 10),
        'Mese': r.monthName || '',
        'T Media (°C)': tMedVal !== null && tMedVal !== undefined ? tMedVal : 'N/D',
        'T Min (°C)': tMinVal,
        'T Max (°C)': tMaxVal,
        'Escursione (°C)': r.thermalRange ?? (tMaxVal != null && tMinVal != null ? Number((tMaxVal - tMinVal).toFixed(1)) : 0),
        'Pressione (hPa)': r.pressure ?? r.pressureAvg ?? 1015,
        'Vento (km/h)': r.wind ?? r.windSpeedAvg ?? 0,
        'Raffica (km/h)': r.windGust ?? r.windGustMax ?? 0,
        'Pioggia (mm)': r.rain ?? r.precipTotal ?? 0,
        'Corretto': r.isCorrected ? 'SÌ' : 'NO',
        'Note': r.correctionNote || ''
      };
    });
    const wsYr = XLSX.utils.json_to_sheet(yrRecords);
    XLSX.utils.book_append_sheet(wb, wsYr, `Anno_${yr}`);
  });

  // Genera ed esporta il file Excel .xlsx
  XLSX.writeFile(wb, filename);
}

export function exportToCSV(records: WeatherRecord[], filename = 'Dataset_Meteo_Casole_Bruzio_2021_2026.csv', useItalianDecimal = true) {
  const headers = [
    'Data', 'Anno', 'Mese', 'Nome_Mese', 'Giorno',
    'T_Media_C', 'T_Min_C', 'T_Max_C', 'Escursione_Termica_C',
    'Pressione_hPa', 'Vento_kmh', 'Raffica_kmh', 'Pioggia_mm',
    'Dato_Corretto', 'Nota_Correzione', 'Sorgente'
  ];

  const formatNum = (n: number | null | undefined) => {
    if (n === null || n === undefined || isNaN(n)) return 'N/D';
    if (useItalianDecimal) {
      return String(n).replace('.', ',');
    }
    return String(n);
  };

  const rows = records.map((r: any) => {
    const tMinVal = r.tMin ?? r.tempMin;
    const tMaxVal = r.tMax ?? r.tempMax;
    const tMedVal = r.tMed ?? r.tempAvg ?? r.tMedia;
    const escVal = r.thermalRange ?? (tMaxVal != null && tMinVal != null ? Number((tMaxVal - tMinVal).toFixed(1)) : 0);
    return [
      r.date,
      r.year ?? parseInt(r.date.split('-')[0], 10),
      r.month ?? parseInt(r.date.split('-')[1], 10),
      `"${r.monthName || ''}"`,
      r.day ?? parseInt(r.date.split('-')[2], 10),
      formatNum(tMedVal),
      formatNum(tMinVal),
      formatNum(tMaxVal),
      formatNum(escVal),
      formatNum(r.pressure ?? r.pressureAvg),
      formatNum(r.wind ?? r.windSpeedAvg),
      formatNum(r.windGust ?? r.windGustMax),
      formatNum(r.rain ?? r.precipTotal),
      r.isCorrected ? '"Sì"' : '"No"',
      `"${(r.correctionNote || '').replace(/"/g, '""')}"`,
      `"${r.source || 'LineaMeteo / PWS'}"`
    ].join(';');
  });

  // UTF-8 BOM ensures seamless opening in Apple Numbers and Microsoft Excel
  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(';'), ...rows].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
