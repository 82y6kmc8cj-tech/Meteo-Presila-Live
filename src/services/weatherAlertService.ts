import { WeatherAlert, WeatherAlertType, PwsObservationData, WeatherForecastData, NotificationSettings, RealTimeRainNowcast } from '../types';
import { getNotificationSettings, sendWeatherNotification, sendEveningBulletinNotification } from './notificationService';

// Standard demo / test alerts presets matching the user's explicit categories
export const PRESET_WEATHER_ALERTS: Record<WeatherAlertType, WeatherAlert> = {
  MALTEMPO: {
    id: 'alert-maltempo-demo',
    type: 'MALTEMPO',
    severity: 'ELEVATA',
    title: 'Avviso Imminente Maltempo',
    shortDescription: 'Profonda depressione atlantica in avvicinamento sul Tirreno con forti piogge e vento teso.',
    details: 'Atteso rapido peggioramento delle condizioni meteo su tutta la Presila Cosentina con piogge a prevalente carattere di stau orografico, accumuli pluviometrici significativi (>35-50 mm) e crollo barometrico sotto i 1008 hPa.',
    recommendation: 'Prestare attenzione alla viabilità locale, al deflusso dei canali e ai corsi d\'acqua montani verso valle. Verificare grondaie e tendaggi per raffiche di Scirocco/Libeccio.',
    metricTrigger: 'Pressione: 1004.8 hPa (-3.4 hPa/3h) • Raffiche attese: 55 km/h',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Sensori & Radar Presila'
  },
  TEMPORALE: {
    id: 'alert-temporale-demo',
    type: 'TEMPORALE',
    severity: 'ESTREMA',
    title: '⚡ Minaccia Temporali da Radar e Satellite',
    shortDescription: 'Celle temporalesche identificate su radar e satellite in avvicinamento su Celico e Casole Bruzio.',
    details: 'Scansione radar a 42 dBZ ed elevata energia convettiva CAPE (1.150 J/kg) rilevata via satellite. Possibili grandinate localizzate, fulminazioni frequenti e colpi di vento (downburst) sui contrafforti della Presila.',
    recommendation: 'Riparare autovetture al coperto, allontanarsi da alberi isolati ed evitare strade montane o torrentizie.',
    metricTrigger: 'Radar: 42 dBZ • CAPE: 1.150 J/kg • Rischio Grandine: Elevato',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Radar & Satellite Presila'
  },
  CALDO: {
    id: 'alert-caldo-demo',
    type: 'CALDO',
    severity: 'ELEVATA',
    title: 'Allerta Ondata di Forte Caldo',
    shortDescription: 'Promontorio nordafricano con temperature anomale e forte disagio bio-climatico a 671m.',
    details: 'Avvezione subtropicale continentale con valori massimi previsti ampiamente superiori a 34-36°C nella Presila e temperature percepite (Heat Index) prossime a 38-40°C a causa dei tassi di umidità e assenza di ventilazione.',
    recommendation: 'Evitare l\'esposizione al sole tra le 11:30 e le 17:00, idratarsi con abbondante acqua fresca, limitare attività fisica intensa all\'aperto e proteggere anziani, bambini e animali domestici.',
    metricTrigger: 'Temp attesa: 35.8°C • Indice Calore: 39.2°C • Minima notturna: >23°C',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Stazione ICASAL84'
  },
  FREDDO: {
    id: 'alert-freddo-demo',
    type: 'FREDDO',
    severity: 'ELEVATA',
    title: 'Avviso Forte Freddo & Rischio Gelate',
    shortDescription: 'Irruzione di aria artica/continentale con crollo termico sottozero e rischio ghiaccio su strada.',
    details: 'Discesa di masse d\'aria fredda dai Balcani con tramontana rigida. A Casole Bruzio (671m) attese temperature vicine o inferiori a 0°C con estese gelate notturne e brinate mattutine. Quota neve in calo a quote collinari con possibili rovesci di graupel o neve bagnata.',
    recommendation: 'Massima prudenza alla guida su tratti stradali in ombra della Presila per fondo scivoloso o ghiaccio nero. Proteggere le tubature esterne e i contatori dell\'acqua.',
    metricTrigger: 'Temp minima prevista: -1.2°C • Wind Chill: -5.4°C • Rischio Gelo: Alto',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Stazione ICASAL84'
  },
  PLUVIOMETRO: {
    id: 'alert-pluvio-01mm-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '💧 Allerta Pluviometro: Scatto Rilevato (≥ 0.1 mm)',
    shortDescription: 'I pluviometri di Celico (820m) e Casole Bruzio (671m) hanno registrato il primo scatto (0.1 mm).',
    details: 'Rilevamento immediato sul suolo presilano con inizio precipitazione e asfalto bagnato. Attenzione lungo la viabilità collinare e la SS107 Silana Crotonese per fondo stradale viscido.',
    recommendation: 'Asfalto scivoloso per le prime gocce di pioggia: moderare la velocità e munirsi di ombrello.',
    metricTrigger: 'Pluviometro Celico/Casole: 0.1 mm • Rain Rate attivo: 0.8 mm/h • Condizione: Pioggia attiva',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Pluviometro Celico/Casole (≥0.1 mm)'
  },
  PLUVIOMETRO_01MM: {
    id: 'alert-pluvio-01mm-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '💧 Allerta Pluviometro: Scatto Rilevato (≥ 0.1 mm)',
    shortDescription: 'I pluviometri di Celico (820m) e Casole Bruzio (671m) hanno registrato il primo scatto (0.1 mm).',
    details: 'Rilevamento immediato sul suolo presilano con inizio precipitazione e asfalto bagnato. Attenzione lungo la viabilità collinare e la SS107 Silana Crotonese per fondo stradale viscido.',
    recommendation: 'Asfalto scivoloso per le prime gocce di pioggia: moderare la velocità e munirsi di ombrello.',
    metricTrigger: 'Pluviometro Celico/Casole: 0.1 mm • Rain Rate attivo: 0.8 mm/h • Condizione: Pioggia attiva',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Pluviometro Celico/Casole (≥0.1 mm)'
  },
  PLUVIOMETRO_CELICO: {
    id: 'alert-pluvio-celico-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '💧 Allerta Pluviometro Celico (820 m): Rilevata Pioggia (≥ 0.1 mm)',
    shortDescription: 'Il pluviometro di Celico (820 m s.l.m.) ha registrato il primo scatto (0.1 mm) al suolo.',
    details: 'Rilevamento istantaneo dal sensore al suolo sul valico del Cannavino (820 m s.l.m.). Fondo stradale bagnato e asfalto viscido lungo la SS107 Silana Crotonese.',
    recommendation: 'Asfalto bagnato sul valico del Cannavino: moderare la velocità e dotarsi di ombrello.',
    metricTrigger: 'Pluviometro Celico: 0.1 mm • Rain Rate attivo: 1.2 mm/h • Quota: 820 m',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Pluviometro Celico (820 m)'
  },
  PLUVIOMETRO_CASOLE: {
    id: 'alert-pluvio-casole-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '💧 Allerta Pluviometro Casole Bruzio (671 m): Rilevata Pioggia (≥ 0.1 mm)',
    shortDescription: 'Il pluviometro di Casole Bruzio (671 m s.l.m.) ha registrato il primo scatto (0.1 mm) al suolo.',
    details: 'Rilevamento istantaneo dal sensore al suolo a Casole Bruzio. Fondo stradale bagnato lungo la viabilità collinare presilana.',
    recommendation: 'Prime gocce di pioggia a Casole: prudenza alla guida e ombrello a portata di mano.',
    metricTrigger: 'Pluviometro Casole: 0.1 mm • Rain Rate attivo: 1.0 mm/h • Quota: 671 m',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Pluviometro Casole Bruzio (671 m)'
  },
  PIOGGIA: {
    id: 'alert-pioggia-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '🌦️ Possibilità di Pioggia Minima (Radar & Previsioni)',
    shortDescription: 'Radar e modelli segnalano probabilità di pioggia o pioviggine ≥ 15% su Celico e Casole Bruzio.',
    details: 'Scansione radar e modelli a mesoscala indicano addensamenti orografici lungo la Presila Cosentina con pioviggini o piovaschi sparsi tra Celico (820m) e Casole Bruzio (671m).',
    recommendation: 'Munirsi di ombrello e prestare attenzione alla guida per asfalto reso viscido dai primi millimetri di pioggia.',
    metricTrigger: 'Probabilità Pioggia: 35% • Riflettività Radar: 18 dBZ • Rischio bagnamento: Attivo',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Nowcasting Radar & Modelli Presila'
  },
  PIOGGIA_CELICO: {
    id: 'alert-pioggia-celico-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '🌦️ Possibilità Minima di Pioggia: Celico (820 m)',
    shortDescription: 'Radar e nowcasting segnalano probabilità di pioggia o pioviggine orografica ≥ 15% su Celico e Cannavino.',
    details: 'Addensamenti orografici lungo la salita della Presila verso la Sila (820m s.l.m.). Possibili piovaschi o debole pioviggine sparsa sul comprensorio di Celico.',
    recommendation: 'Munirsi di ombrello e prestare attenzione per asfalto viscido sulla viabilità montana.',
    metricTrigger: 'Probabilità Pioggia Celico: 40% • Riflettività Radar: 20 dBZ • Stau orografico attivo',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Nowcasting Radar Celico (820 m)'
  },
  PIOGGIA_CASOLE: {
    id: 'alert-pioggia-casole-demo',
    type: 'PIOGGIA',
    severity: 'MODERATA',
    title: '🌦️ Possibilità Minima di Pioggia: Casole Bruzio (671 m)',
    shortDescription: 'Radar e modelli segnalano probabilità di pioggia o pioviggine ≥ 15% su Casole Bruzio.',
    details: 'Infiltrazioni umide a 671m s.l.m. con formazione di nubi basse e pioviggine intermittente sul centro abitato di Casole Bruzio.',
    recommendation: 'Prudenza alla guida sulle rampe collinari e ombrello al seguito.',
    metricTrigger: 'Probabilità Pioggia Casole: 35% • Riflettività Radar: 18 dBZ • Quota: 671 m',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Nowcasting Radar Casole (671 m)'
  },
  BOLLETTINO_SERALE: {
    id: 'alert-bollettino-serale-demo',
    type: 'BOLLETTINO_SERALE',
    severity: 'MODERATA',
    title: 'Meteo Presila: Previsioni per Domani',
    shortDescription: 'Bollettino sintetico serale con temperature e condizioni per Celico e Casole Bruzio.',
    details: 'Quadro previsionale per la giornata di domani programmato ogni sera alle ore 20:00. Al tocco apre direttamente il modulo Previsioni & Bollettino Presila.',
    recommendation: 'Consulta il bollettino del mattino e le previsioni a 7 giorni per la pianificazione delle attività all\'aperto.',
    metricTrigger: 'Canale Programmato Ore 20:00 • Celico & Casole Bruzio',
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    isActive: true,
    source: 'Previsioni & Bollettino Presila'
  }
};

