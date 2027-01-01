import {
  roundHalfUp,
  SPECIAL_PRODUCT,
  SPECIAL_PRODUCT_CODE,
} from '../engine/commercialPricingEngine';
import { BillingUnit, CatalogProduct } from '../types/catalog';
import type { PreloadedQuoteLine } from '../components/SignageVinylCalculator';

export const SPECIAL_FALLBACK_WARNING =
  'Sin SKU en tarifario: se cargará como Trabajo Especial para ingresar precio manual';

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const AI_OVERLOADED_ERROR_CODE = 'AI_OVERLOADED';
export const AI_OVERLOADED_USER_MESSAGE =
  'Servicio de IA con alta demanda temporal. Intenta de nuevo en unos segundos.';

export class AiOverloadedError extends Error {
  readonly code = AI_OVERLOADED_ERROR_CODE;
  constructor(message = AI_OVERLOADED_USER_MESSAGE) {
    super(message);
    this.name = 'AiOverloadedError';
  }
}

export function isAiOverloadedError(err: unknown): boolean {
  if (err instanceof AiOverloadedError) return true;
  if (err && typeof err === 'object' && (err as { code?: unknown }).code === AI_OVERLOADED_ERROR_CODE) {
    return true;
  }
  return false;
}

/**
 * Inspecciona la respuesta `{ data, error }` de `supabase.functions.invoke`
 * evitando exponer mensajes técnicos como "non-2xx status code" o "Verifica que esté desplegada".
 */
export function resolveAiFunctionError(data: any, error: any): Error | null {
  if (data?.ok === false && data?.errorCode === AI_OVERLOADED_ERROR_CODE) {
    return new AiOverloadedError(AI_OVERLOADED_USER_MESSAGE);
  }
  if (data?.error) {
    const rawDataMsg = String(data.error);
    if (/503|429|saturad|overloaded|alta demanda|high demand|rate limit/i.test(rawDataMsg)) {
      return new AiOverloadedError(AI_OVERLOADED_USER_MESSAGE);
    }
    return new Error(rawDataMsg);
  }
  if (!error) return null;

  const errMsg = typeof error?.message === 'string' ? error.message : '';
  const status = error?.context?.status;
  if (
    status === 503 ||
    status === 429 ||
    /503|429|non-2xx|saturad|overloaded|alta demanda|high demand|rate limit/i.test(errMsg)
  ) {
    return new AiOverloadedError(AI_OVERLOADED_USER_MESSAGE);
  }
  if (/failed to fetch|network|fetch failed|not found|404/i.test(errMsg)) {
    return new Error(
      'No se pudo conectar con el servicio de IA en este momento. Intenta de nuevo en unos segundos.'
    );
  }
  return new Error('Ocurrió un problema al analizar la solicitud con IA. Intenta de nuevo.');
}

export async function extractEdgeInvokeError(data: any, error: any): Promise<Error | null> {
  if (error?.context && typeof error.context.clone === 'function') {
    try {
      const payload = await error.context.clone().json();
      if (payload?.errorCode === AI_OVERLOADED_ERROR_CODE || payload?.error) {
        return resolveAiFunctionError(payload, error);
      }
    } catch {
      // Ignorar si el cuerpo no es JSON legible
    }
  }
  return resolveAiFunctionError(data, error);
}

export const SUPPORTED_IMPORT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export interface ImportedClientHint {
  name?: string;
  phone?: string;
  email?: string;
  rfc?: string;
}

export interface ImportedQuoteItem {
  matched_code: string | null;
  raw_description: string;
  quantity: number;
  width_m: number | null;
  height_m: number | null;
  use_nesting: boolean;
  notes: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  warning?: string | null;
}

export interface ParsedQuoteRequest {
  project_title: string;
  client_hint?: ImportedClientHint;
  items: ImportedQuoteItem[];
}

export interface CatalogSummaryItem {
  code: string;
  name: string;
  billing_unit: string;
  category: string;
}

export function buildCatalogSummary(products: CatalogProduct[]): CatalogSummaryItem[] {
  return products.map((p) => {
    const formatLabel =
      typeof p.metadata?.format_label === 'string' ? p.metadata.format_label.trim() : '';
    const displayName =
      formatLabel && !p.name.toLowerCase().includes(formatLabel.toLowerCase())
        ? `${p.name} (${formatLabel})`
        : p.name;
    return {
      code: p.code,
      name: displayName,
      billing_unit: p.billing_unit,
      category: p.category,
    };
  });
}

