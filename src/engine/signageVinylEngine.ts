import { roundHalfUp } from './commercialPricingEngine';
import { calculateRollNesting, calculateSheetNesting, SheetNestingSuccess } from './nestingEngine';

export type VinylLayerMode = 'FULL_BACKGROUND' | 'COVERAGE_PCT';

export type NomPresetId =
  | 'precaucion'
  | 'prohibicion'
  | 'evacuacion'
  | 'obligacion'
  | 'personalizado';

export interface VinylLayerInput {
  id: string;
  name: string;
  hex: string;
  mode: VinylLayerMode;
  coveragePct: number;
  enabled: boolean;
}

export interface SignageRigidInput {
  productCode: string;
  name: string;
  sheetWidthM: number;
  sheetHeightM: number;
  unitPrice: number;
}

export interface SignageVinylInput {
  widthM: number;
  heightM: number;
  quantity: number;
  rollWidthM: number;
  /** Separación entre letreros en metros (default 0.005 m = 5 mm). */
  gapM?: number;
  /** Merma adicional por depilado/corte en % (default 10%). */
  weedingWastePct?: number;
  /** Precio por metro lineal del vinil de recorte ECO-010 (default $450). */
  vinylUnitPrice?: number;
  layers: VinylLayerInput[];
  rigid?: SignageRigidInput | null;
  /** Porcentaje de reserva adicional en hojas rígidas/lámina vial (ej. 20%). */
  rigidWasteReservePct?: number;
}

export interface SignageLayerResult {
  id: string;
  name: string;
  hex: string;
  mode: VinylLayerMode;
  coveragePct: number;
  enabled: boolean;
  netAreaM2: number;
  consumedAreaM2: number;
  linearMeters: number;
  estimatedSubtotal: number;
  nestingColumns?: number;
  nestingRows?: number;
  nestingRotated?: boolean;
}

export interface SignageRigidResult {
  ok: true;
  productCode: string;
  name: string;
  sheetWidthM: number;
  sheetHeightM: number;
  unitPrice: number;
  piecesPerSheet: number;
  netSheets: number;
  purchaseSheets: number;
  efficiencyPct: number;
  estimatedSubtotal: number;
  nesting: SheetNestingSuccess;
}

export interface SignageVinylSuccess {
  ok: true;
  widthM: number;
  heightM: number;
  quantity: number;
  rollWidthM: number;
  gapM: number;
  weedingWastePct: number;
  vinylUnitPrice: number;
  layers: SignageLayerResult[];
  totalVinylNetAreaM2: number;
  totalVinylConsumedAreaM2: number;
  totalVinylLinearMeters: number;
  totalVinylSubtotal: number;
  rigid: SignageRigidResult | null;
  grandTotalSubtotal: number;
}

export interface SignageVinylError {
  ok: false;
  error: string;
}

export type SignageVinylResult = SignageVinylSuccess | SignageVinylError;

export const SIGNAGE_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'Amarillo', hex: '#FACC15' },
  { name: 'Negro', hex: '#111827' },
  { name: 'Blanco', hex: '#FFFFFF' },
  { name: 'Rojo', hex: '#DC2626' },
  { name: 'Verde', hex: '#16A34A' },
  { name: 'Azul', hex: '#2563EB' },
  { name: 'Naranja', hex: '#EA580C' },
  { name: 'Gris', hex: '#6B7280' },
];

/** Paleta ampliada para selección manual de vinil de recorte (incluye Plata y Dorado). */
export const VINYL_SWATCH_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'Amarillo Tráfico', hex: '#FACC15' },
  { name: 'Negro', hex: '#111827' },
  { name: 'Blanco', hex: '#FFFFFF' },
  { name: 'Rojo', hex: '#DC2626' },
  { name: 'Verde', hex: '#16A34A' },
  { name: 'Azul', hex: '#2563EB' },
  { name: 'Naranja', hex: '#EA580C' },
  { name: 'Gris', hex: '#6B7280' },
  { name: 'Plata', hex: '#9CA3AF' },
  { name: 'Dorado', hex: '#D4AF37' },
];

export interface PrintedComparisonResult {
  activeColorsCount: number;
  vinylSubtotal: number;
  printedAreaM2: number;
  printedUnitPrice: number;
  printedSubtotal: number;
  difference: number;
  printedIsCheaper: boolean;
}

/**
 * Compara el costo del vinil de recorte contra imprimir el mismo tiraje en
 * Vinil impreso + laminado (ECO-012) con acomodo en rollo (solo cuando hay 3+ colores activos).
 */
