import { roundHalfUp } from './commercialPricingEngine';
import { calculateRollNesting } from './nestingEngine';

export interface RollImpositionInput {
  /** Ancho nominal total del rollo en cm (ej. 61, 122, 152). */
  rollWidthCm: number;
  /** Margen de rodillos / pinzas por lado en cm (default 2 cm -> 4 cm totales). */
  rollerMarginCm?: number;
  /** Ancho de la pieza en cm. */
  pieceWidthCm: number;
  /** Alto de la pieza en cm. */
  pieceHeightCm: number;
  /** Cantidad total de piezas a acomodar. */
  quantity: number;
  /** Calle / separación entre piezas para depilado en cm (default 0.5 cm). */
  gapCm?: number;
  /** Avance / merma de arrastre (inicio + fin) en cm (default 10 cm). */
  leadTrimCm?: number;
  /** Porcentaje adicional de merma (default 0). */
  wastePct?: number;
  /** Compara normal vs rotada 90° y elige menos metros lineales (default true). */
  allowRotation?: boolean;
  /** Incluye cálculo equivalente de Papel Transfer (default false). */
  includeTransfer?: boolean;
  /** Marca depilado complejo para las notas de la partida (default false). */
  complexWeeding?: boolean;
}

export interface RollImpositionSuccess {
  ok: true;
  rollWidthCm: number;
  rollWidthM: number;
  rollerMarginCm: number;
  usableWidthCm: number;
  usableWidthM: number;
  pieceWidthCm: number;
  pieceHeightCm: number;
  /** Ancho efectivo orientado a lo ancho del rollo (cm). */
  orientedWidthCm: number;
  /** Alto efectivo orientado a lo largo del rollo (cm). */
  orientedHeightCm: number;
  quantity: number;
  gapCm: number;
  leadTrimCm: number;
  wastePct: number;
  rotated: boolean;
  piecesPerRow: number;
  totalRows: number;
  /** Largo neto de la retícula sin avance ni merma adicional (m). */
  netLengthM: number;
  /** Metros lineales totales exactos incluyendo avance y % merma (m). */
  totalLengthExactM: number;
  /** Referencia comercial redondeada hacia arriba a múltiplos de 0.5 ml. */
  commercialHalfMl: number;
  /** Referencia comercial redondeada hacia arriba a múltiplos de 1 ml. */
  commercialFullMl: number;
  /** Metros cuadrados totales cobrables (ancho_rollo_m × totalLengthExactM). */
  totalAreaM2: number;
  /** % de aprovechamiento respecto al ancho útil del rollo (considerando largo neto). */
  usableEfficiencyPct: number;
  /** % de aprovechamiento respecto al área nominal total cobrable. */
  nominalEfficiencyPct: number;
  /** Metros lineales perdidos frente a la orientación alternativa (si rotation ayudó). */
  savedLengthM: number;
  includeTransfer: boolean;
  transferLengthM: number;
  transferAreaM2: number;
  complexWeeding: boolean;
}

export interface RollImpositionError {
  ok: false;
  error: string;
}

export type RollImpositionResult = RollImpositionSuccess | RollImpositionError;

const EPS = 1e-9;

function roundUpToStep(value: number, step: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return roundHalfUp(Math.ceil(value / step - EPS) * step, 2);
}

/**
 * Calcula la imposición continua en rollo (vinil de recorte / gran formato)
 * reutilizando `calculateRollNesting` con márgenes de rodillos, avance y % merma.
 */
