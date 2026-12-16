import { toPng, toSvg } from 'html-to-image';
import JSZip from 'jszip';

/**
 * Esporta un singolo elemento contenitore grafico in formato PNG ad alta definizione (pixelRatio: 2)
 */
export async function downloadChartAsPng(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element #${elementId} non trovato`);
    return;
  }

  try {
    const dataUrl = await toPng(element, {
      backgroundColor: '#171717',
      pixelRatio: 2,
      cacheBust: true,
      filter: (node) => {
        // Escludi bottoni di download interni al grafico per pulizia immagine
        if (node instanceof HTMLElement && node.classList.contains('no-export')) {
          return false;
        }
        return true;
      }
    });

    const link = document.createElement('a');
    link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error(`Errore durante l'esportazione PNG di ${elementId}:`, error);
  }
}

/**
 * Esporta un singolo grafico in formato vettoriale SVG
 */
export async function downloadChartAsSvg(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element #${elementId} non trovato`);
    return;
  }

  try {
    const svgEl = element.querySelector('svg');
    if (svgEl) {
      const serializer = new XMLSerializer();
      let source = serializer.serializeToString(svgEl);
      if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
        source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const link = document.createElement('a');
      link.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const dataUrl = await toSvg(element, {
      backgroundColor: '#171717',
    });
    const link = document.createElement('a');
    link.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error(`Errore durante l'esportazione SVG di ${elementId}:`, error);
  }
}

/**
 * Cattura e scarica tutti i grafici disponibili in un archivio compresso ZIP
 */
export async function downloadAllChartsAsZip(
  charts: { id: string; name: string; title: string }[],
  zipFilename = 'Grafici_Meteo_Casole_Bruzio_2021_2026.zip',
  onProgress?: (current: number, total: number, chartTitle: string) => void
): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('Grafici_Casole_Bruzio_2021_2026');

  // Aggiungi file README esplicativo nello ZIP
  folder?.file(
    'LEGGIMI_Dataset_Grafici.txt',
    `GRAFICI METEOROLOGICI CASOLE BRUZIO (2021 - 2026)\n` +
    `Stazione Meteorologica Casole Bruzio (Casali del Manco, CS)\n` +
    `Quota: ~650 m s.l.m. - Presila Cosentina - Rete Linea Meteo\n\n` +
    `Questo archivio contiene i grafici esportati ad alta risoluzione (PNG 2x):\n` +
    charts.map(c => `- ${c.name}.png : ${c.title}`).join('\n') +
    `\n\nGenerato automaticamente dall'applicazione Dataset Atmosferico Casole Bruzio.`
  );

  let capturedCount = 0;

  for (let i = 0; i < charts.length; i++) {
    const chart = charts[i];
    if (onProgress) {
      onProgress(i + 1, charts.length, chart.title);
    }

    const el = document.getElementById(chart.id);
    if (!el) {
      console.warn(`Element #${chart.id} non presente nel DOM per export ZIP`);
      continue;
    }

    try {
      const dataUrl = await toPng(el, {
        backgroundColor: '#171717',
        pixelRatio: 2,
        cacheBust: true,
        filter: (node) => {
          if (node instanceof HTMLElement && node.classList.contains('no-export')) {
            return false;
          }
          return true;
        }
      });

      const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      folder?.file(`${chart.name}.png`, base64Data, { base64: true });
      capturedCount++;
    } catch (err) {
      console.error(`Impossibile catturare il grafico ${chart.id}:`, err);
    }
  }

  if (capturedCount === 0) {
    throw new Error('Nessun grafico trovato nella schermata corrente da includere nel file ZIP.');
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = zipFilename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
