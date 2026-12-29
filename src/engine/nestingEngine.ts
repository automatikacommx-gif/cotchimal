import { roundHalfUp } from './commercialPricingEngine';

export type NestingShape = 'RECTANGULAR' | 'CIRCULAR';

export interface RollNestingInput {
  rollNominalWidthM: number;
  /** Ancho útil imprimible del rollo en metros (si se omite, usa rollNominalWidthM). */
  rollUsableWidthM?: number;
  shape: NestingShape;
  pieceWidthM?: number;
  pieceHeightM?: number;
  /** Requerido cuando shape === 'CIRCULAR' (usa caja envolvente w = d, h = d). */
  diameterM?: number;
  /** Separación entre piezas en metros (default 0.005 m = 5 mm). */
  gapM?: number;
  quantity: number;
  /** Evalúa orientación girada 90° en piezas rectangulares (default true). */
  allowRotation?: boolean;
}

export interface RollNestingSuccess {
  ok: true;
  mode: 'ROLL';
  shape: NestingShape;
  rollNominalWidthM: number;
  rollUsableWidthM: number;
  pieceWidthM: number;
  pieceHeightM: number;
  diameterM: number | null;
  gapM: number;
  quantity: number;
  rotated: boolean;
  columns: number;
  rows: number;
  lengthM: number;
  consumedAreaM2: number;
  netPiecesAreaM2: number;
  efficiencyPct: number;
  wastePct: number;
}

export interface NestingErrorResult {
  ok: false;
  mode: 'ROLL' | 'SHEET';
  error: string;
}

export type RollNestingResult = RollNestingSuccess | NestingErrorResult;

export interface SheetNestingInput {
  sheetWidthM: number;
  sheetHeightM: number;
  /** Ancho útil de la hoja en metros (si se omite, usa sheetWidthM). */
  usableWidthM?: number;
  /** Alto útil de la hoja en metros (si se omite, usa sheetHeightM). */
  usableHeightM?: number;
  pieceWidthM: number;
  pieceHeightM: number;
  /** Separación entre piezas en metros (default 0.005 m = 5 mm). */
  gapM?: number;
  quantity: number;
  /** Evalúa orientación girada 90° (default true). */
  allowRotation?: boolean;
  /** Porcentaje de merma adicional Método A (default 0). */
  wasteReservePct?: number;
}

export interface SheetNestingSuccess {
  ok: true;
  mode: 'SHEET';
  sheetWidthM: number;
  sheetHeightM: number;
  usableWidthM: number;
  usableHeightM: number;
  pieceWidthM: number;
  pieceHeightM: number;
  gapM: number;
  quantity: number;
  rotated: boolean;
  columns: number;
  rows: number;
  piecesPerSheet: number;
  netSheets: number;
  wasteReservePct: number;
  purchaseSheets: number;
  totalPurchasedAreaM2: number;
  netPiecesAreaM2: number;
  efficiencyPct: number;
  wastePct: number;
}

export type SheetNestingResult = SheetNestingSuccess | NestingErrorResult;

const EPS = 1e-9;

function fitCount(availableM: number, itemM: number, gapM: number): number {
  if (itemM <= 0 || availableM < itemM - EPS) return 0;
  return Math.max(0, Math.floor((availableM + gapM + EPS) / (itemM + gapM)));
}

/**
 * Aplica merma adicional (Método A) sobre hojas netas requeridas.
 */
export function applyWasteReserve(netSheets: number, wasteReservePct = 0): number {
  if (!Number.isFinite(netSheets) || netSheets <= 0) return 0;
  if (!Number.isFinite(wasteReservePct) || wasteReservePct <= 0) {
    return Math.ceil(netSheets - EPS);
  }
  return Math.ceil(netSheets * (1 + wasteReservePct / 100) - EPS);
}

/**
 * A. Acomodo en Rollo (etiquetas, viniles, lonas, DTF). Trabaja internamente en metros.
 */