function resolveMimeType(file: File): string {
  const raw = (file.type || '').trim().toLowerCase();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (SUPPORTED_IMPORT_MIME_TYPES.has(raw)) return raw;

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return raw;
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('El archivo excede el tamaño máximo de 10 MB.');
  }

  const mimeType = resolveMimeType(file);
  if (!SUPPORTED_IMPORT_MIME_TYPES.has(mimeType)) {
    throw new Error('Formato no soportado. Sube un archivo PDF, PNG, JPG o WEBP.');
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });

  return { base64, mimeType };
}

/**
 * Envía el texto de WhatsApp y/o archivo PDF/imagen a la Supabase Edge Function
 * `parse-quote-request` (Gemini 2.5 Flash en servidor).
 */
export async function parseQuoteRequest(params: {
  text?: string;
  file?: File | null;
  catalog: CatalogProduct[];
}): Promise<ParsedQuoteRequest> {
  const text = (params.text || '').trim();
  const file = params.file || null;

  if (!text && !file) {
    throw new Error('Pega un mensaje de WhatsApp o sube un PDF/imagen para analizar.');
  }

  const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase no está configurado. Conecta tu proyecto para usar el importador inteligente con Gemini Flash.'
    );
  }

  let fileBase64: string | undefined;
  let mimeType: string | undefined;
  if (file) {
    const encoded = await fileToBase64(file);
    fileBase64 = encoded.base64;
    mimeType = encoded.mimeType;
  }

  const catalogSummary = buildCatalogSummary(params.catalog);

  const { data, error } = await supabase.functions.invoke('parse-quote-request', {
    body: {
      text: text || undefined,
      fileBase64,
      mimeType,
      catalogSummary,
    },
  });

  const fnError = await extractEdgeInvokeError(data, error);
  if (fnError) {
    throw fnError;
  }

  return {
    project_title:
      typeof data?.project_title === 'string' && data.project_title.trim()
        ? data.project_title.trim()
        : 'Cotización importada',
    client_hint: data?.client_hint,
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

function normalizeComparable(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Construye una nota limpia y sin duplicados al importar una partida desde IA:
 * - Elimina repeticiones entre `notes`, `raw_description` y el nombre del producto del catálogo.
 * - Si el cliente pidió un gramaje distinto al estándar del producto (ej. 130g vs Couché 150g),
 *   genera una nota explícita de sustitución en lugar de dejar el dato contradictorio.
 */
export function buildCleanImportedNotes(
  item: Pick<ImportedQuoteItem, 'notes' | 'raw_description'>,
  product: Pick<CatalogProduct, 'name' | 'metadata'>
): string {
  const productName = (product.name || '').trim();
  const productNorm = normalizeComparable(productName);
  const combinedSource = [item.notes || '', item.raw_description || ''].join(' ');

  // Detectar sustitución de gramaje (ej. cliente pide 130 g y catálogo es Couché 150g)
  const paperBase =
    typeof product.metadata?.paper_base === 'string' && product.metadata.paper_base.trim()
      ? product.metadata.paper_base.trim()
      : '';
  const catalogGramMatch = (paperBase || productName).match(/(\d{2,3})\s*g(?:r?s?)?\b/i);
  const catalogGram = catalogGramMatch ? Number(catalogGramMatch[1]) : null;
  const standardLabel = paperBase || (catalogGramMatch ? `${catalogGramMatch[1]}g` : '');

  let substitutionNote = '';
  let requestedGram: number | null = null;
  if (catalogGram) {
    const gramMatches = Array.from(combinedSource.matchAll(/(\d{2,3})\s*g(?:r?s?)?\b/gi));
    for (const m of gramMatches) {
      const g = Number(m[1]);
      if (Number.isFinite(g) && g >= 60 && g <= 450 && g !== catalogGram) {
        requestedGram = g;
        substitutionNote = `Nota: Cotizado en estándar ${standardLabel} (cliente solicitó ${g}g)`;
        break;
      }
    }
  }

  // Candidatos priorizando `notes` (especificaciones) y luego segmentos útiles de `raw_description`
  const rawSegments = [
    ...(item.notes || '').split(/[·|;]+/),
    ...(item.raw_description || '').split(/[·|;]+/),
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const kept: string[] = [];
  const seenNorms = new Set<string>();

  const isRedundantWithText = (segNorm: string, otherNorm: string): boolean => {
    if (!segNorm || !otherNorm) return false;
    if (segNorm === otherNorm) return true;
    if (otherNorm.includes(segNorm)) return true;
    // Equivalencia común: "frente y vuelta" / "4x4" cuando el producto ya es 4x4
    if (
      /frente y vuelta/.test(segNorm) &&
      /(4x4|4 x 4)/.test(otherNorm) &&
      segNorm.replace(/frente y vuelta|a color|4x4|4 x 4|impresion|doble cara/g, '').trim() === ''
    ) {
      return true;
    }
    if (
      /^(4x4|4x1|4x0|frente)$/.test(segNorm) &&
      otherNorm.includes(segNorm)
    ) {
      return true;
    }
    return false;
  };

  for (const seg of rawSegments) {
    const segNorm = normalizeComparable(seg);
    if (!segNorm) continue;

    // Omitir si contradice el gramaje ya explicado en substitutionNote
    if (requestedGram && new RegExp(`\\b${requestedGram}\\s*g(?:r?s?)?\\b`, 'i').test(seg)) {
      const strippedGram = seg
        .replace(new RegExp(`\\b${requestedGram}\\s*g(?:r?s?)?\\b`, 'gi'), '')
        .replace(/\b(couch[eé]|bond|opalina|papel)\b/gi, '')
        .replace(/[\s,()\-–—]+/g, ' ')
        .trim();
      const strippedNorm = normalizeComparable(strippedGram);
      if (!strippedNorm || isRedundantWithText(strippedNorm, productNorm)) {
        continue;
      }
      // Si tenía otro texto útil además del gramaje sustituido, conservar solo la parte no redundante
      if (!seenNorms.has(strippedNorm) && !kept.some((k) => isRedundantWithText(strippedNorm, normalizeComparable(k)))) {
        seenNorms.add(strippedNorm);
        kept.push(strippedGram);
      }
      continue;
    }

    if (isRedundantWithText(segNorm, productNorm)) continue;
    if (seenNorms.has(segNorm)) continue;
    if (kept.some((k) => isRedundantWithText(segNorm, normalizeComparable(k)))) continue;

    // Si este segmento contiene y amplía uno anterior más corto, reemplazarlo
    const shorterIdx = kept.findIndex((k) => {
      const kn = normalizeComparable(k);
      return kn && segNorm.includes(kn);
    });
    if (shorterIdx !== -1) {
      seenNorms.add(segNorm);
      kept[shorterIdx] = seg;
      continue;
    }

    seenNorms.add(segNorm);
    kept.push(seg);
  }

  if (substitutionNote) {
    kept.unshift(substitutionNote);
  }

  return kept.join(' · ').trim();
}

export function buildSpecialImportedNotes(
  item: Pick<ImportedQuoteItem, 'notes' | 'raw_description'>
): string {
  const raw = (item.raw_description || '').trim();
  const extra = (item.notes || '').trim();
  if (!raw) return extra;
  if (!extra) return raw;
  const rawNorm = normalizeComparable(raw);
  const extraNorm = normalizeComparable(extra);
  if (!extraNorm || rawNorm.includes(extraNorm)) return raw;
  if (extraNorm.includes(rawNorm)) return extra;
  return `${raw} · ${extra}`;
}

export function inferSpecialBillingUnit(
  item: Pick<ImportedQuoteItem, 'raw_description' | 'notes'>
): BillingUnit {
  const combined = `${item.raw_description || ''} ${item.notes || ''}`.toLowerCase();
  if (/\bmillar(es)?\b/.test(combined)) return 'thousand';
  if (/\b(m2|m²|metro(s)?\s+cuadrado(s)?)\b/.test(combined)) return 'm2';
  if (/\b(juego(s)?|kit(s)?|set(s)?|paquete(s)?)\b/.test(combined)) return 'lot';
  return 'piece';
}

/**
 * Normaliza los resultados de IA para la tabla de vista previa:
 * cualquier partida sin SKU válido en el Tarifario v4 se asigna automáticamente
 * a `ESP-000` (Trabajo Especial) y queda marcada (`selected: true`) con aviso ámbar.
 */
export function normalizeImportedItemsForPreview(
  items: ImportedQuoteItem[],
  catalog: CatalogProduct[]
): Array<ImportedQuoteItem & { selected: boolean }> {
  const validCodes = new Set(catalog.map((p) => p.code.trim().toUpperCase()));
  validCodes.add(SPECIAL_PRODUCT_CODE);

  return items.map((item) => {
    const rawCode = item.matched_code?.trim().toUpperCase() || '';
    const isMatched = Boolean(rawCode) && validCodes.has(rawCode);

    if (!isMatched || rawCode === SPECIAL_PRODUCT_CODE) {
      const existingWarn = item.warning?.trim() || '';
      const warning = existingWarn
        ? existingWarn.includes(SPECIAL_FALLBACK_WARNING)
          ? existingWarn
          : `${existingWarn} · ${SPECIAL_FALLBACK_WARNING}`
        : SPECIAL_FALLBACK_WARNING;
      return {
        ...item,
        matched_code: SPECIAL_PRODUCT_CODE,
        confidence: item.confidence || 'LOW',
        warning,
        selected: true,
      };
    }

    return {
      ...item,
      matched_code: rawCode,
      selected: true,
    };
  });
}

/**
 * Convierte las partidas aprobadas del modal de importación en `PreloadedQuoteLine[]`
 * listas para precargarse en `CommercialQuoteBuilder.tsx` (incluyendo modo acomodo y ESP-000).
 */
export function mapImportedItemsToPreloadedLines(
  items: ImportedQuoteItem[],
  catalog: CatalogProduct[]
): PreloadedQuoteLine[] {
  const catalogMap = new Map(catalog.map((p) => [p.code.toUpperCase(), p]));
  catalogMap.set(SPECIAL_PRODUCT_CODE, SPECIAL_PRODUCT);
  const result: PreloadedQuoteLine[] = [];

  for (const item of items) {
    const code = item.matched_code?.trim().toUpperCase();
    if (!code) continue;
    const product = catalogMap.get(code);
    if (!product) continue;

    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;

    if (code === SPECIAL_PRODUCT_CODE) {
      const inferredUnit = inferSpecialBillingUnit(item);
      const widthM = item.width_m && item.width_m > 0 ? item.width_m : null;
      const heightM = item.height_m && item.height_m > 0 ? item.height_m : null;
      result.push({
        productCode: SPECIAL_PRODUCT_CODE,
        quantity: qty,
        width: inferredUnit === 'm2' && widthM ? widthM : undefined,
        height: inferredUnit === 'm2' && heightM ? heightM : undefined,
        dimensionUnit: inferredUnit === 'm2' ? 'm' : undefined,
        specialBillingUnit: inferredUnit,
        useOverridePrice: true,
        overrideUnitPrice: 0,
        priceSource: 'MANUAL',
        useNesting: false,
        notes: buildSpecialImportedNotes(item),
      });
      continue;
    }

    const widthM = item.width_m && item.width_m > 0 ? item.width_m : null;
    const heightM = item.height_m && item.height_m > 0 ? item.height_m : null;
    const notes = buildCleanImportedNotes(item, product);

    const canNest =
      product.billing_unit === 'm2' ||
      product.billing_unit === 'ml' ||
      product.billing_unit === 'sheet';

    if (item.use_nesting && canNest && widthM && heightM) {
      result.push({
        productCode: product.code,
        quantity: 1,
        useNesting: true,
        nestingPieceWidth: roundHalfUp(widthM * 100, 2),
        nestingPieceHeight: roundHalfUp(heightM * 100, 2),
        nestingUnit: 'cm',
        nestingQuantity: Math.max(1, Math.round(qty)),
        rollWidthM: product.nominal_width_m || product.metadata?.roll_width_m || 1.5,
        notes,
      });
      continue;
    }

    if (product.billing_unit === 'm2' && widthM && heightM) {
      result.push({
        productCode: product.code,
        quantity: qty,
        width: widthM,
        height: heightM,
        dimensionUnit: 'm',
        notes,
      });
      continue;
    }

    if (product.billing_unit === 'ml' && (widthM || heightM)) {
      result.push({
        productCode: product.code,
        quantity: qty,
        linearLength: Math.max(widthM || 0, heightM || 0),
        linearMode: 'FRACTIONAL',
        notes,
      });
      continue;
    }

    result.push({
      productCode: product.code,
      quantity: qty,
      notes,
    });
  }

  return result;
}
