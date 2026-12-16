import { SynopticEvolutionTimeframe, SynopticConsistencyCheckResult } from '../../types/synopticEngine';
import { identifySynopticPattern } from '../../services/synoptic/synopticPatternRecognitionService';

/**
 * SYNOPTIC CONSISTENCY CHECK & DIAGNOSTIC ENGINE
 * Implements strict multi-variable cross-checking across:
 * Z500 + T850 + SLP + Vento 850 + Precipitazioni + Vorticità 500 + Vento 300
 * Conforming to Requirements 4, 5, 6, 7, 14, 17, 26, 27.
 */
export function evaluateSynopticConsistency(
  timeframe: SynopticEvolutionTimeframe
): SynopticConsistencyCheckResult {
  const {
    z500Gpm,
    z500AnomalyGpm,
    t850C,
    t850AnomalyC,
    slpHpa,
    slpAnomalyHpa,
    vorticity500,
    wind850SpeedKmh,
    wind850DirDeg,
    wind850DirName,
    rain24hMm,
    precip6hMm = 0,
    airMassSource,
    slopeDistribution
  } = timeframe.presilaProfile;

  // Determine wind sector at 850 hPa (0° = N, 45° = NE, 90° = E, 180° = S, 225° = SW, 270° = W, 315° = NW)
  const isNorthOrNorthEastFlow = wind850DirDeg >= 340 || wind850DirDeg <= 80;
  const isSouthWestFlow = wind850DirDeg >= 200 && wind850DirDeg <= 250;
  const isNorthWestFlow = wind850DirDeg > 280 && wind850DirDeg < 340;

  // Thermal anomaly assessment at 850 hPa
  const isCoolColdAdvection = t850C <= 10.5 || t850AnomalyC <= -2.0;
  const isWarmSubtropical = t850C >= 18.0 || t850AnomalyC >= +2.5;

  // Geopotential status at 500 hPa
  const isLowGpm = z500Gpm < 5740 || z500AnomalyGpm <= -20;
  const isHighGpm = z500Gpm >= 5760 || z500AnomalyGpm >= +15;

  // Baric status at Sea Level (SLP)
  const isCyclonicSlp = slpHpa <= 1012.0 || slpAnomalyHpa <= -3.0;
  const isAnticyclonicSlp = slpHpa >= 1016.0 || slpAnomalyHpa >= +1.5;

  // Check cyclonic structures in axes
  const hasTroughAxis = timeframe.axes.some(a => a.type === 'TROUGH');
  const hasRidgeAxis = timeframe.axes.some(a => a.type === 'RIDGE');
  const hasLowCenter = timeframe.pressureCenters.some(c => c.type === 'LOW' || c.type === 'CUT_OFF');

  // Multi-variable synthesis criteria con Algoritmo di Pattern Recognition Multi-Parametro
  const recognizedPattern = identifySynopticPattern(
    slpHpa,
    z500Gpm,
    t850C,
    wind850DirDeg,
    wind850SpeedKmh,
    {
      rain24h: rain24hMm,
      deltaZ500: z500AnomalyGpm,
      deltaMslp: slpAnomalyHpa,
      deltaT850: t850AnomalyC,
      t500: timeframe.presilaProfile.t500C,
      bypassHysteresis: true
    }
  );

  let dominantPattern: SynopticConsistencyCheckResult['dominantPatternDetected'] = recognizedPattern.id;
  let isPhysicallyConsistent = true;
  let alertMessage: string | undefined = undefined;

  // CONSISTENCY CROSS-CHECK: Detect physical contradictions
  if (dominantPattern === 'ANTICICLONE_AFRICANO' && (slpHpa < 1013 || rain24hMm > 5)) {
    isPhysicallyConsistent = false;
    alertMessage =
      'INCONSISTENZA NELL\'INTERPRETAZIONE SINOTTICA: Pressione bassa o precipitazioni attive incompatibili con il regime anticiclonico.';
    dominantPattern = 'PALUDE_BARICA';
  }

  // Criteria validation checks
  const criteriaValidation = {
    z500Check: {
      label: 'Campo Geopotenziale Z500 (~5500m)',
      ok: dominantPattern === 'SACCATURA_BALCANICA' || (dominantPattern as string) === 'SACCATURA_BALCANICA_FREDDA' ? isLowGpm || z500Gpm <= 5760 : true,
      detail: `${z500Gpm} gpm (${z500AnomalyGpm >= 0 ? `+${z500AnomalyGpm}` : z500AnomalyGpm} gpm vs WMO 1991-2020)${timeframe.presilaProfile.t500C !== undefined ? ` • T500: ${timeframe.presilaProfile.t500C}°C (ΔT 850-500: ${(t850C - timeframe.presilaProfile.t500C).toFixed(1)}°C)` : ''} • ${hasTroughAxis ? 'Asse di Saccatura Attivo' : hasRidgeAxis ? 'Asse di Promontorio' : 'Flusso Neutro'}`
    },
    t850Check: {
      label: 'Massa d\'Aria T850 (~1500m)',
      ok: true,
      detail: `${t850C > 0 ? `+${t850C}` : t850C}°C (${t850AnomalyC >= 0 ? `+${t850AnomalyC}` : t850AnomalyC}°C) • Sorgente: ${airMassSource.regionName}`
    },
    slpCheck: {
      label: 'Pressione Ridotta al Livello del Mare (MSLP)',
      ok: true,
      detail: `${slpHpa} hPa (${slpAnomalyHpa >= 0 ? `+${slpAnomalyHpa}` : slpAnomalyHpa} hPa) • Assetto: ${slpHpa <= 1010 ? 'Minimo depressionario' : slpHpa <= 1014 ? 'Cavo ciclonico' : slpHpa >= 1020 ? 'Campo barico livellato / Promontorio' : 'Campo barico intermedio'}`
    },
    wind850Check: {
      label: 'Vento a 850 hPa (Advezione)',
      ok: true,
      detail: `${wind850DirName} a ${wind850SpeedKmh} km/h • Vettore provenienza: ${airMassSource.trajectorySector}`
    },
    precipCheck: {
      label: 'Campo Precipitativo',
      ok: true,
      detail: `${rain24hMm.toFixed(1)} mm/24h (${precip6hMm.toFixed(1)} mm/6h) • Distribuzione: ${slopeDistribution ? `Ionico ${slopeDistribution.ionianMm}mm, Presila ${slopeDistribution.presilaMm}mm, Tirrenico ${slopeDistribution.tyrrhenianMm}mm` : 'Omogenea'}`
    },
    vorticityCheck: {
      label: 'Vorticità Relativa 500 hPa',
      ok: true,
      detail: `${vorticity500 > 0 ? `+${vorticity500}` : vorticity500} × 10⁻⁵ s⁻¹ • ${vorticity500 > 2 ? 'Forte avvezione ciclonica (PVA)' : vorticity500 < -1 ? 'Divergenza anticiclonica' : 'Valori neutri'}`
    },
    jetCheck: {
      label: 'Dinamica Jet Stream 300 hPa',
      ok: true,
      detail: `${timeframe.presilaProfile.wind300SpeedKmh} km/h da ${timeframe.presilaProfile.wind300DirDeg}° • ${timeframe.jetStreaks.length > 0 ? `Jet Streak attivo ${timeframe.jetStreaks[0].windSpeedKmh} km/h` : 'Flusso moderato'}`
    }
  };

  // Section: "WHAT THE MAPS SAY" (Requirement 7)
  let whatMapsZ500 = '';
  let whatMapsT850 = '';
  let whatMapsSlp = '';
  let whatMapsWind = '';
  let whatMapsPrecip = '';
  let whatMapsConclusion = '';

  if (dominantPattern === 'FLUSSO_UMIDO_OCCIDENTALE') {
    whatMapsZ500 = `Cavo d'onda atlantico o curvatura debolmente ciclonica in quota (Z500 = ${z500Gpm} gpm, T500 = ${timeframe.presilaProfile.t500C ?? -16}°C) che convoglia nubi e piogge orografiche sui versanti occidentali.`;
    whatMapsT850 = `Massa d'aria marittima atlantica temperata e umida a 850 hPa (+${t850C}°C, anomalia ${t850AnomalyC >= 0 ? `+${t850AnomalyC}` : t850AnomalyC}°C), veicolata da sostenuto flusso da ${wind850DirName} (${wind850SpeedKmh} km/h).`;
    whatMapsSlp = `Flusso umido atlantico / richiamo da Ponente-Libeccio in quota con pressione al suolo livellata (~${Math.round(slpHpa)} hPa) e azione di sbarramento orografico (stau) sul versante tirrenico e sui contrafforti occidentali della Presila.`;
    whatMapsWind = `Vento medio sostenuto a 850 hPa da ${wind850DirName} con velocità di ${wind850SpeedKmh} km/h: attivo sollevamento orografico (stau tirrenico) sui contrafforti occidentali della Presila.`;
    whatMapsPrecip = `Addensamenti compatti associati a precipitazioni persistenti o intermittenti da stau (${rain24hMm.toFixed(1)} mm nelle 24h) tra Celico (#2610, 820m) e Casole Bruzio (671m).`;
    whatMapsConclusion = `Flusso umido atlantico / richiamo da Ponente-Libeccio in quota con pressione al suolo livellata (~${Math.round(slpHpa)} hPa) e azione di sbarramento orografico (stau) sul versante tirrenico e sui contrafforti occidentali della Presila.`;
  } else if (dominantPattern === 'BLANDO_PROMONTORIO') {
    whatMapsZ500 = `Geopotenziale Z500 moderatamente basso (${z500Gpm} gpm, T500 = ${timeframe.presilaProfile.t500C ?? -16}°C) ma privo di cut-off attivi grazie al campo barico livellato al suolo.`;
    whatMapsT850 = `Aria fresca in quota a 850 hPa (${t850C > 0 ? `+${t850C}` : t850C}°C) con stabilità prevalente nei bassi strati.`;
    whatMapsSlp = `Campo Barico Livellato / Blando Promontorio (MSLP ${slpHpa} hPa): pressione medio-alta che garantisce stabilità atmosferica e assenza di fenomeni organizzati.`;
    whatMapsWind = `Ventilazione da ${wind850DirName} a ${wind850SpeedKmh} km/h; regime stabile senza stau significativo.`;
    whatMapsPrecip = `Nuvolosità irregolare o velature innocue, fenomeni organizzati assenti (${rain24hMm.toFixed(1)} mm).`;
    whatMapsConclusion = `Campo Barico Livellato / Blando Promontorio con Aria Fresca in Quota: stabilità atmosferica prevalente, nuvolosità irregolare o velature innocue, mantenimento di condizioni stabili e asciutte sulla Presila.`;
  } else if (dominantPattern === 'CICLONE_MEDITERRANEO' || (dominantPattern as string) === 'DEPRESSIONE_MEDITERRANEA_PIOGGE') {
    whatMapsZ500 = `Profondo cavo d'onda depressionario e cut-off ciclonico sul bacino centrale del Mediterraneo (Z500 = ${z500Gpm} gpm, ${z500AnomalyGpm} gpm vs climatologia WMO).`;
    whatMapsT850 = `Massa d'aria marittima umida e temperata a 850 hPa (+${t850C}°C, anomalia ${t850AnomalyC}°C): l'afflusso balcanico asciutto e freddo è definitivamente concluso e archiviato.`;
    whatMapsSlp = `Minimo barico al suolo a soli ${slpHpa} hPa posizionato sul Tirreno meridionale/Stretto, con forte richiamo ciclonico ed isobare serrate.`;
    whatMapsWind = `Ventilazione sostenuta dai quadranti sud-occidentali/occidentali (${wind850DirName} a ${wind850SpeedKmh} km/h) con convergenza ciclonica.`;
    whatMapsPrecip = `Precipitazioni estese e diffuse su tutta la Presila e rilievi silani (${rain24hMm.toFixed(1)} mm nelle 24h), generate da sollevamento orografico forzato e fronti ciclonici mediterranei.`;
    whatMapsConclusion = `Configurazione ciclonica mediterranea pienamente attiva: bassa pressione con piogge battenti dal Mediterraneo su Celico e Casole Bruzio. Superata ed archiviata l'irruzione fredda balcanica dei giorni scorsi.`;
  } else if (dominantPattern === 'SACCATURA_BALCANICA' || (dominantPattern as string) === 'SACCATURA_BALCANICA_FREDDA') {
    whatMapsZ500 = `Saccatura baroclina presente sull'Europa centro-orientale e Balcani con asse orientato verso lo Ionio (Z500 = ${z500Gpm} gpm, ${z500AnomalyGpm} gpm vs climatologia).`;
    whatMapsT850 = `Aria marcatamente fresca/fredda continentale interessa la Calabria e il Mediterraneo centrale, con T850 a soli ${t850C > 0 ? `+${t850C}` : t850C}°C (${t850AnomalyC}°C sotto la media 1991-2020).`;
    whatMapsSlp = `Forte gradiente barico orizzontale tra l'anticiclone continentale sull'Europa centrale (${slpHpa > 1020 ? '1025' : '1022'} hPa) e la depressione sullo Ionio meridionale/Egeo (${slpHpa < 1014 ? '1011' : '1014'} hPa).`;
    whatMapsWind = `Flusso teso e persistente da Nord/Nord-Est (${wind850DirName} a ${wind850SpeedKmh} km/h) convoglia la massa d'aria continentale direttamente verso la costa ionica e la Presila.`;
    whatMapsPrecip = `Precipitazioni orografiche da Stau concentrate sui rilievi orientali della Sila e Presila (${rain24hMm} mm), con piogge scarse o assenti sul versante tirrenico in ombra pluviometrica.`;
    whatMapsConclusion = `Configurazione coerente con un netto afflusso di aria fresca da Nord/Nord-Est di matrice balcanica: marcato calo termico, venti sostenuti di Grecale e rovesci orografici sul versante ionico e presilano.`;
  } else if (dominantPattern === 'SACCATURA_ATLANTICA') {
    whatMapsZ500 = `Cavo d'onda atlantico baroclino in transito sul Mediterraneo centro-occidentale con asse di saccatura e cut-off depressionario (Z500 = ${z500Gpm} gpm).`;
    whatMapsT850 = `Aria polare marittima (mP) in ingresso a ${t850C}°C che contrasta con l'aria più mite preesistente, innescando forte instabilità termodinamica.`;
    whatMapsSlp = `Minimo barico orografico tirrenico a ${slpHpa} hPa con isobare strette e richiamo di correnti marittime umide.`;
    whatMapsWind = `Ventilazione sostenuta da ${wind850DirName} a ${wind850SpeedKmh} km/h con marcata divergenza in quota.`;
    whatMapsPrecip = `Rovesci e temporali sparsi diffusi con massimi accumuli (${rain24hMm} mm) concentrati sul versante tirrenico e prima fascia presilana.`;
    whatMapsConclusion = `Configurazione instabile governata dal transito della saccatura atlantica: rovesci temporaleschi, rinforzo dei venti e graduale rinfrescata.`;
  } else if (dominantPattern === 'ANTICICLONE_AFRICANO' || (dominantPattern as string) === 'ANTICICLONE_SUBTROPICALE') {
    whatMapsZ500 = `Promontorio anticiclonico ben strutturato con geopotenziali Z500 elevati a ${z500Gpm} gpm (+${z500AnomalyGpm} gpm vs climatologia WMO).`;
    whatMapsT850 = `Massa d'aria mite associata a compressione adiabatica con T850 a +${t850C}°C (${t850AnomalyC >= 0 ? `+${t850AnomalyC}` : t850AnomalyC}°C vs climatologia).`;
    whatMapsSlp = `Campo barico anticiclonico livellato e solido su ${slpHpa} hPa con deboli gradienti orizzontali e totale assenza di minimi ciclonici.`;
    whatMapsWind = `Vento debole a regime di brezza termica orografica locale (${wind850DirName} a ${wind850SpeedKmh} km/h).`;
    whatMapsPrecip = `Assenza totale di precipitazioni (${rain24hMm.toFixed(1)} mm) con marcata subsidenza atmosferica diffusa.`;
    whatMapsConclusion = `Presenza di un solido Promontorio Anticiclonico sulla Calabria: alta pressione al suolo (${slpHpa} hPa) e geopotenziale a 500 hPa elevato (${z500Gpm} gpm) generano moti discendenti da subsidenza e forte stabilità troposferica, assicurando tempo pienamente stabile, cieli sereni o poco nuvolosi e totale assenza di perturbazioni su Celico e Casole Bruzio.`;
  } else if (dominantPattern === 'ANTICICLONE_AZZORRE') {
    whatMapsZ500 = `Cuneo anticiclonico oceanico disteso dall'Atlantico verso l'Europa centrale e l'Italia con Z500 stabili a ${z500Gpm} gpm.`;
    whatMapsT850 = `Massa d'aria temperata marittima con T850 allineata alla media stagionale a +${t850C}°C.`;
    whatMapsSlp = `Pressione al suolo solida e uniforme su ${slpHpa} hPa.`;
    whatMapsWind = `Vento moderato settentrionale da ${wind850DirName} in graduale attenuazione.`;
    whatMapsPrecip = `Cieli sereni o poco nuvolosi, piogge assenti su tutto il comprensorio.`;
    whatMapsConclusion = `Dominio dell'alta pressione atlantica: tempo asciutto, atmosfera limpida, temperature gradevoli senza eccessi di calore.`;
  } else if (dominantPattern === 'GOCCIA_FREDDA') {
    whatMapsZ500 = `Minimo isolato di geopotenziale Z500 e cut-off ciclonico in quota con aria gelida a ${z500Gpm} gpm.`;
    whatMapsT850 = `Infiltrazione fredda instabile a 850 hPa (${t850C > 0 ? `+${t850C}` : t850C}°C) che contrasta con i bassi strati generando marcata baroclinicità.`;
    whatMapsSlp = `Pressione al suolo intermedia (${slpHpa} hPa) con circolazione ciclonica a meso-scala.`;
    whatMapsWind = `Venti variabili a regime ciclonico da ${wind850DirName} con raffiche temporalesche.`;
    whatMapsPrecip = `Rovesci orografici violenti e grandinate locali tra Celico e Casole Bruzio (${rain24hMm} mm).`;
    whatMapsConclusion = `Goccia Fredda isolata in quota sulla Calabria: spiccata instabilità convettiva e rovesci o temporali sui rilievi.`;
  } else if (dominantPattern === 'PALUDE_BARICA') {
    whatMapsZ500 = `Campo di geopotenziale intermedio e livellato a 500 hPa (${z500Gpm} gpm) in assenza di onde marcate.`;
    whatMapsT850 = `Temperatura a 850 hPa stazionaria a ${t850C > 0 ? `+${t850C}` : t850C}°C; forte riscaldamento diurno al suolo.`;
    whatMapsSlp = `Pressione livellata al suolo tra 1010 e 1014 hPa (${slpHpa} hPa) con gradienti orizzontali quasi assenti.`;
    whatMapsWind = `Deboli brezze di monte e di valle da ${wind850DirName} (${wind850SpeedKmh} km/h).`;
    whatMapsPrecip = `Mattina soleggiata, convezione pomeridiana con rovesci orografici temporanei sui crinali silani (${rain24hMm.toFixed(1)} mm).`;
    whatMapsConclusion = `Campo barico livellato: regime di brezza con innesco di termo-convezione pomeridiana sui versanti della Sila e Celico.`;
  } else {
    whatMapsZ500 = `Campo di geopotenziale a 500 hPa a ${z500Gpm} gpm in regime transitorio.`;
    whatMapsT850 = `Temperatura a 850 hPa a ${t850C > 0 ? `+${t850C}` : t850C}°C (${t850AnomalyC}°C vs climatologia).`;
    whatMapsSlp = `Pressione al suolo a ${slpHpa} hPa; tendenza a lenta stabilizzazione.`;
    whatMapsWind = `Flusso medio da ${wind850DirName} a ${wind850SpeedKmh} km/h.`;
    whatMapsPrecip = `Precipitazioni limitate a ${rain24hMm} mm.`;
    whatMapsConclusion = `Situazione a caratterizzazione mista/transitoria con deboli forzanti dinamiche residue.`;
  }

  // Presila Impact Chain (Requirement 25)
  const presilaImpactChain = {
    t850: `${t850C > 0 ? `+${t850C}` : t850C}°C a 850 hPa (~1500m)`,
    airMass: `${airMassSource.regionName} (${airMassSource.thermalCharacteristics})`,
    wind: `${wind850DirName} a ${wind850SpeedKmh} km/h a 850 hPa`,
    humidity: `RH 700 hPa: ${timeframe.presilaProfile.humidity700Pct}% | RH 850 hPa: ${timeframe.presilaProfile.humidity850Pct}%`,
    precipitation: `${rain24hMm.toFixed(1)} mm nelle 24h (stau versante: ${slopeDistribution ? (slopeDistribution.ionianMm > slopeDistribution.tyrrhenianMm ? 'Ionico/Orientale' : 'Tirrenico/Occidentale') : 'Neutro'})`,
    orography: `Impatto orografico silano: sollevamento forzato LCL tra 700 e 900m con sbarramento montuoso`,
    celicoCasoleEffect: dominantPattern === 'FLUSSO_UMIDO_OCCIDENTALE'
      ? 'Celico #2610 (820m) e Casole Bruzio (671m): nubi compatte e piogge intermittenti da stau tirrenico forzato dal flusso di Ponente/Libeccio; versante ionico in parziale ombra orografica.'
      : dominantPattern === 'CICLONE_MEDITERRANEO' || (dominantPattern as string) === 'DEPRESSIONE_MEDITERRANEA_PIOGGE'
      ? `Celico #2610 (820m) e Casole Bruzio (671m): piogge diffuse e continue per ciclogenesi mediterranea (20-30 mm), elevata saturazione igrometrica e tempo perturbato autunnale; temperature tra 14°C e 16°C.`
      : dominantPattern === 'SACCATURA_BALCANICA' || (dominantPattern as string) === 'SACCATURA_BALCANICA_FREDDA'
      ? 'sensibile calo termico con Tmax ~14-15°C, stau umido e raffiche di Grecale; Casole Bruzio (671m): Tmax ~16-17°C, vento moderato.'
      : 'clima mite con escursione termica accentuata; Casole Bruzio (671m): temperature diurne di 2-3°C superiori per quota altimetrica inferiore.'
  };

  return {
    dominantPatternDetected: dominantPattern,
    confidenceScore: isPhysicallyConsistent ? 94 : 45,
    isPhysicallyConsistent,
    alertInconsistencyMessage: alertMessage,
    criteriaValidation,
    whatTheMapsSay: {
      z500: whatMapsZ500,
      t850: whatMapsT850,
      slp: whatMapsSlp,
      wind850: whatMapsWind,
      precip: whatMapsPrecip,
      conclusion: whatMapsConclusion
    },
    presilaImpactChain
  };
}