export function compareCutVinylVsPrinted(params: {
  activeColorsCount: number;
  vinylSubtotal: number;
  widthM: number;
  heightM: number;
  quantity: number;
  rollWidthM: number;
  gapM?: number;
  printedUnitPrice: number;
}): PrintedComparisonResult | null {
  if (params.activeColorsCount < 3) return null;
  const nesting = calculateRollNesting({
    rollNominalWidthM: params.rollWidthM,
    shape: 'RECTANGULAR',
    pieceWidthM: params.widthM,
    pieceHeightM: params.heightM,
    gapM: params.gapM ?? 0.005,
    quantity: params.quantity,
    allowRotation: true,
  });
  if (nesting.ok === false) return null;

  const printedAreaM2 = roundHalfUp(nesting.consumedAreaM2, 2);
  const printedSubtotal = roundHalfUp(printedAreaM2 * params.printedUnitPrice, 2);
  const difference = roundHalfUp(params.vinylSubtotal - printedSubtotal, 2);

  return {
    activeColorsCount: params.activeColorsCount,
    vinylSubtotal: roundHalfUp(params.vinylSubtotal, 2),
    printedAreaM2,
    printedUnitPrice: params.printedUnitPrice,
    printedSubtotal,
    difference,
    printedIsCheaper: printedSubtotal < params.vinylSubtotal,
  };
}