export function calculateRollNesting(input: RollNestingInput): RollNestingResult {
  const rollNominalWidthM = input.rollNominalWidthM;
  const rollUsableWidthM = input.rollUsableWidthM ?? rollNominalWidthM;
  const gapM = input.gapM ?? 0.005;
  const allowRotation = input.allowRotation ?? true;
  const quantity = input.quantity;

  if (!Number.isFinite(rollNominalWidthM) || rollNominalWidthM <= 0) {
    return { ok: false, mode: 'ROLL', error: 'El ancho nominal del rollo debe ser mayor a 0 m.' };
  }
  if (!Number.isFinite(rollUsableWidthM) || rollUsableWidthM <= 0) {
    return { ok: false, mode: 'ROLL', error: 'El ancho útil del rollo debe ser mayor a 0 m.' };
  }
  if (!Number.isFinite(gapM) || gapM < 0) {
    return { ok: false, mode: 'ROLL', error: 'La separación entre piezas no puede ser negativa.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, mode: 'ROLL', error: 'La cantidad de piezas debe ser mayor a 0.' };
  }

  let w = 0;
  let h = 0;
  let diameterM: number | null = null;

  if (input.shape === 'CIRCULAR') {
    const d = input.diameterM ?? input.pieceWidthM ?? 0;
    if (!Number.isFinite(d) || d <= 0) {
      return { ok: false, mode: 'ROLL', error: 'El diámetro de la etiqueta circular debe ser mayor a 0.' };
    }
    w = d;
    h = d;
    diameterM = d;
  } else {
    w = input.pieceWidthM ?? 0;
    h = input.pieceHeightM ?? 0;
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
      return { ok: false, mode: 'ROLL', error: 'Ancho y alto de la pieza deben ser mayores a 0.' };
    }
  }

  const evalOrientation = (pw: number, ph: number, rotated: boolean) => {
    const columns = fitCount(rollUsableWidthM, pw, gapM);
    if (columns <= 0) return null;
    const rows = Math.ceil(quantity / columns);
    const lengthM = roundHalfUp(rows * ph + (rows - 1) * gapM, 6);
    return { columns, rows, lengthM, rotated };
  };

  const normal = evalOrientation(w, h, false);
  const rotatedCandidate =
    allowRotation && input.shape === 'RECTANGULAR' && Math.abs(w - h) > EPS
      ? evalOrientation(h, w, true)
      : null;

  let chosen = normal;
  if (rotatedCandidate && (!chosen || rotatedCandidate.lengthM < chosen.lengthM - EPS)) {
    chosen = rotatedCandidate;
  }

  if (!chosen) {
    return {
      ok: false,
      mode: 'ROLL',
      error: `La pieza (${roundHalfUp(w * 100, 2)}×${roundHalfUp(h * 100, 2)} cm) excede el ancho útil del rollo (${roundHalfUp(rollUsableWidthM, 3)} m).`,
    };
  }

  const consumedAreaM2 = roundHalfUp(rollNominalWidthM * chosen.lengthM, 6);
  const netPiecesAreaM2 =
    input.shape === 'CIRCULAR' && diameterM !== null
      ? roundHalfUp(quantity * Math.PI * (diameterM / 2) ** 2, 6)
      : roundHalfUp(quantity * w * h, 6);

  const rawEfficiency = consumedAreaM2 > 0 ? (netPiecesAreaM2 / consumedAreaM2) * 100 : 0;
  const efficiencyPct = roundHalfUp(rawEfficiency, 4);
  const wastePct = roundHalfUp(Math.max(0, 100 - rawEfficiency), 4);

  return {
    ok: true,
    mode: 'ROLL',
    shape: input.shape,
    rollNominalWidthM,
    rollUsableWidthM,
    pieceWidthM: w,
    pieceHeightM: h,
    diameterM,
    gapM,
    quantity,
    rotated: chosen.rotated,
    columns: chosen.columns,
    rows: chosen.rows,
    lengthM: chosen.lengthM,
    consumedAreaM2,
    netPiecesAreaM2,
    efficiencyPct,
    wastePct,
  };
}

/**
 * B. Acomodo en Hoja / Placa (rígidos, hojas digitales). Trabaja internamente en metros.
 */
