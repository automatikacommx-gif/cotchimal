import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { Quote, QuoteItem } from '../types';
import { COMMON_CLIENT_PDF_LABEL, isCommonClient } from '../utils/clientUtils';
import {
  formatApparelBreakdownLabel,
  getStructureModeLabel,
} from '../engine/commercialPricingEngine';

const LETTERHEAD_URL = '/papeleria-grupo-chimal.pdf';

// US Letter (612 × 792 pt) — coincide con public/papeleria-grupo-chimal.pdf
const MARGIN_LEFT = 46;
const MARGIN_RIGHT = 46;
const HEADER_TOP_Y = 720; // Esquina superior derecha libre de logo
const FIRST_PAGE_BODY_TOP_Y = 636; // Debajo del logo Grupo Chimal Editores
const NEXT_PAGE_BODY_TOP_Y = 640; // Páginas de continuación
const CONTENT_BOTTOM_Y = 126; // Arriba del QR, Axalta y barra de contacto/redes

const COLOR_GREEN = rgb(22 / 255, 101 / 255, 52 / 255); // #166534
const COLOR_GREEN_SOFT = rgb(240 / 255, 253 / 255, 244 / 255); // #F0FDF4
const COLOR_GREEN_BORDER = rgb(187 / 255, 247 / 255, 208 / 255); // #BBF7D0
const COLOR_DARK = rgb(31 / 255, 41 / 255, 55 / 255); // #1F2937
const COLOR_TEXT = rgb(55 / 255, 65 / 255, 81 / 255); // #374151
const COLOR_MUTED = rgb(107 / 255, 114 / 255, 128 / 255); // #6B7280
const COLOR_BORDER = rgb(209 / 255, 213 / 255, 219 / 255); // #D1D5DB
const COLOR_ROW_DIVIDER = rgb(229 / 255, 231 / 255, 235 / 255); // #E5E7EB
const COLOR_ROW_ALT = rgb(248 / 255, 250 / 255, 249 / 255); // #F8FAF9
const COLOR_WHITE = rgb(1, 1, 1);
const COLOR_AMBER = rgb(146 / 255, 64 / 255, 14 / 255); // #92400E

// Caracteres extra soportados por WinAnsiEncoding además de ASCII (0x20-0x7E) y Latin-1 (0xA0-0xFF)
const WINANSI_EXTRA_CHARS = new Set([
  '€', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', 'Ž',
  '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', 'ž', 'Ÿ',
]);

/**
 * Normaliza texto para que sea 100% compatible con WinAnsiEncoding de StandardFonts en pdf-lib.
 * Conserva acentos en español, ñ, °, ×, ·, m², guiones y comillas tipográficas.
 */