export function calculateRollImposition(input: RollImpositionInput): RollImpositionResult {
  const rollWidthCm = Number(input.rollWidthCm);
  const rollerMarginCm = input.rollerMarginCm ?? 2;
  const pieceWidthCm = Number(input.pieceWidthCm);
  const pieceHeightCm = Number(input.pieceHeightCm);
  const quantity = Number(input.quantity);
  const gapCm = input.gapCm ?? 0.5;
  const leadTrimCm = input.leadTrimCm ?? 10;
  const wastePct = input.wastePct ?? 0;
  const allowRotation = input.allowRotation ?? true;
  const includeTransfer = Boolean(input.includeTransfer);
  const complexWeeding = Boolean(input.complexWeeding);

  if (!Number.isFinite(rollWidthCm) || rollWidthCm <= 0) {
    return { ok: false, error: 'El ancho del rollo debe ser mayor a 0 cm.' };
  }
  if (!Number.isFinite(rollerMarginCm) || rollerMarginCm < 0) {
    return { ok: false, error: 'El margen de rodillos no puede ser negativo.' };
  }
  const usableWidthCm = roundHalfUp(rollWidthCm - rollerMarginCm * 2, 2);
  if (usableWidthCm <= 0) {
    return {
      ok: false,
      error: 'El margen de rodillos es demasiado grande; no queda ancho útil en el rollo.',
    };
  }
  if (!Number.isFinite(pieceWidthCm) || pieceWidthCm <= 0 || !Number.isFinite(pieceHeightCm) || pieceHeightCm <= 0) {
    return { ok: false, error: 'Ancho y alto de la pieza deben ser mayores a 0 cm.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: 'La cantidad de piezas debe ser mayor a 0.' };
  }
  if (!Number.isFinite(gapCm) || gapCm < 0) {
    return { ok: false, error: 'La separación para depilar no puede ser negativa.' };
  }
  if (!Number.isFinite(leadTrimCm) || leadTrimCm < 0) {
    return { ok: false, error: 'El avance de arrastre no puede ser negativo.' };
  }
  if (!Number.isFinite(wastePct) || wastePct < 0) {
    return { ok: false, error: 'El porcentaje de merma no puede ser negativo.' };
  }

  const rollWidthM = rollWidthCm / 100;
  const usableWidthM = usableWidthCm / 100;
  const pieceWidthM = pieceWidthCm / 100;
  const pieceHeightM = pieceHeightCm / 100;
  const gapM = gapCm / 100;

  const nesting = calculateRollNesting({
    rollNominalWidthM: rollWidthM,
    rollUsableWidthM: usableWidthM,
    shape: 'RECTANGULAR',
    pieceWidthM,
    pieceHeightM,
    gapM,
    quantity: Math.ceil(quantity),
    allowRotation,
  });

  if (nesting.ok === false) {
    return {
      ok: false,
      error:
        'error' in nesting
          ? nesting.error
          : 'La pieza excede el ancho útil del rollo en las orientaciones permitidas.',
    };
  }

  // Comparar con la orientación alternativa para reportar ahorro real cuando hay rotación
  let savedLengthM = 0;
  if (allowRotation && Math.abs(pieceWidthCm - pieceHeightCm) > EPS) {
    const alt = calculateRollNesting({
      rollNominalWidthM: rollWidthM,
      rollUsableWidthM: usableWidthM,
      shape: 'RECTANGULAR',
      pieceWidthM: nesting.rotated ? pieceWidthM : pieceHeightM,
      pieceHeightM: nesting.rotated ? pieceHeightM : pieceWidthM,
      gapM,
      quantity: Math.ceil(quantity),
      allowRotation: false,
    });
    if (alt.ok === true && alt.lengthM > nesting.lengthM) {
      savedLengthM = roundHalfUp(alt.lengthM - nesting.lengthM, 2);
    }
  }

  const orientedWidthCm = nesting.rotated ? pieceHeightCm : pieceWidthCm;
  const orientedHeightCm = nesting.rotated ? pieceWidthCm : pieceHeightCm;

  const netLengthM = roundHalfUp(nesting.lengthM, 4);
  const rawTotalLengthM = (netLengthM + leadTrimCm / 100) * (1 + wastePct / 100);
  const totalLengthExactM = roundHalfUp(rawTotalLengthM, 2);
  const commercialHalfMl = roundUpToStep(totalLengthExactM, 0.5);
  const commercialFullMl = roundUpToStep(totalLengthExactM, 1);
  const totalAreaM2 = roundHalfUp(rollWidthM * totalLengthExactM, 2);

  // Aprovechamiento del ancho útil (usando largo neto para reflejar el empaque geométrico real)
  const usableGridAreaM2 = usableWidthM * Math.max(netLengthM, EPS);
  const usableEfficiencyPct = roundHalfUp(
    Math.min(100, (nesting.netPiecesAreaM2 / usableGridAreaM2) * 100),
    1
  );
  const nominalEfficiencyPct = roundHalfUp(
    Math.min(100, (nesting.netPiecesAreaM2 / Math.max(totalAreaM2, EPS)) * 100),
    1
  );

  return {
    ok: true,
    rollWidthCm,
    rollWidthM,
    rollerMarginCm,
    usableWidthCm,
    usableWidthM,
    pieceWidthCm,
    pieceHeightCm,
    orientedWidthCm,
    orientedHeightCm,
    quantity: Math.ceil(quantity),
    gapCm,
    leadTrimCm,
    wastePct,
    rotated: nesting.rotated,
    piecesPerRow: nesting.columns,
    totalRows: nesting.rows,
    netLengthM,
    totalLengthExactM,
    commercialHalfMl,
    commercialFullMl,
    totalAreaM2,
    usableEfficiencyPct,
    nominalEfficiencyPct,
    savedLengthM,
    includeTransfer,
    transferLengthM: includeTransfer ? totalLengthExactM : 0,
    transferAreaM2: includeTransfer ? totalAreaM2 : 0,
    complexWeeding,
  };
}

/**
 * Construye la descripción técnica automática para precargar en el cotizador comercial.
 */
export function buildRollQuoteDescription(
  calc: RollImpositionSuccess,
  productName = 'Recorte de vinil'
): string {
  const base = `${productName} (${calc.quantity} pzas de ${calc.pieceWidthCm}×${calc.pieceHeightCm} cm en rollo ${calc.rollWidthCm} cm — ${calc.totalLengthExactM.toFixed(2)} ml / ${calc.totalAreaM2.toFixed(2)} m²)`;
  const extras: string[] = [];
  if (calc.includeTransfer) extras.push('+ Papel transfer');
  if (calc.complexWeeding) extras.push('· Depilado complejo');
  return extras.length > 0 ? `${base} ${extras.join(' ')}` : base;
}