/**
 * Evaluates live weather data from PWS stations (Celico + Casole),
 * satellite & radar convective data, and 7-day forecast.
 */
export function evaluateWeatherAlerts(
  currentPws?: PwsObservationData | null,
  forecast?: WeatherForecastData | null,
  customSettings?: NotificationSettings,
  extra?: {
    celicoPws?: PwsObservationData | null;
    casolePws?: PwsObservationData | null;
    radarNowcast?: RealTimeRainNowcast | null;
  }
): WeatherAlert[] {
  const settings = customSettings || getNotificationSettings();
  const alerts: WeatherAlert[] = [];
  const nowStr = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

  const radarNowcast = extra?.radarNowcast;
  const celicoPws = extra?.celicoPws ?? (currentPws?.stationID === 'ICELIC2' ? currentPws : null);
  const casolePws = extra?.casolePws ?? (currentPws?.stationID === 'ICASAL84' ? currentPws : (currentPws?.stationID !== 'ICELIC2' ? currentPws : null));

  // Precipitation metrics from ground stations
  const celicoRainRate = celicoPws?.precipRate ?? radarNowcast?.celicoPrecipRate ?? 0;
  const celicoRainTotal = celicoPws?.precipTotalToday ?? celicoPws?.precipTotal ?? radarNowcast?.celicoPrecipTotal ?? 0;

  const casoleRainRate = casolePws?.precipRate ?? radarNowcast?.casolePrecipRate ?? (currentPws?.precipRate ?? 0);
  const casoleRainTotal = casolePws?.precipTotalToday ?? casolePws?.precipTotal ?? radarNowcast?.casolePrecipTotal ?? (currentPws?.precipTotalToday ?? currentPws?.precipTotal ?? 0);

  const maxLiveRainRate = Math.max(celicoRainRate, casoleRainRate, currentPws?.precipRate ?? 0);
  const maxLiveRainTotal = Math.max(celicoRainTotal, casoleRainTotal, currentPws?.precipTotalToday ?? currentPws?.precipTotal ?? 0);

  // 1. Evaluate FORTE CALDO
  const currentTemp = currentPws?.temp ?? forecast?.current.temperature ?? 20;
  const currentHeatIndex = currentPws?.heatIndex ?? currentTemp;
  const forecastMaxToday = forecast?.daily[0]?.tempMax ?? 25;

  if (settings.alertCaldo) {
    if (currentTemp >= settings.heatThreshold || currentHeatIndex >= settings.heatThreshold + 2 || forecastMaxToday >= settings.heatThreshold) {
      alerts.push({
        id: `caldo-live-${new Date().toISOString().split('T')[0]}`,
        type: 'CALDO',
        severity: currentTemp >= 35 ? 'ESTREMA' : 'ELEVATA',
        title: 'Allerta Forte Caldo in Corso',
        shortDescription: `Temperature elevate nella Presila Cosentina (${currentTemp.toFixed(1)}°C rilevati).`,
        details: `Il riscaldamento solare e il flusso caldo hanno portato la temperatura a ${currentTemp.toFixed(1)}°C con calore percepito di ${currentHeatIndex.toFixed(1)}°C. Massima prevista odierna: ${forecastMaxToday.toFixed(1)}°C.`,
        recommendation: 'Idratarsi costantemente ed evitare attività fisica pesante nelle ore centrali del giorno.',
        metricTrigger: `Temp: ${currentTemp.toFixed(1)}°C • Indice Calore: ${currentHeatIndex.toFixed(1)}°C`,
        timestamp: nowStr,
        isActive: true,
        source: 'Stazione ICASAL84'
      });
    }
  }

  // 2. Evaluate FORTE FREDDO / GELATE
  const currentWindChill = currentPws?.windChill ?? currentTemp;
  const forecastMinToday = forecast?.daily[0]?.tempMin ?? 10;

  if (settings.alertFreddo) {
    if (currentTemp <= settings.coldThreshold || forecastMinToday <= settings.coldThreshold) {
      alerts.push({
        id: `freddo-live-${new Date().toISOString().split('T')[0]}`,
        type: 'FREDDO',
        severity: currentTemp <= 0 ? 'ESTREMA' : 'ELEVATA',
        title: 'Avviso Forte Freddo & Rischio Gelate',
        shortDescription: `Temperature rigide a 671m s.l.m. (${currentTemp.toFixed(1)}°C) con rischio ghiaccio.`,
        details: `La massa d\'aria fredda porta le temperature a livelli critici con minime prossime a ${forecastMinToday.toFixed(1)}°C e wind chill di ${currentWindChill.toFixed(1)}°C. Possibilità di formazioni di ghiaccio sulle strade comunali e provinciali.`,
        recommendation: 'Prudenza alla guida sulle arterie montane e proteggere contatori idrici esterni.',
        metricTrigger: `Temp attuale: ${currentTemp.toFixed(1)}°C • Minima: ${forecastMinToday.toFixed(1)}°C • Wind Chill: ${currentWindChill.toFixed(1)}°C`,
        timestamp: nowStr,
        isActive: true,
        source: 'Stazione ICASAL84'
      });
    }
  }

  // 3. Evaluate MINACCIA TEMPORALI DA RADAR O SATELLITE
  const weatherCode = forecast?.current.weatherCode ?? 0;
  const isThunderstormWmo = [95, 96, 99].includes(weatherCode);
  const isThunderstormUpcoming = forecast?.daily.slice(0, 2).some(d => [95, 96, 99].includes(d.weatherCode));
  const radarThreat = radarNowcast?.radarSatelliteThreat;
  const hasRadarSatelliteStorm = Boolean(radarThreat?.hasThunderstormThreat);
  const isRadarCore = (radarNowcast?.accuweatherForecast?.radarReflectivityDbz ?? 0) >= 35;

  if (settings.alertTemporale) {
    if (hasRadarSatelliteStorm || isRadarCore || isThunderstormWmo || maxLiveRainRate >= 15.0 || (isThunderstormUpcoming && (forecast?.daily[0]?.precipitationProbability ?? 0) >= 60)) {
      const dbz = radarThreat?.radarReflectivityDbz ?? radarNowcast?.accuweatherForecast?.radarReflectivityDbz ?? 35;
      const cape = radarThreat?.capeJkg ?? 0;
      const severity = (radarThreat?.threatSeverity === 'ESTREMA' || weatherCode >= 96 || maxLiveRainRate >= 25) ? 'ESTREMA' : 'ELEVATA';

      alerts.push({
        id: `radar-temporale-${new Date().toISOString().split('T')[0]}`,
        type: 'TEMPORALE',
        severity,
        title: radarThreat?.threatTitle || '⚡ Minaccia Temporali da Radar e Satellite',
        shortDescription: radarThreat?.threatDescription || 'Scansione radar ed elaborazione satellitare indicano celle temporalesche in transito verso Celico e Casole.',
        details: `Rilevata instabilità convettiva sui rilievi presilani. Riflettività stimata a ${dbz.toFixed(1)} dBZ con energia convettiva CAPE di ${cape} J/kg. Rischio di fulminazioni, raffiche di vento (downburst) e locali grandinate.`,
        recommendation: radarThreat?.recommendedAction || 'Evitare la sosta sotto alberi isolati, riparare i veicoli ed evitare strade di montagna o valichi silani.',
        metricTrigger: `Radar: ${dbz.toFixed(1)} dBZ • CAPE: ${cape} J/kg • Rain Rate: ${maxLiveRainRate.toFixed(1)} mm/h • Codice WMO: ${weatherCode}`,
        timestamp: nowStr,
        isActive: true,
        source: hasRadarSatelliteStorm ? 'Radar & Satellite Presila' : 'Nowcasting Open-Meteo'
      });
    }
  }

  // 4. Evaluate IMMINENTE MALTEMPO
  const pressure = currentPws?.pressure ?? 1015;
  const windGust = currentPws?.windGust ?? 0;
  const precipTotal = maxLiveRainTotal;
  const forecastRainSum = forecast?.daily[0]?.precipitationSum ?? 0;
  const forecastRainProb = forecast?.daily[0]?.precipitationProbability ?? 0;

  if (settings.alertMaltempo) {
    const isBadWeatherExpected = (forecastRainSum >= 15.0 && forecastRainProb >= 70) || (forecastRainSum >= 25.0);
    const isPressureLow = pressure < 1008.0;
    const isWindHigh = windGust >= settings.windThreshold;
    const isRainingHeavy = maxLiveRainRate >= settings.rainRateThreshold || precipTotal >= 20.0;

    if (isBadWeatherExpected || (isPressureLow && isWindHigh) || isRainingHeavy) {
      alerts.push({
        id: `maltempo-live-${new Date().toISOString().split('T')[0]}`,
        type: 'MALTEMPO',
        severity: isWindHigh || precipTotal >= 35 ? 'ESTREMA' : 'MODERATA',
        title: 'Avviso Imminente Maltempo',
        shortDescription: 'Fronte perturbato attivo con piogge insistenti e venti tesi.',
        details: `Peggioramento delle condizioni meteorologiche nella Presila Cosentina. Pressione a ${pressure.toFixed(1)} hPa, raffiche di vento fino a ${windGust.toFixed(1)} km/h e accumulo pioggia di ${precipTotal.toFixed(1)} mm.`,
        recommendation: 'Guidare con prudenza e monitorare gli aggiornamenti radar delle precipitazioni.',
        metricTrigger: `Pressione: ${pressure.toFixed(1)} hPa • Vento max: ${windGust.toFixed(1)} km/h • Pioggia: ${precipTotal.toFixed(1)} mm`,
        timestamp: nowStr,
        isActive: true,
        source: 'Stazione ICASAL84'
      });
    }
  }

  // 5. Evaluate ALLERTA PLUVIOMETRO (0.1 MM SOGLIA IMMEDIATA SEPARATA CELICO & CASOLE)
  if (settings.alertPluviometro01mm !== false || settings.alertPioggia) {
    const pluvioMinLimit = settings.pluvioMinThreshold ?? 0.1;
    const isCelicoTicked = celicoRainTotal >= pluvioMinLimit || celicoRainRate > 0;
    const isCasoleTicked = casoleRainTotal >= pluvioMinLimit || casoleRainRate > 0;

    const minProbThreshold = settings.rainMinProbThreshold ?? 15;
    const rainWmoCodes = [51, 53, 55, 61, 63, 65, 80, 81, 82];
    const isRainWmo = rainWmoCodes.includes(weatherCode);

    const celicoProb = radarNowcast?.integratedRainPrediction
      ? radarNowcast.integratedRainPrediction.celicoProbabilityNow
      : Math.min(100, forecastRainProb + 5);
    const casoleProb = radarNowcast?.integratedRainPrediction
      ? radarNowcast.integratedRainPrediction.casoleProbabilityNow
      : forecastRainProb;

    // Celico: Allerta Pluviometro al Suolo (≥ 0.1 mm)
    if (isCelicoTicked) {
      alerts.push({
        id: `pluvio-celico-${new Date().toISOString().split('T')[0]}`,
        type: 'PIOGGIA',
        severity: celicoRainRate >= 5.0 ? 'ELEVATA' : 'MODERATA',
        title: '💧 Allerta Pluviometro Celico (820 m): Scatto Rilevato (≥ 0.1 mm)',
        shortDescription: `Il pluviometro di Celico (820 m s.l.m.) ha registrato ${celicoRainTotal.toFixed(1)} mm al suolo con intensità di ${celicoRainRate.toFixed(1)} mm/h.`,
        details: 'Rilevamento immediato al suolo sul valico del Cannavino. Fondo stradale bagnato lungo la SS107 Silana Crotonese.',
        recommendation: 'Asfalto viscido sul valico del Cannavino: moderare la velocità e dotarsi di ombrello.',
        metricTrigger: `Pluviometro Celico: ${celicoRainTotal.toFixed(1)} mm • Rate: ${celicoRainRate.toFixed(1)} mm/h • Quota: 820 m`,
        timestamp: nowStr,
        isActive: true,
        source: 'Pluviometro Celico (820 m)'
      });
    }

    // Casole Bruzio: Allerta Pluviometro al Suolo (≥ 0.1 mm)
    if (isCasoleTicked) {
      alerts.push({
        id: `pluvio-casole-${new Date().toISOString().split('T')[0]}`,
        type: 'PIOGGIA',
        severity: casoleRainRate >= 5.0 ? 'ELEVATA' : 'MODERATA',
        title: '💧 Allerta Pluviometro Casole Bruzio (671 m): Scatto Rilevato (≥ 0.1 mm)',
        shortDescription: `Il pluviometro di Casole Bruzio (671 m s.l.m.) ha registrato ${casoleRainTotal.toFixed(1)} mm al suolo con intensità di ${casoleRainRate.toFixed(1)} mm/h.`,
        details: 'Rilevamento immediato al suolo a Casole Bruzio. Fondo stradale bagnato lungo la viabilità collinare presilana.',
        recommendation: 'Prime gocce di pioggia a Casole: prudenza alla guida e ombrello a portata di mano.',
        metricTrigger: `Pluviometro Casole: ${casoleRainTotal.toFixed(1)} mm • Rate: ${casoleRainRate.toFixed(1)} mm/h • Quota: 671 m`,
        timestamp: nowStr,
        isActive: true,
        source: 'Pluviometro Casole Bruzio (671 m)'
      });
    }
  }

  return alerts;
}

/**
 * Triggers a test push notification for any of the requested categories.
 */
export async function triggerTestWeatherAlert(type: WeatherAlertType): Promise<boolean> {
  if (type === 'BOLLETTINO_SERALE') {
    return await sendEveningBulletinNotification({ isTest: true, force: true });
  }

  const preset = PRESET_WEATHER_ALERTS[type] || (type.toUpperCase().includes('PLUVIO') ? PRESET_WEATHER_ALERTS.PLUVIOMETRO : PRESET_WEATHER_ALERTS.PIOGGIA);
  const testAlert: WeatherAlert = {
    ...preset,
    id: `test-${type.toLowerCase()}-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  };

  return await sendWeatherNotification(testAlert, { isTest: true, force: true });
}
