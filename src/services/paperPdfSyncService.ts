import { roundHalfUp } from '../engine/commercialPricingEngine';
import { LozanoPaper } from './paperCatalogService';

export interface LozanoPriceUpdateCandidate {
  id: string;
  code: string;
  name: string;
  current_price: number;
  new_price: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  source_line: string;
}

export interface PdfExtractSummary {
  pageCount: number;
  filteredText: string;
  totalLines: number;
  keptLines: number;
}

const PAPER_KEYWORD_REGEX =
  /\b(bond|couch[eé]|sulfatad[ao]?|opalina|adhesiv[oa]?|cart[oó]n|eska|caple|kraft|albanene|bristol|autocopiante|millar|pliego|hojas?|pts?|gr?s?|57|61|70|51|87|90|95|66|100)\b/i;
const PRICE_NUMBER_REGEX = /\$?\s*\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\$\s*\d+(?:\.\d{1,2})?|\b\d{3,6}(?:\.\d{1,2})\b/;

/**
 * Filtra y compacta las líneas de texto de una lista de precios de Papelera Lozano
 * para enviar únicamente líneas con nombres de papel, medidas o precios a la Edge Function.
 */
export function filterRelevantLozanoLines(rawText: string, maxChars = 40000): string {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3);

  const seen = new Set<string>();
  const kept: string[] = [];
  let charCount = 0;

  for (const line of rawLines) {
    if (seen.has(line)) continue;
    const isRelevant = PAPER_KEYWORD_REGEX.test(line) || PRICE_NUMBER_REGEX.test(line);
    if (!isRelevant) continue;
    if (charCount + line.length + 1 > maxChars) break;

    seen.add(line);
    kept.push(line);
    charCount += line.length + 1;
  }

  return kept.join('\n');
}

export function calcPriceVariationPct(currentPrice: number, newPrice: number): number {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0 || !Number.isFinite(newPrice)) return 0;
  return roundHalfUp(((newPrice - currentPrice) / currentPrice) * 100, 1);
}

/**
 * Extrae el texto de un PDF localmente en el navegador usando `pdfjs-dist`,
 * agrupando fragmentos por fila visual (coordenada Y) para preservar las tablas de precios.
 */
export async function extractRelevantTextFromPdf(file: File): Promise<PdfExtractSummary> {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    throw new Error('Selecciona un archivo PDF válido de la lista de precios de Papelera Lozano.');
  }

  const [{ GlobalWorkerOptions, getDocument }, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise;
  const pageCount = pdf.numPages;

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Agrupar items por coordenada Y aproximada para reconstruir cada fila de la tabla
    const rows = new Map<number, Array<{ x: number; text: string }>>();
    for (const item of content.items as any[]) {
      const str = typeof item?.str === 'string' ? item.str.trim() : '';
      if (!str) continue;
      const y = Math.round((item?.transform?.[5] ?? 0) / 4);
      const x = Number(item?.transform?.[4] ?? 0);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x, text: str });
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineText = rows
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (lineText) allLines.push(lineText);
    }
  }

  const filteredText = filterRelevantLozanoLines(allLines.join('\n'));
  const keptLines = filteredText ? filteredText.split('\n').length : 0;

  return {
    pageCount,
    filteredText,
    totalLines: allLines.length,
    keptLines,
  };
}

/**
 * Envía el texto filtrado del PDF y el catálogo actual a `parse-quote-request`
 * con `mode: "lozano_prices"` (Gemini Flash Latest + fallback 2.5 Flash Lite).
 */
export async function parseLozanoPricesFromPdfText(params: {
  pdfText: string;
  currentPapers: LozanoPaper[];
}): Promise<LozanoPriceUpdateCandidate[]> {
  const pdfText = params.pdfText.trim();
  if (!pdfText) {
    throw new Error('No se encontró texto con precios o nombres de papel dentro del PDF.');
  }

  const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase no está configurado. Conecta tu proyecto para analizar precios con IA.');
  }

  const compactPapers = params.currentPapers.map((p) => ({
    id: p.id || '',
    code: p.code,
    name: p.name,
    grammage: p.grammage,
    sheet_width_cm: p.sheet_width_cm,
    sheet_height_cm: p.sheet_height_cm,
    price_per_millar: p.price_per_millar,
  }));

  const { data, error } = await supabase.functions.invoke('parse-quote-request', {
    body: {
      mode: 'lozano_prices',
      pdfText,
      currentPapers: compactPapers,
    },
  });

  if (error) {
    throw new Error(
      error.message || 'No se pudo invocar la Edge Function parse-quote-request en modo lozano_prices.'
    );
  }
  if (data?.error) {
    throw new Error(String(data.error));
  }

  return Array.isArray(data?.updates) ? data.updates : [];
}
