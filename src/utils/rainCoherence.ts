export interface CoherentRainMetrics {
  rainMm: number;
  rainProb: number;
  rainProbDisplay: string;
}

/**
 * Garantisce la coerenza fisica tra accumulo di pioggia atteso (mm) su un intervallo
 * e la probabilità massima (%) rilevata nello stesso identico intervallo temporale.
 *
 * Regole:
 * 1. Se la cumulata nel periodo è >= 0.5 mm, la probabilità non può scendere sotto una soglia minima coerente:
 *    - >= 5.0 mm -> almeno 85%
 *    - >= 1.0 mm -> almeno 65%
 *    - >= 0.5 mm -> almeno 40%
 *    (E per 0.2 - 0.4 mm evita probabilità < 15% alzando ad almeno 25%)
 * 2. Se la probabilità massima del periodo è < 15% E la cumulata < 0.2 mm,
 *    azzera la cumulata a 0 mm e usa la dicitura "< 15%" (oppure "0%" se 0).
 */
export function enforceRainCoherence(rawMm: number, rawMaxProb: number): CoherentRainMetrics {
  const safeMm =
    typeof rawMm === 'number' && !isNaN(rawMm)
      ? Math.max(0, Number(rawMm.toFixed(1)))
      : 0;
  const safeProb =
    typeof rawMaxProb === 'number' && !isNaN(rawMaxProb)
      ? Math.max(0, Math.min(100, Math.round(rawMaxProb)))
      : 0;

  if (safeMm >= 0.5) {
    const minFloor = safeMm >= 5.0 ? 85 : safeMm >= 1.0 ? 65 : 40;
    const adjustedProb = Math.max(safeProb, minFloor);
    return {
      rainMm: safeMm,
      rainProb: adjustedProb,
      rainProbDisplay: `${adjustedProb}%`
    };
  }

  if (safeMm >= 0.2) {
    const adjustedProb = Math.max(safeProb, 25);
    return {
      rainMm: safeMm,
      rainProb: adjustedProb,
      rainProbDisplay: `${adjustedProb}%`
    };
  }

  // safeMm < 0.2 mm
  if (safeProb < 15) {
    return {
      rainMm: 0,
      rainProb: safeProb,
      rainProbDisplay: safeProb === 0 ? '0%' : '< 15%'
    };
  }

  return {
    rainMm: safeMm,
    rainProb: safeProb,
    rainProbDisplay: `${safeProb}%`
  };
}