export function sanitizePdfText(input?: string | null): string {
  if (!input) return '';
  const normalized = String(input)
    .replace(/\u00A0/g, ' ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/↑/g, '(+)')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[✓✔]/g, '*')
    .replace(/[\r\t]+/g, ' ');

  let result = '';
  for (const ch of normalized) {
    if (ch === '\n') {
      result += '\n';
      continue;
    }
    const code = ch.charCodeAt(0);
    if (
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      WINANSI_EXTRA_CHARS.has(ch)
    ) {
      result += ch;
    }
  }
  return result.replace(/[ ]{2,}/g, ' ').trim();
}

export function formatCurrency(value: number | string | undefined | null): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `$${safe.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatQuantity(value: number | string | undefined | null): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('es-MX', { maximumFractionDigits: 4 });
}

export function formatDateEsMx(raw?: string | null): string {
  if (!raw) return '—';
  // Evita desfase de zona horaria cuando viene en formato YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return sanitizePdfText(raw);
  return parsed.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Limpia textos técnicos internos (ej. "Motor Comercial Tarifario v4 (IVA_AGREGADO)")
 * para que nunca aparezcan en la cotización entregada al cliente.
 */
export function getCleanObservations(quote: Pick<Quote, 'observations' | 'technical_notes'>): string {
  const defaultTerms =
    'Precios expresados en pesos mexicanos (MXN). Vigencia sujeta a la fecha indicada en esta cotización. ' +
    'Tiempo de entrega por confirmar una vez recibido el anticipo y los archivos aprobados para impresión.';

  const obs = sanitizePdfText(quote.observations);
  if (obs) return obs;

  const tech = sanitizePdfText(quote.technical_notes);
  if (!tech) return defaultTerms;

  const cleaned = tech
    .split('|')
    .map((part) => part.trim())
    .filter(
      (part) =>
        part.length > 0 &&
        !/motor comercial tarifario/i.test(part) &&
        !/\bIVA_(AGREGADO|INCLUIDO)\b/i.test(part)
    )
    .join(' · ')
    .trim();

  return cleaned || defaultTerms;
}

/**
 * Remueve el código interno inicial de un producto (ej. "UV-001 · Lona UV (2×1 m)" -> "Lona UV (2×1 m)")
 * conservando intacto el nombre comercial y sus especificaciones.
 */
export function stripProductCodePrefix(raw?: string | null): string {
  const cleaned = sanitizePdfText(raw);
  if (!cleaned) return '';
  return cleaned.replace(/^[A-Z]{2,6}-\d{2,4}\s*[·\-—:|]\s*/i, '').trim();
}

/**
 * Nombre comercial limpio para la columna DESCRIPCIÓN de la tabla de partidas en PDF y WhatsApp.
 */
export function getCleanItemDescription(raw?: string | null): string {
  return stripProductCodePrefix(raw) || 'Partida sin descripción';
}

/**
 * Devuelve un título comercial limpio para el campo PROYECTO del PDF y WhatsApp.
 * Si el campo viene vacío o contiene texto técnico interno ("Tarifario v4"),
 * genera un título automático a partir de las partidas sin códigos internos.
 */
export function getCleanProjectTitle(
  quote: Pick<Quote, 'project_title' | 'items'>
): string {
  const rawTitle = sanitizePdfText(quote.project_title);
  const isInternalDefault =
    !rawTitle ||
    /tarifario\s*v\d+/i.test(rawTitle) ||
    /motor\s+comercial/i.test(rawTitle);

  if (!isInternalDefault) {
    return rawTitle;
  }

  const items = Array.isArray(quote.items) ? quote.items : [];
  if (items.length === 0) {
    return 'Cotización comercial';
  }

  const firstItemName =
    stripProductCodePrefix(items[0]?.description).split(/\s+\(/)[0].trim() ||
    sanitizePdfText(items[0]?.description) ||
    'Cotización comercial';

  if (items.length === 1) {
    return firstItemName;
  }

  const extraCount = items.length - 1;
  return `${firstItemName} y ${extraCount} partida${extraCount === 1 ? '' : 's'} más`;
}

/**
 * Remueve etiquetas internas (ej. "Tarifario v4", "Precio TARIFARIO") del subtítulo de cada partida.
 */
export function getCleanItemSubtitle(raw?: string | null): string {
  const cleaned = sanitizePdfText(raw);
  if (!cleaned) return '';

  return cleaned
    .split('·')
    .map((part) => part.trim())
    .filter(
      (part) =>
        part.length > 0 &&
        !/^tarifario\s+v\d+/i.test(part) &&
        !/^precio\s+(tarifario|manual|negociado)/i.test(part)
    )
    .join(' · ')
    .trim();
}

/**
 * Construye la línea secundaria limpia de una partida para PDF y WhatsApp,
 * priorizando los desgloses de tallas (playeras), paquete (estructuras) y técnica (promocionales).
 */
export function getQuoteItemDetailLine(item: QuoteItem): string {
  const snap = item.pricing_snapshot;
  const parts: string[] = [];

  if (snap?.apparel_breakdown) {
    const label = formatApparelBreakdownLabel(snap.apparel_breakdown);
    if (label) parts.push(label);
  }
  if (snap?.structure_mode) {
    parts.push(getStructureModeLabel(snap.structure_mode));
  }
  if (snap?.promo_technique) {
    parts.push(String(snap.promo_technique).trim());
  }

  const normalizeForDedupe = (txt: string) =>
    txt
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const titleNorm = normalizeForDedupe(getCleanItemDescription(item.description));

  const cleanedSub = getCleanItemSubtitle(item.substrate_finishing);
  if (cleanedSub) {
    for (const seg of cleanedSub.split('·').map((s) => s.trim())) {
      if (!seg) continue;
      const segNorm = normalizeForDedupe(seg);
      if (!segNorm) continue;
      if (titleNorm && (titleNorm === segNorm || titleNorm.includes(segNorm))) continue;
      if (
        !parts.some((existing) => {
          const exNorm = normalizeForDedupe(existing);
          return exNorm === segNorm || exNorm.includes(segNorm);
        })
      ) {
        parts.push(seg);
      }
    }
  }

  return sanitizePdfText(parts.join(' · '));
}

export function buildPdfFilename(quoteNumber?: string | null): string {
  const safeFolio = sanitizePdfText(quoteNumber || 'SIN-FOLIO')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `Cotizacion_${safeFolio || 'GrupoChimal'}.pdf`;
}

function normalizeMexicoPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `52${digits}`;
  if (digits.length === 12 && digits.startsWith('52')) return digits;
  if (digits.length === 13 && digits.startsWith('521')) return `52${digits.slice(3)}`;
  return digits;
}

/**
 * Construye el enlace https://wa.me/... con mensaje ejecutivo prellenado.
 */
export function buildQuoteWhatsAppUrl(quote: Quote): string {
  const clientName = quote.client?.contact_name?.trim() || quote.client?.business_name?.trim() || '';
  const greeting = clientName ? `Hola ${clientName},` : 'Hola,';
  const folio = quote.quote_number || 'S/F';
  const project = getCleanProjectTitle(quote);
  const currency = quote.currency || 'MXN';
  const validity = formatDateEsMx(quote.valid_until);
  const items = quote.items || [];

  const lines: string[] = [
    `${greeting} te compartimos la cotización de *Grupo Chimal Editores*:`,
    '',
    `*Folio:* ${folio}`,
    `*Proyecto:* ${project}`,
  ];

  if (items.length > 0) {
    lines.push('');
    lines.push('*Resumen de partidas:*');
    const previewItems = items.slice(0, 6);
    for (const item of previewItems) {
      const detailLine = getQuoteItemDetailLine(item);
      const detailSuffix = detailLine ? ` — ${detailLine}` : '';
      lines.push(
        `• ${getCleanItemDescription(item.description)} (${formatQuantity(item.quantity)} ${item.unit})${detailSuffix} — ${formatCurrency(item.subtotal)}`
      );
    }
    if (items.length > previewItems.length) {
      lines.push(`• ... y ${items.length - previewItems.length} partida(s) adicional(es).`);
    }
  }

  const taxNote = quote.tax_mode === 'IVA_INCLUIDO' ? 'IVA incluido' : 'incluye IVA';
  lines.push('');
  lines.push(`*Total:* ${formatCurrency(quote.total)} ${currency} (${taxNote})`);
  lines.push(`*Vigencia:* ${validity}`);
  lines.push('');
  lines.push('Quedamos a tus órdenes para cualquier duda o confirmar tu pedido.');

  const text = encodeURIComponent(lines.join('\n'));
  const phone = normalizeMexicoPhone(quote.client?.phone);
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizePdfText(text);
  if (!safe) return [];

  const paragraphs = safe.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Si una sola palabra/código excede maxWidth, partir por caracteres
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }

    if (current) lines.push(current);
  }

  return lines;
}

function drawRightAligned(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = COLOR_DARK
) {
  const safe = sanitizePdfText(text);
  const w = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: rightX - w, y, size, font, color });
}

function drawCentered(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = COLOR_DARK
) {
  const safe = sanitizePdfText(text);
  const w = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: centerX - w / 2, y, size, font, color });
}

function drawTableHeader(
  page: PDFPage,
  topY: number,
  contentWidth: number,
  cols: {
    descX: number;
    qtyRightX: number;
    unitCenterX: number;
    priceRightX: number;
    subtotalRightX: number;
  },
  fontBold: PDFFont
): number {
  const headerHeight = 23;
  page.drawRectangle({
    x: MARGIN_LEFT,
    y: topY - headerHeight,
    width: contentWidth,
    height: headerHeight,
    color: COLOR_GREEN,
  });

  const textY = topY - 15;
  page.drawText('DESCRIPCIÓN', { x: cols.descX, y: textY, size: 7.5, font: fontBold, color: COLOR_WHITE });
  drawRightAligned(page, 'CANT.', cols.qtyRightX, textY, fontBold, 7.5, COLOR_WHITE);
  drawCentered(page, 'UNIDAD', cols.unitCenterX, textY, fontBold, 7.5, COLOR_WHITE);
  drawRightAligned(page, 'PRECIO UNIT.', cols.priceRightX, textY, fontBold, 7.5, COLOR_WHITE);
  drawRightAligned(page, 'SUBTOTAL', cols.subtotalRightX, textY, fontBold, 7.5, COLOR_WHITE);

  return topY - headerHeight;
}

/**
 * Genera los bytes del PDF oficial montado sobre la hoja membretada `papeleria-grupo-chimal.pdf`.
 * Soporta paginación automática clonando páginas limpias de la plantilla.
 */
export async function generateQuotePdfBytes(
  quote: Quote,
  templateBytes: ArrayBuffer | Uint8Array
): Promise<Uint8Array> {
  const templateDoc = await PDFDocument.load(templateBytes);
  const pdfDoc = await PDFDocument.create();

  pdfDoc.setTitle(sanitizePdfText(`Cotización ${quote.quote_number || ''} - Grupo Chimal Editores`));
  pdfDoc.setAuthor('Grupo Chimal Editores');
  pdfDoc.setSubject(getCleanProjectTitle(quote));
  pdfDoc.setCreator('Grupo Chimal Editores - Cotizador');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const addTemplatePage = async (): Promise<PDFPage> => {
    const [cloned] = await pdfDoc.copyPages(templateDoc, [0]);
    pdfDoc.addPage(cloned);
    return cloned;
  };

  let page = await addTemplatePage();
  const { width: pageWidth } = page.getSize();
  const contentWidth = pageWidth - MARGIN_LEFT - MARGIN_RIGHT;
  const rightEdgeX = pageWidth - MARGIN_RIGHT;

  // Columnas de tabla (suma exacta = 520 pt para carta)
  const descColWidth = Math.max(200, contentWidth - 250);
  const cols = {
    descX: MARGIN_LEFT + 8,
    descWidth: descColWidth - 14,
    qtyRightX: MARGIN_LEFT + descColWidth + 46,
    unitCenterX: MARGIN_LEFT + descColWidth + 78,
    priceRightX: MARGIN_LEFT + descColWidth + 172,
    subtotalRightX: rightEdgeX - 8,
  };

  const currency = sanitizePdfText(quote.currency || 'MXN');
  const folio = sanitizePdfText(quote.quote_number || 'SIN-FOLIO');
  const issueDate = formatDateEsMx(quote.created_at);
  const validUntil = formatDateEsMx(quote.valid_until);

  // ---------------------------------------------------------------------------
  // Encabezado superior derecho (Folio, Fecha, Vigencia, Moneda)
  // ---------------------------------------------------------------------------
  const headerBoxWidth = 224;
  const headerBoxHeight = 76;
  const headerBoxX = rightEdgeX - headerBoxWidth;
  const headerBoxY = HEADER_TOP_Y - headerBoxHeight;

  page.drawRectangle({
    x: headerBoxX,
    y: headerBoxY,
    width: headerBoxWidth,
    height: headerBoxHeight,
    color: COLOR_WHITE,
    opacity: 0.94,
    borderColor: COLOR_GREEN_BORDER,
    borderWidth: 1,
  });
  // Barra superior de acento verde
  page.drawRectangle({
    x: headerBoxX,
    y: HEADER_TOP_Y - 4,
    width: headerBoxWidth,
    height: 4,
    color: COLOR_GREEN,
  });

  page.drawText('COTIZACIÓN', {
    x: headerBoxX + 12,
    y: HEADER_TOP_Y - 22,
    size: 13.5,
    font: fontBold,
    color: COLOR_GREEN,
  });
  drawRightAligned(page, folio, rightEdgeX - 10, HEADER_TOP_Y - 21, fontBold, 10, COLOR_DARK);

  const metaRows: Array<[string, string]> = [
    ['Fecha de emisión:', issueDate],
    ['Vigencia:', validUntil],
    ['Moneda:', currency],
  ];
  let metaY = HEADER_TOP_Y - 38;
  for (const [label, value] of metaRows) {
    page.drawText(label, { x: headerBoxX + 12, y: metaY, size: 7.8, font: fontRegular, color: COLOR_MUTED });
    drawRightAligned(page, value, rightEdgeX - 10, metaY, fontBold, 8, COLOR_DARK);
    metaY -= 12.5;
  }

  let cursorY = FIRST_PAGE_BODY_TOP_Y;

  // ---------------------------------------------------------------------------
  // Bloque de Cliente
  // ---------------------------------------------------------------------------
  const isPublicGeneral = isCommonClient(quote.client);
  const clientName = isPublicGeneral
    ? COMMON_CLIENT_PDF_LABEL
    : sanitizePdfText(quote.client?.business_name || 'Cliente no especificado');
  const clientRfc = sanitizePdfText(quote.client?.rfc || 'N/A');
  const clientContact = sanitizePdfText(quote.client?.contact_name || '—');
  const clientPhone = sanitizePdfText(quote.client?.phone || '—');

  const clientNameLines = wrapText(
    clientName,
    fontBold,
    10.5,
    isPublicGeneral ? contentWidth - 24 : contentWidth - 190
  );
  const clientBoxHeight = isPublicGeneral
    ? 44
    : Math.max(58, 38 + clientNameLines.length * 13);
  const clientBoxY = cursorY - clientBoxHeight;

  page.drawRectangle({
    x: MARGIN_LEFT,
    y: clientBoxY,
    width: contentWidth,
    height: clientBoxHeight,
    color: COLOR_GREEN_SOFT,
    borderColor: COLOR_GREEN_BORDER,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: MARGIN_LEFT,
    y: clientBoxY,
    width: 3.5,
    height: clientBoxHeight,
    color: COLOR_GREEN,
  });

  page.drawText('CLIENTE', {
    x: MARGIN_LEFT + 12,
    y: cursorY - 13,
    size: 7,
    font: fontBold,
    color: COLOR_GREEN,
  });

  let clientNameY = cursorY - (isPublicGeneral ? 29 : 26);
  for (const line of clientNameLines) {
    page.drawText(line, { x: MARGIN_LEFT + 12, y: clientNameY, size: 10.5, font: fontBold, color: COLOR_DARK });
    clientNameY -= 13;
  }

  if (!isPublicGeneral) {
    // Detalles secundarios alineados en fila ordenada
    const rfcY = clientBoxY + 11;
    page.drawText(`RFC: ${clientRfc}`, {
      x: MARGIN_LEFT + 12,
      y: rfcY,
      size: 8,
      font: fontRegular,
      color: COLOR_TEXT,
    });

    // Contacto y teléfono en la columna derecha del bloque de cliente
    const contactColX = MARGIN_LEFT + contentWidth - 170;
    page.drawText('CONTACTO', {
      x: contactColX,
      y: cursorY - 13,
      size: 7,
      font: fontBold,
      color: COLOR_GREEN,
    });
    const contactLine = wrapText(clientContact, fontBold, 8.5, 160)[0] || '—';
    page.drawText(contactLine, {
      x: contactColX,
      y: cursorY - 26,
      size: 8.5,
      font: fontBold,
      color: COLOR_DARK,
    });
    page.drawText(`Tel: ${clientPhone}`, {
      x: contactColX,
      y: rfcY,
      size: 8,
      font: fontRegular,
      color: COLOR_TEXT,
    });
  }

  cursorY = clientBoxY - 16;

  // ---------------------------------------------------------------------------
  // Título del Proyecto
  // ---------------------------------------------------------------------------
  const projectTitle = getCleanProjectTitle(quote);
  const projectLines = wrapText(projectTitle, fontBold, 11, contentWidth);
  page.drawText('PROYECTO', {
    x: MARGIN_LEFT,
    y: cursorY,
    size: 7,
    font: fontBold,
    color: COLOR_GREEN,
  });
  cursorY -= 14;
  for (const line of projectLines) {
    page.drawText(line, {
      x: MARGIN_LEFT,
      y: cursorY,
      size: 11,
      font: fontBold,
      color: COLOR_DARK,
    });
    cursorY -= 14;
  }
  page.drawLine({
    start: { x: MARGIN_LEFT, y: cursorY + 6 },
    end: { x: rightEdgeX, y: cursorY + 6 },
    thickness: 1.2,
    color: COLOR_GREEN,
  });
  cursorY -= 6;

  // ---------------------------------------------------------------------------
  // Helper de salto de página manteniendo la papelería limpia
  // ---------------------------------------------------------------------------
  const startContinuationPage = async (): Promise<number> => {
    page = await addTemplatePage();

    // Mini encabezado en esquina superior derecha
    drawRightAligned(page, `COTIZACIÓN ${folio}`, rightEdgeX, HEADER_TOP_Y - 18, fontBold, 10, COLOR_GREEN);
    drawRightAligned(page, 'Continuación de partidas', rightEdgeX, HEADER_TOP_Y - 31, fontRegular, 8, COLOR_MUTED);

    let y = NEXT_PAGE_BODY_TOP_Y;
    y = drawTableHeader(page, y, contentWidth, cols, fontBold);
    return y;
  };

  // ---------------------------------------------------------------------------
  // Tabla de Partidas
  // ---------------------------------------------------------------------------
  cursorY = drawTableHeader(page, cursorY, contentWidth, cols, fontBold);

  const items = quote.items || [];
  if (items.length === 0) {
    const emptyHeight = 32;
    page.drawRectangle({
      x: MARGIN_LEFT,
      y: cursorY - emptyHeight,
      width: contentWidth,
      height: emptyHeight,
      color: COLOR_ROW_ALT,
      borderColor: COLOR_ROW_DIVIDER,
      borderWidth: 0.5,
    });
    drawCentered(
      page,
      'No hay partidas desglosadas en esta cotización.',
      MARGIN_LEFT + contentWidth / 2,
      cursorY - 19,
      fontRegular,
      8.5,
      COLOR_MUTED
    );
    cursorY -= emptyHeight;
  } else {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const descLines = wrapText(getCleanItemDescription(item.description), fontBold, 8.3, cols.descWidth);
      const subtitle = getQuoteItemDetailLine(item);
      const subLines = subtitle ? wrapText(subtitle, fontRegular, 7.2, cols.descWidth) : [];

      const textLineHeight = 10.6;
      const subLineHeight = 9.2;
      const paddingV = 7;
      const rowHeight = Math.max(
        26,
        paddingV * 2 +
          descLines.length * textLineHeight +
          (subLines.length > 0 ? 2 + subLines.length * subLineHeight : 0)
      );

      // Si no cabe la fila en el área útil, clona una nueva hoja de la papelería
      if (cursorY - rowHeight < CONTENT_BOTTOM_Y) {
        cursorY = await startContinuationPage();
      }

      const rowBottomY = cursorY - rowHeight;

      if (i % 2 === 1) {
        page.drawRectangle({
          x: MARGIN_LEFT,
          y: rowBottomY,
          width: contentWidth,
          height: rowHeight,
          color: COLOR_ROW_ALT,
        });
      }

      let textY = cursorY - paddingV - 7;
      for (const line of descLines) {
        page.drawText(line, {
          x: cols.descX,
          y: textY,
          size: 8.3,
          font: fontBold,
          color: COLOR_DARK,
        });
        textY -= textLineHeight;
      }
      if (subLines.length > 0) {
        textY -= 1.5;
        for (const line of subLines) {
          page.drawText(line, {
            x: cols.descX,
            y: textY,
            size: 7.2,
            font: fontRegular,
            color: COLOR_MUTED,
          });
          textY -= subLineHeight;
        }
      }

      // Valores numéricos alineados con la primera línea de la partida
      const numericY = cursorY - paddingV - 7.5;
      drawRightAligned(page, formatQuantity(item.quantity), cols.qtyRightX, numericY, fontRegular, 8.2, COLOR_TEXT);
      drawCentered(
        page,
        sanitizePdfText(item.unit || 'Pza'),
        cols.unitCenterX,
        numericY,
        fontRegular,
        7.8,
        COLOR_MUTED
      );
      drawRightAligned(page, formatCurrency(item.unit_price), cols.priceRightX, numericY, fontRegular, 8.2, COLOR_TEXT);
      drawRightAligned(page, formatCurrency(item.subtotal), cols.subtotalRightX, numericY, fontBold, 8.4, COLOR_DARK);

      page.drawLine({
        start: { x: MARGIN_LEFT, y: rowBottomY },
        end: { x: rightEdgeX, y: rowBottomY },
        thickness: 0.5,
        color: COLOR_ROW_DIVIDER,
      });

      cursorY = rowBottomY;
    }
  }

  // ---------------------------------------------------------------------------
  // Bloque inferior: Observaciones (izq.) + Totales (der.) — sin dividirse
  // ---------------------------------------------------------------------------
  const taxRateLabel = Number(quote.tax_rate) > 0 ? `${Number(quote.tax_rate)}%` : '16%';
  const isTaxIncluded = quote.tax_mode === 'IVA_INCLUIDO';
  const discountNum = Number(quote.discount_amount || 0);
  const subtotalNum = Number(quote.subtotal || 0);
  const hasDiscount = discountNum > 0;
  const itemsSubtotalSum = items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  const isGlobalDiscountFromItems =
    hasDiscount && !isTaxIncluded && itemsSubtotalSum > subtotalNum + 0.01;
  const discountMetaSnap = items.find(
    (item) => item.pricing_snapshot?.global_discount_mode
  )?.pricing_snapshot;
  const discountLabel =
    discountMetaSnap?.global_discount_mode === 'PERCENT' &&
    Number(discountMetaSnap?.global_discount_percent) > 0
      ? `Descuento (${Number(discountMetaSnap.global_discount_percent)}%):`
      : 'Descuento comercial:';

  const totalsWidth = 210;
  const notesWidth = contentWidth - totalsWidth - 18;
  const observationsText = getCleanObservations(quote);
  const obsLines = wrapText(observationsText, fontRegular, 7.6, notesWidth - 18);

  const totalsRowsCount = isGlobalDiscountFromItems ? 4 : hasDiscount ? 3 : 2;
  const totalsHeight = 16 + totalsRowsCount * 16 + 26;
  const notesHeight = Math.max(totalsHeight, 30 + obsLines.length * 10.5);
  const footerBlockHeight = Math.max(totalsHeight, notesHeight);

  const blockGap = 16;
  if (cursorY - blockGap - footerBlockHeight < CONTENT_BOTTOM_Y) {
    page = await addTemplatePage();
    drawRightAligned(page, `COTIZACIÓN ${folio}`, rightEdgeX, HEADER_TOP_Y - 18, fontBold, 10, COLOR_GREEN);
    drawRightAligned(page, 'Resumen y condiciones', rightEdgeX, HEADER_TOP_Y - 31, fontRegular, 8, COLOR_MUTED);
    cursorY = NEXT_PAGE_BODY_TOP_Y;
  } else {
    cursorY -= blockGap;
  }

  const blockTopY = cursorY;

  // Observaciones / Condiciones comerciales
  const notesBoxY = blockTopY - footerBlockHeight;
  page.drawRectangle({
    x: MARGIN_LEFT,
    y: notesBoxY,
    width: notesWidth,
    height: footerBlockHeight,
    color: COLOR_ROW_ALT,
    borderColor: COLOR_BORDER,
    borderWidth: 0.6,
  });
  page.drawText('OBSERVACIONES Y CONDICIONES COMERCIALES', {
    x: MARGIN_LEFT + 9,
    y: blockTopY - 14,
    size: 6.8,
    font: fontBold,
    color: COLOR_GREEN,
  });
  let obsY = blockTopY - 26;
  for (const line of obsLines) {
    page.drawText(line, {
      x: MARGIN_LEFT + 9,
      y: obsY,
      size: 7.6,
      font: fontRegular,
      color: COLOR_TEXT,
    });
    obsY -= 10.5;
  }

  // Totales
  const totalsX = rightEdgeX - totalsWidth;
  const totalsBoxY = blockTopY - footerBlockHeight;
  page.drawRectangle({
    x: totalsX,
    y: totalsBoxY,
    width: totalsWidth,
    height: footerBlockHeight,
    color: COLOR_WHITE,
    borderColor: COLOR_GREEN_BORDER,
    borderWidth: 0.85,
  });

  let tY = blockTopY - 16;
  page.drawText('Subtotal:', { x: totalsX + 10, y: tY, size: 8.5, font: fontRegular, color: COLOR_TEXT });
  drawRightAligned(
    page,
    formatCurrency(isGlobalDiscountFromItems ? itemsSubtotalSum : subtotalNum),
    rightEdgeX - 10,
    tY,
    fontBold,
    8.6,
    COLOR_DARK
  );
  tY -= 16;

  if (hasDiscount) {
    page.drawText(discountLabel, { x: totalsX + 10, y: tY, size: 8.5, font: fontRegular, color: COLOR_AMBER });
    drawRightAligned(
      page,
      `-${formatCurrency(discountNum)}`,
      rightEdgeX - 10,
      tY,
      fontBold,
      8.6,
      COLOR_AMBER
    );
    tY -= 16;
  }

  if (isGlobalDiscountFromItems) {
    page.drawText('Subtotal neto:', { x: totalsX + 10, y: tY, size: 8.5, font: fontRegular, color: COLOR_TEXT });
    drawRightAligned(page, formatCurrency(subtotalNum), rightEdgeX - 10, tY, fontBold, 8.6, COLOR_DARK);
    tY -= 16;
  }

  const taxLabel = isTaxIncluded ? `IVA incluido (${taxRateLabel}):` : `IVA (${taxRateLabel}):`;
  page.drawText(taxLabel, { x: totalsX + 10, y: tY, size: 8.5, font: fontRegular, color: COLOR_TEXT });
  drawRightAligned(page, formatCurrency(quote.tax_amount), rightEdgeX - 10, tY, fontBold, 8.6, COLOR_DARK);

  // Banda destacada TOTAL MXN al pie de la tarjeta de totales
  const totalBarHeight = 26;
  page.drawRectangle({
    x: totalsX,
    y: totalsBoxY,
    width: totalsWidth,
    height: totalBarHeight,
    color: COLOR_GREEN,
  });
  page.drawText(`TOTAL ${currency}:`, {
    x: totalsX + 10,
    y: totalsBoxY + 9,
    size: 9.2,
    font: fontBold,
    color: COLOR_WHITE,
  });
  drawRightAligned(
    page,
    formatCurrency(quote.total),
    rightEdgeX - 10,
    totalsBoxY + 8.5,
    fontBold,
    11,
    COLOR_WHITE
  );

  // ---------------------------------------------------------------------------
  // Numeración discreta de páginas si hay más de 1 hoja
  // ---------------------------------------------------------------------------
  const pages = pdfDoc.getPages();
  if (pages.length > 1) {
    for (let i = 0; i < pages.length; i++) {
      drawCentered(
        pages[i],
        `Página ${i + 1} de ${pages.length}`,
        pageWidth / 2,
        CONTENT_BOTTOM_Y - 14,
        fontRegular,
        7.5,
        COLOR_MUTED
      );
    }
  }

  return pdfDoc.save();
}

/**
 * Carga la papelería oficial desde `public/papeleria-grupo-chimal.pdf`, genera el PDF
 * y dispara la descarga `Cotizacion_<FOLIO>.pdf` en el navegador.
 */
export async function downloadQuotePdf(quote: Quote): Promise<string> {
  const response = await fetch(LETTERHEAD_URL);
  if (!response.ok) {
    throw new Error('No se pudo cargar la hoja membretada oficial (papeleria-grupo-chimal.pdf).');
  }
  const templateBytes = await response.arrayBuffer();
  const pdfBytes = await generateQuotePdfBytes(quote, templateBytes);

  const filename = buildPdfFilename(quote.quote_number);
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Pequeña espera para asegurar que el navegador inicie la descarga antes de liberar la URL
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
