import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { roundHalfUp } from '../engine/commercialPricingEngine';
import { SIGNAGE_PALETTE } from '../engine/signageVinylEngine';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_SCAN_DIMENSION_PX = 400;
const MIN_PRESENCE_PCT = 1.5;

export interface DetectedVinylColor {
  name: string;
  hex: string;
  percentage: number;
  isDominant: boolean;
}

export interface ColorScanResult {
  previewDataUrl: string;
  pageCount: number;
  pageNumber: number;
  colors: DetectedVinylColor[];
  analyzedPixels: number;
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

interface HslTuple {
  h: number;
  s: number;
  l: number;
}

const hexToRgb = (hex: string): RgbTuple => {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
};

const rgbToHsl = (r: number, g: number, b: number): HslTuple => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  h *= 60;
  return { h, s, l };
};

const PALETTE_ENTRIES = SIGNAGE_PALETTE.map((entry) => {
  const rgb = hexToRgb(entry.hex);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return {
    ...entry,
    rgb,
    hsl,
    isNeutral: entry.name === 'Negro' || entry.name === 'Blanco' || entry.name === 'Gris',
  };
});

const hueDistance = (h1: number, h2: number): number => {
  const diff = Math.abs(h1 - h2);
  return Math.min(diff, 360 - diff);
};

/**
 * Clasifica un píxel RGB dentro de la paleta estándar de vinil de señalización
 * combinando neutralidad HSL y distancia ponderada RGB/HSL para evitar falsos
 * negativos en tonos amarillos, naranjas o verdes saturados.
 */
function classifyPixelToPaletteIndex(r: number, g: number, b: number): number {
  const hsl = rgbToHsl(r, g, b);

  // Tonos claramente neutros (Negro, Blanco, Gris)
  if (hsl.l <= 0.16) {
    return PALETTE_ENTRIES.findIndex((p) => p.name === 'Negro');
  }
  if (hsl.l >= 0.88 && hsl.s < 0.25) {
    return PALETTE_ENTRIES.findIndex((p) => p.name === 'Blanco');
  }
  if (hsl.s < 0.18) {
    if (hsl.l < 0.28) return PALETTE_ENTRIES.findIndex((p) => p.name === 'Negro');
    if (hsl.l > 0.82) return PALETTE_ENTRIES.findIndex((p) => p.name === 'Blanco');
    return PALETTE_ENTRIES.findIndex((p) => p.name === 'Gris');
  }

  // Tonos cromáticos: priorizar cercanía de matiz + distancia RGB ponderada
  let bestIndex = 0;
  let bestScore = Infinity;

  for (let i = 0; i < PALETTE_ENTRIES.length; i++) {
    const entry = PALETTE_ENTRIES[i];
    if (entry.isNeutral) continue;

    const hDist = hueDistance(hsl.h, entry.hsl.h);
    const dr = r - entry.rgb.r;
    const dg = g - entry.rgb.g;
    const db = b - entry.rgb.b;
    const rgbDist = Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);
    const score = hDist * 2.2 + rgbDist * 0.5;

    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function analyzeCanvasColors(canvas: HTMLCanvasElement): {
  colors: DetectedVinylColor[];
  analyzedPixels: number;
} {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo obtener el contexto 2D del lienzo.');
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const counts = new Array<number>(PALETTE_ENTRIES.length).fill(0);
  let visiblePixels = 0;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 128) continue;

    const idx = classifyPixelToPaletteIndex(data[i], data[i + 1], data[i + 2]);
    if (idx >= 0) {
      counts[idx] += 1;
      visiblePixels += 1;
    }
  }

  if (visiblePixels === 0) {
    return { colors: [], analyzedPixels: 0 };
  }

  // Descarta ruido / antialiasing (< 1.5%)
  const significant = PALETTE_ENTRIES.map((entry, idx) => ({
    name: entry.name,
    hex: entry.hex,
    rawPct: (counts[idx] / visiblePixels) * 100,
  }))
    .filter((item) => item.rawPct >= MIN_PRESENCE_PCT)
    .sort((a, b) => b.rawPct - a.rawPct);

  const totalSignificant = significant.reduce((sum, item) => sum + item.rawPct, 0);
  if (totalSignificant <= 0) {
    return { colors: [], analyzedPixels: visiblePixels };
  }

  // Normaliza porcentajes para que sumen exactamente 100.0%
  const normalized = significant.map((item) => ({
    name: item.name,
    hex: item.hex,
    percentage: roundHalfUp((item.rawPct / totalSignificant) * 100, 1),
  }));

  const sumPct = roundHalfUp(
    normalized.reduce((sum, item) => sum + item.percentage, 0),
    1
  );
  const diff = roundHalfUp(100 - sumPct, 1);
  if (normalized.length > 0 && Math.abs(diff) > 0) {
    normalized[0].percentage = roundHalfUp(Math.max(0, normalized[0].percentage + diff), 1);
  }

  return {
    colors: normalized.map((item, idx) => ({
      ...item,
      isDominant: idx === 0,
    })),
    analyzedPixels: visiblePixels,
  };
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

async function renderPdfPageToCanvas(
  file: File,
  pageNumber: number
): Promise<{ canvas: HTMLCanvasElement; pageCount: number; pageNumber: number }> {
  const buffer = await file.arrayBuffer();
  const loadingTask = getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const targetPage = Math.min(Math.max(1, pageNumber), pageCount);
  const page = await pdf.getPage(targetPage);

  const baseViewport = page.getViewport({ scale: 1 });
  const maxSide = Math.max(baseViewport.width, baseViewport.height);
  const scale = maxSide > 0 ? MAX_SCAN_DIMENSION_PX / maxSide : 1;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el renderizador del PDF.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  return { canvas, pageCount, pageNumber: targetPage };
}

async function renderImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      el.src = objectUrl;
    });

    const maxSide = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const scale = maxSide > MAX_SCAN_DIMENSION_PX ? MAX_SCAN_DIMENSION_PX / maxSide : 1;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo de análisis de imagen.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Analiza localmente un archivo PDF, PNG o JPG y devuelve la vista previa en dataURL
 * junto con los porcentajes de colores estándar de vinil de señalización.
 */
export async function scanSignageColors(
  file: File,
  pageNumber = 1
): Promise<ColorScanResult> {
  if (isPdfFile(file)) {
    const { canvas, pageCount, pageNumber: resolvedPage } = await renderPdfPageToCanvas(
      file,
      pageNumber
    );
    const { colors, analyzedPixels } = analyzeCanvasColors(canvas);
    return {
      previewDataUrl: canvas.toDataURL('image/png'),
      pageCount,
      pageNumber: resolvedPage,
      colors,
      analyzedPixels,
    };
  }

  if (/^image\/(png|jpeg|jpg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name)) {
    const canvas = await renderImageToCanvas(file);
    const { colors, analyzedPixels } = analyzeCanvasColors(canvas);
    return {
      previewDataUrl: canvas.toDataURL('image/png'),
      pageCount: 1,
      pageNumber: 1,
      colors,
      analyzedPixels,
    };
  }

  throw new Error('Formato no soportado. Sube un archivo PDF, PNG o JPG.');
}