export const NOM_PRESETS: Array<{
  id: NomPresetId;
  label: string;
  description: string;
  layers: Array<Omit<VinylLayerInput, 'id'>>;
}> = [
  {
    id: 'precaucion',
    label: 'Precaución',
    description: 'Fondo Amarillo 100% + Negro 35%',
    layers: [
      { name: 'Amarillo Tráfico', hex: '#FACC15', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { name: 'Negro', hex: '#111827', mode: 'COVERAGE_PCT', coveragePct: 35, enabled: true },
    ],
  },
  {
    id: 'prohibicion',
    label: 'Prohibición',
    description: 'Fondo Blanco 100% + Rojo 30% + Negro 20%',
    layers: [
      { name: 'Blanco', hex: '#FFFFFF', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { name: 'Rojo', hex: '#DC2626', mode: 'COVERAGE_PCT', coveragePct: 30, enabled: true },
      { name: 'Negro', hex: '#111827', mode: 'COVERAGE_PCT', coveragePct: 20, enabled: true },
    ],
  },
  {
    id: 'evacuacion',
    label: 'Evacuación',
    description: 'Fondo Verde 100% + Blanco 35%',
    layers: [
      { name: 'Verde Seguridad', hex: '#16A34A', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { name: 'Blanco', hex: '#FFFFFF', mode: 'COVERAGE_PCT', coveragePct: 35, enabled: true },
    ],
  },
  {
    id: 'obligacion',
    label: 'Obligación',
    description: 'Fondo Azul 100% + Blanco 35%',
    layers: [
      { name: 'Azul Seguridad', hex: '#2563EB', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { name: 'Blanco', hex: '#FFFFFF', mode: 'COVERAGE_PCT', coveragePct: 35, enabled: true },
    ],
  },
  {
    id: 'personalizado',
    label: 'Personalizado',
    description: 'Configura tus capas manualmente',
    layers: [],
  },
];

/**
 * Calcula el consumo real de vinil de recorte (ECO-010) por cada color y,
 * opcionalmente, las hojas de sustrato rígido usando `nestingEngine.ts`.
 */
export function calculateSignageVinyl(input: SignageVinylInput): SignageVinylResult {
  const { widthM, heightM, quantity, rollWidthM } = input;
  const gapM = input.gapM ?? 0.005;
  const weedingWastePct = input.weedingWastePct ?? 10;
  const vinylUnitPrice = input.vinylUnitPrice ?? 450;

  if (!Number.isFinite(widthM) || widthM <= 0 || !Number.isFinite(heightM) || heightM <= 0) {
    return { ok: false, error: 'El ancho y alto del letrero deben ser mayores a 0 m.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: 'La cantidad de letreros debe ser mayor a 0.' };
  }
  if (!Number.isFinite(rollWidthM) || rollWidthM <= 0) {
    return { ok: false, error: 'El ancho del rollo de vinil debe ser mayor a 0 m.' };
  }
  if (!Number.isFinite(gapM) || gapM < 0) {
    return { ok: false, error: 'La separación entre piezas no puede ser negativa.' };
  }
  if (!Number.isFinite(weedingWastePct) || weedingWastePct < 0) {
    return { ok: false, error: 'La merma por depilado no puede ser negativa.' };
  }
  if (!Number.isFinite(vinylUnitPrice) || vinylUnitPrice < 0) {
    return { ok: false, error: 'El precio por metro lineal de vinil es inválido.' };
  }

  const wasteFactor = 1 + weedingWastePct / 100;
  const layerResults: SignageLayerResult[] = [];

  for (const layer of input.layers) {
    if (!layer.enabled) {
      layerResults.push({
        id: layer.id,
        name: layer.name,
        hex: layer.hex,
        mode: layer.mode,
        coveragePct: layer.coveragePct,
        enabled: false,
        netAreaM2: 0,
        consumedAreaM2: 0,
        linearMeters: 0,
        estimatedSubtotal: 0,
      });
      continue;
    }

    if (layer.mode === 'FULL_BACKGROUND') {
      const nesting = calculateRollNesting({
        rollNominalWidthM: rollWidthM,
        shape: 'RECTANGULAR',
        pieceWidthM: widthM,
        pieceHeightM: heightM,
        gapM,
        quantity,
        allowRotation: true,
      });

      if (nesting.ok === false) {
        return {
          ok: false,
          error: `Capa "${layer.name}" (Fondo): ${'error' in nesting ? nesting.error : 'Error en acomodo de rollo.'}`,
        };
      }

      const netAreaM2 = roundHalfUp(nesting.netPiecesAreaM2, 2);
      const consumedAreaM2 = roundHalfUp(nesting.consumedAreaM2 * wasteFactor, 2);
      const linearMeters = roundHalfUp(nesting.lengthM * wasteFactor, 2);
      const estimatedSubtotal = roundHalfUp(linearMeters * vinylUnitPrice, 2);

      layerResults.push({
        id: layer.id,
        name: layer.name,
        hex: layer.hex,
        mode: layer.mode,
        coveragePct: 100,
        enabled: true,
        netAreaM2,
        consumedAreaM2,
        linearMeters,
        estimatedSubtotal,
        nestingColumns: nesting.columns,
        nestingRows: nesting.rows,
        nestingRotated: nesting.rotated,
      });
    } else {
      const pct = Math.max(0, Number(layer.coveragePct) || 0);
      if (pct <= 0) {
        layerResults.push({
          id: layer.id,
          name: layer.name,
          hex: layer.hex,
          mode: layer.mode,
          coveragePct: 0,
          enabled: true,
          netAreaM2: 0,
          consumedAreaM2: 0,
          linearMeters: 0,
          estimatedSubtotal: 0,
        });
        continue;
      }

      const netLayerAreaRaw = quantity * widthM * heightM * (pct / 100);
      const consumedAreaRaw = netLayerAreaRaw * wasteFactor;
      const linearMetersRaw = consumedAreaRaw / rollWidthM;

      const netAreaM2 = roundHalfUp(netLayerAreaRaw, 2);
      const consumedAreaM2 = roundHalfUp(consumedAreaRaw, 2);
      const linearMeters = roundHalfUp(linearMetersRaw, 2);
      const estimatedSubtotal = roundHalfUp(linearMeters * vinylUnitPrice, 2);

      layerResults.push({
        id: layer.id,
        name: layer.name,
        hex: layer.hex,
        mode: layer.mode,
        coveragePct: pct,
        enabled: true,
        netAreaM2,
        consumedAreaM2,
        linearMeters,
        estimatedSubtotal,
      });
    }
  }

  let rigidResult: SignageRigidResult | null = null;
  if (input.rigid) {
    const sheetNesting = calculateSheetNesting({
      sheetWidthM: input.rigid.sheetWidthM,
      sheetHeightM: input.rigid.sheetHeightM,
      pieceWidthM: widthM,
      pieceHeightM: heightM,
      gapM,
      quantity,
      allowRotation: true,
      wasteReservePct: input.rigidWasteReservePct ?? 0,
    });

    if (sheetNesting.ok === false) {
      return {
        ok: false,
        error: `Placa rígida (${input.rigid.productCode}): ${'error' in sheetNesting ? sheetNesting.error : 'Error en acomodo de hoja.'}`,
      };
    }

    rigidResult = {
      ok: true,
      productCode: input.rigid.productCode,
      name: input.rigid.name,
      sheetWidthM: input.rigid.sheetWidthM,
      sheetHeightM: input.rigid.sheetHeightM,
      unitPrice: input.rigid.unitPrice,
      piecesPerSheet: sheetNesting.piecesPerSheet,
      netSheets: sheetNesting.netSheets,
      purchaseSheets: sheetNesting.purchaseSheets,
      efficiencyPct: sheetNesting.efficiencyPct,
      estimatedSubtotal: roundHalfUp(sheetNesting.purchaseSheets * input.rigid.unitPrice, 2),
      nesting: sheetNesting,
    };
  }

  const activeLayers = layerResults.filter((l) => l.enabled);
  const totalVinylNetAreaM2 = roundHalfUp(
    activeLayers.reduce((sum, l) => sum + l.netAreaM2, 0),
    2
  );
  const totalVinylConsumedAreaM2 = roundHalfUp(
    activeLayers.reduce((sum, l) => sum + l.consumedAreaM2, 0),
    2
  );
  const totalVinylLinearMeters = roundHalfUp(
    activeLayers.reduce((sum, l) => sum + l.linearMeters, 0),
    2
  );
  const totalVinylSubtotal = roundHalfUp(
    activeLayers.reduce((sum, l) => sum + l.estimatedSubtotal, 0),
    2
  );
  const grandTotalSubtotal = roundHalfUp(
    totalVinylSubtotal + (rigidResult ? rigidResult.estimatedSubtotal : 0),
    2
  );

  return {
    ok: true,
    widthM,
    heightM,
    quantity,
    rollWidthM,
    gapM,
    weedingWastePct,
    vinylUnitPrice,
    layers: layerResults,
    totalVinylNetAreaM2,
    totalVinylConsumedAreaM2,
    totalVinylLinearMeters,
    totalVinylSubtotal,
    rigid: rigidResult,
    grandTotalSubtotal,
  };
}