export function calculateSheetNesting(input: SheetNestingInput): SheetNestingResult {
  const sheetWidthM = input.sheetWidthM;
  const sheetHeightM = input.sheetHeightM;
  const usableWidthM = input.usableWidthM ?? sheetWidthM;
  const usableHeightM = input.usableHeightM ?? sheetHeightM;
  const pieceWidthM = input.pieceWidthM;
  const pieceHeightM = input.pieceHeightM;
  const gapM = input.gapM ?? 0.005;
  const allowRotation = input.allowRotation ?? true;
  const wasteReservePct = input.wasteReservePct ?? 0;
  const quantity = input.quantity;

  if (!Number.isFinite(sheetWidthM) || sheetWidthM <= 0 || !Number.isFinite(sheetHeightM) || sheetHeightM <= 0) {
    return { ok: false, mode: 'SHEET', error: 'Las medidas de la hoja deben ser mayores a 0 m.' };
  }
  if (!Number.isFinite(usableWidthM) || usableWidthM <= 0 || !Number.isFinite(usableHeightM) || usableHeightM <= 0) {
    return { ok: false, mode: 'SHEET', error: 'El área útil de la hoja debe ser mayor a 0 m.' };
  }
  if (!Number.isFinite(pieceWidthM) || pieceWidthM <= 0 || !Number.isFinite(pieceHeightM) || pieceHeightM <= 0) {
    return { ok: false, mode: 'SHEET', error: 'Ancho y alto de la pieza deben ser mayores a 0.' };
  }
  if (!Number.isFinite(gapM) || gapM < 0) {
    return { ok: false, mode: 'SHEET', error: 'La separación entre piezas no puede ser negativa.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, mode: 'SHEET', error: 'La cantidad de piezas debe ser mayor a 0.' };
  }
  if (!Number.isFinite(wasteReservePct) || wasteReservePct < 0) {
    return { ok: false, mode: 'SHEET', error: 'El porcentaje de merma no puede ser negativo.' };
  }

  const cols1 = fitCount(usableWidthM, pieceWidthM, gapM);
  const rows1 = fitCount(usableHeightM, pieceHeightM, gapM);
  const n1 = cols1 * rows1;

  const cols2 = allowRotation ? fitCount(usableWidthM, pieceHeightM, gapM) : 0;
  const rows2 = allowRotation ? fitCount(usableHeightM, pieceWidthM, gapM) : 0;
  const n2 = cols2 * rows2;

  const useRotated = allowRotation && n2 > n1;
  const piecesPerSheet = useRotated ? n2 : n1;
  const columns = useRotated ? cols2 : cols1;
  const rows = useRotated ? rows2 : rows1;

  if (piecesPerSheet <= 0) {
    return {
      ok: false,
      mode: 'SHEET',
      error: `La pieza (${roundHalfUp(pieceWidthM * 100, 2)}×${roundHalfUp(pieceHeightM * 100, 2)} cm) excede el tamaño útil de la hoja (${roundHalfUp(usableWidthM, 3)}×${roundHalfUp(usableHeightM, 3)} m).`,
    };
  }

  const netSheets = Math.ceil(quantity / piecesPerSheet);
  const purchaseSheets = applyWasteReserve(netSheets, wasteReservePct);
  const totalPurchasedAreaM2 = roundHalfUp(purchaseSheets * sheetWidthM * sheetHeightM, 6);
  const netPiecesAreaM2 = roundHalfUp(quantity * pieceWidthM * pieceHeightM, 6);
  const rawEfficiency = totalPurchasedAreaM2 > 0 ? (netPiecesAreaM2 / totalPurchasedAreaM2) * 100 : 0;
  const efficiencyPct = roundHalfUp(rawEfficiency, 4);
  const wastePct = roundHalfUp(Math.max(0, 100 - rawEfficiency), 4);

  return {
    ok: true,
    mode: 'SHEET',
    sheetWidthM,
    sheetHeightM,
    usableWidthM,
    usableHeightM,
    pieceWidthM,
    pieceHeightM,
    gapM,
    quantity,
    rotated: useRotated,
    columns,
    rows,
    piecesPerSheet,
    netSheets,
    wasteReservePct,
    purchaseSheets,
    totalPurchasedAreaM2,
    netPiecesAreaM2,
    efficiencyPct,
    wastePct,
  };
}
