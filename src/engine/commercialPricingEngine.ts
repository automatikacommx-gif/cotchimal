import {
  ApparelBreakdownSnapshot,
  ApparelSizeBreakdown,
  BillingUnit,
  CatalogProduct,
  CommercialLineInput,
  CommercialLineResult,
  CommercialLineSnapshot,
  CommercialQuoteInput,
  CommercialQuoteResult,
  DiscountMode,
  LengthUnit,
  LineFinishInput,
  PriceSource,
  StructurePackageMode,
  TaxMode,
} from '../types/catalog';

export class PricingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PricingValidationError';
  }
}

/**
 * Redondeo monetario consistente ROUND_HALF_UP a `decimals` decimales
 * evitando errores clásicos de punto flotante binario (ej. 1.005 -> 1.01).
 */
export function roundHalfUp(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    throw new PricingValidationError(`Valor numérico inválido: ${value}`);
  }
  const factor = Math.pow(10, decimals);
  const sign = value < 0 ? -1 : 1;
  const scaled = Math.abs(value) * factor + 1e-9;
  return (sign * Math.floor(scaled + 0.5)) / factor;
}

/**
 * Normaliza cualquier unidad de longitud (`mm`, `cm`, `in`, `m`) a metros.
 */
export function normalizeToMeters(value: number, unit: LengthUnit = 'm'): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new PricingValidationError(`Medida inválida (${value} ${unit}): no se permiten valores negativos.`);
  }
  switch (unit) {
    case 'm':
      return value;
    case 'cm':
      return value / 100;
    case 'mm':
      return value / 1000;
    case 'in':
      return value * 0.0254;
    default:
      throw new PricingValidationError(`Unidad de longitud no soportada: ${unit}`);
  }
}

export const SPECIAL_PRODUCT_CODE = 'ESP-000';

export const SPECIAL_UNIT_OPTIONS: Array<{ value: BillingUnit; label: string }> = [
  { value: 'piece', label: 'pza' },
  { value: 'thousand', label: 'millar' },
  { value: 'm2', label: 'm²' },
  { value: 'lot', label: 'juego' },
];

export const SPECIAL_PRODUCT: CatalogProduct = {
  code: SPECIAL_PRODUCT_CODE,
  category: 'acabados',
  name: 'Trabajo Especial / A la medida',
  billing_unit: 'piece',
  base_price: 0,
  status: 'TARIFARIO',
  metadata: {
    is_special: true,
  },
};

export function isSpecialProduct(
  product?: Pick<CatalogProduct, 'code' | 'metadata'> | null
): boolean {
  if (!product) return false;
  return (
    (product.code || '').trim().toUpperCase() === SPECIAL_PRODUCT_CODE ||
    Boolean(product.metadata?.is_special)
  );
}

export function getSpecialUnitLabel(unit: BillingUnit): string {
  return SPECIAL_UNIT_OPTIONS.find((opt) => opt.value === unit)?.label || getBillingUnitLabel(unit);
}

export function getBillingUnitLabel(unit: BillingUnit): string {
  switch (unit) {
    case 'm2':
      return 'm²';
    case 'ml':
      return 'ml';
    case 'sheet':
      return 'Hoja';
    case 'piece':
      return 'Pza';
    case 'thousand':
      return 'Millar';
    case 'lot':
      return 'Lote';
    default:
      return unit;
  }
}

function inferFinishTag(finish: LineFinishInput): string {
  if (finish.tag) return finish.tag.trim().toLowerCase();
  const code = (finish.code || '').toUpperCase();
  const name = (finish.name || '').toLowerCase();

  if (code === 'ACA-003' || code === 'ACA-006' || code === 'ECO-009' || name.includes('laminad')) {
    return 'laminado';
  }
  if (code === 'ACA-004' || code === 'ACA-007' || name.includes('corte')) {
    return 'corte';
  }
  if (name.includes('transfer')) {
    return 'transfer';
  }
  if (name.includes('depilad')) {
    return 'depilado';
  }
  if (code === 'ACA-001' || code === 'ACA-002' || name.includes('plastific')) {
    return 'plastificado';
  }
  if (code === 'ACA-005' || name.includes('suaje')) {
    return 'suaje';
  }
  if (name.includes('barniz')) {
    return 'barniz';
  }
  if (name.includes('vinil')) {
    return 'vinil';
  }
  return '';
}

export const GRAND_FORMAT_FINISH_CODES = ['ACA-006', 'ACA-007'] as const;
export const DIGITAL_CARTA_FINISH_CODES = ['ACA-001'] as const;
export const DIGITAL_12X18_FINISH_CODES = ['ACA-002', 'ACA-003', 'ACA-004', 'ACA-005'] as const;

/**
 * Devuelve los códigos de acabado compatibles según categoría/formato del producto,
 * antes de descontar los que ya vienen incluidos en el producto.
 */
function getAllowedFinishCodes(product: CatalogProduct): string[] {
  if (!product || !product.code) return [];
  const code = product.code.toUpperCase();
  const category = product.category;

  // Los acabados independientes y ECO-009 (laminado solo) no aceptan acabados adicionales
  if (category === 'acabados' || code === 'ECO-009') {
    return [];
  }

  // Digital Láser: separar Carta (DIG-001..006) vs 12×18 (DIG-007..010)
  if (category === 'digital_laser') {
    const format = (product.metadata?.format_label || '').toLowerCase();
    const name = (product.name || '').toLowerCase();
    if (
      format === 'carta' ||
      /^DIG-00[1-6]$/.test(code) ||
      (name.includes('carta') && !name.includes('12x18'))
    ) {
      return [...DIGITAL_CARTA_FINISH_CODES];
    }
    if (
      format.includes('12x18') ||
      /^DIG-0(?:0[7-9]|10)$/.test(code) ||
      name.includes('12x18')
    ) {
      return [...DIGITAL_12X18_FINISH_CODES];
    }
    return [];
  }

  // Gran Formato por m² (Ecosolvente, UV, Electrostático)
  if (
    product.billing_unit === 'm2' &&
    (category === 'ecosolvente' || category === 'uv' || code === 'ELEC-001')
  ) {
    return [...GRAND_FORMAT_FINISH_CODES];
  }

  // DTF, TPU, Offset por millar, Vinil de recorte (ECO-010), Imantado y Rígidos sin acabados compatibles
  return [];
}

/**
 * Devuelve únicamente los acabados compatibles y seleccionables para un producto:
 * - Solo toma productos de categoría 'acabados' (excluye el duplicado ECO-009).
 * - Filtra por tipo/categoría/formato del producto.
 * - Oculta los acabados ya incluidos en `product.metadata.includes`.
 */
export function getCompatibleFinishes(
  product: CatalogProduct,
  allProducts: CatalogProduct[]
): CatalogProduct[] {
  const allowedCodes = new Set(getAllowedFinishCodes(product));
  if (allowedCodes.size === 0) return [];

  const includedTags = new Set(
    (product.metadata?.includes || []).map((t) => t.trim().toLowerCase())
  );

  return allProducts.filter((candidate) => {
    if (candidate.category !== 'acabados') return false;
    if (candidate.code === product.code) return false;
    if (!allowedCodes.has(candidate.code.toUpperCase())) return false;

    const tag = inferFinishTag({
      code: candidate.code,
      name: candidate.name,
      unit_price: candidate.base_price,
      tag: candidate.metadata?.finish_tag,
    });
    if (tag && includedTags.has(tag)) {
      return false;
    }
    return true;
  });
}

/**
 * Filtra una lista de códigos de acabado dejando solo los compatibles con `product`.
 */
export function filterCompatibleFinishCodes(
  selectedCodes: string[],
  product: CatalogProduct,
  allProducts: CatalogProduct[]
): string[] {
  if (selectedCodes.length === 0) return [];
  const compatible = new Set(getCompatibleFinishes(product, allProducts).map((f) => f.code));
  return selectedCodes.filter((code) => compatible.has(code));
}

/**
 * Etiqueta informativa breve para productos gran formato que ya incluyen acabados combinados.
 */
export function getIncludedFinishesNote(product: CatalogProduct): string | null {
  if (!product || product.billing_unit !== 'm2') return null;
  const includes = new Set(
    (product.metadata?.includes || []).map((t) => t.trim().toLowerCase())
  );
  if (includes.size === 0) return null;

  const hasLaminado = includes.has('laminado');
  const hasCorte = includes.has('corte');

  if (hasLaminado && hasCorte) {
    return 'Incluye laminado y corte a registro';
  }
  if (hasLaminado) {
    return 'Incluye laminado';
  }
  return null;
}

function validateDiscount(discountPercent: number | undefined, label: string): number {
  if (discountPercent === undefined || discountPercent === null) return 0;
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new PricingValidationError(
      `Descuento inválido en ${label} (${discountPercent}%). Debe estar entre 0% y 100%.`
    );
  }
  return discountPercent;
}

export const APPAREL_SIZES_ORDER = ['CH', 'M', 'G', 'EG', 'EEG'] as const;

export function getStructureModeLabel(mode?: StructurePackageMode | null): string {
  if (mode === 'STRUCTURE_ONLY') return 'Solo estructura';
  return 'Paquete completo (Estructura + Gráfica)';
}

export function formatApparelBreakdownLabel(
  breakdown?: ApparelBreakdownSnapshot | null
): string {
  if (!breakdown) return '';
  const sizeParts = APPAREL_SIZES_ORDER.filter((size) => (breakdown.sizes?.[size] || 0) > 0).map(
    (size) => `${size}: ${breakdown.sizes[size]}`
  );
  const parts: string[] = [];
  if (sizeParts.length > 0) {
    parts.push(`Tallas: ${sizeParts.join(', ')}`);
  }
  const pers = breakdown.personalization;
  if (pers && pers.label && (pers.unit_price > 0 || !/sin impresi/i.test(pers.label))) {
    parts.push(pers.label);
  }
  return parts.join(' · ');
}

export function isStructureProduct(product: Pick<CatalogProduct, 'code' | 'category'>): boolean {
  return product.category === 'estructuras' || (product.code || '').toUpperCase().startsWith('EST-');
}

export function isApparelProduct(
  product: Pick<CatalogProduct, 'code' | 'category' | 'metadata'>
): boolean {
  return (
    product.category === 'playeras' ||
    (product.code || '').toUpperCase().startsWith('PLA-') ||
    Boolean(product.metadata?.size_pricing)
  );
}

export function isPromoProduct(product: Pick<CatalogProduct, 'code' | 'category'>): boolean {
  return product.category === 'promocionales' || (product.code || '').toUpperCase().startsWith('PRO-');
}

/**
 * Calcula una partida individual según las reglas del Tarifario Comercial v4.
 */
export function calculateCommercialLine(
  input: CommercialLineInput,
  priceListVersion = 4
): CommercialLineResult {
  const { product } = input;
  const warnings: string[] = [];

  if (!product || !product.code) {
    throw new PricingValidationError('Producto inválido o sin código de catálogo.');
  }

  // Playeras por talla (Fase 2B)
  let apparelBreakdown: ApparelBreakdownSnapshot | undefined;
  let effectiveInputQuantity = input.quantity;
  if (input.apparel_sizes) {
    const normalizedSizes: ApparelSizeBreakdown = {
      CH: Number(input.apparel_sizes.CH ?? 0),
      M: Number(input.apparel_sizes.M ?? 0),
      G: Number(input.apparel_sizes.G ?? 0),
      EG: Number(input.apparel_sizes.EG ?? 0),
      EEG: Number(input.apparel_sizes.EEG ?? 0),
    };
    for (const sizeKey of APPAREL_SIZES_ORDER) {
      const val = normalizedSizes[sizeKey];
      if (!Number.isFinite(val) || val < 0) {
        throw new PricingValidationError(
          `Cantidad inválida en talla ${sizeKey} para ${product.code} (${val}).`
        );
      }
    }
    const qtyStandard =
      normalizedSizes.CH + normalizedSizes.M + normalizedSizes.G + normalizedSizes.EG;
    const qtyEEG = normalizedSizes.EEG;
    const totalQty = qtyStandard + qtyEEG;
    if (totalQty <= 0) {
      throw new PricingValidationError(
        `Captura al menos 1 pieza en las tallas para ${product.code}.`
      );
    }
    const eegSurcharge = Number(product.metadata?.eeg_surcharge ?? 0);
    if (!Number.isFinite(eegSurcharge) || eegSurcharge < 0) {
      throw new PricingValidationError(`Recargo EEG inválido para ${product.code}.`);
    }
    const personalization = input.apparel_personalization
      ? {
          label: input.apparel_personalization.label.trim() || 'Personalización',
          unit_price: Number(input.apparel_personalization.unit_price ?? 0),
        }
      : null;
    if (personalization && (!Number.isFinite(personalization.unit_price) || personalization.unit_price < 0)) {
      throw new PricingValidationError(
        `Costo de personalización inválido para ${product.code}.`
      );
    }
    apparelBreakdown = {
      sizes: normalizedSizes,
      qty_standard: qtyStandard,
      qty_eeg: qtyEEG,
      total_qty: totalQty,
      eeg_surcharge: eegSurcharge,
      personalization,
    };
    effectiveInputQuantity = totalQty;
  }

  if (!Number.isFinite(effectiveInputQuantity) || effectiveInputQuantity <= 0) {
    throw new PricingValidationError(
      `Cantidad inválida para ${product.code} (${effectiveInputQuantity}). Debe ser mayor a 0.`
    );
  }
  if (input.override_unit_price !== undefined) {
    if (!Number.isFinite(input.override_unit_price) || input.override_unit_price < 0) {
      throw new PricingValidationError(
        `Precio manual inválido para ${product.code} (${input.override_unit_price}).`
      );
    }
  }
  if (!Number.isFinite(product.base_price) || product.base_price < 0) {
    throw new PricingValidationError(
      `Precio base inválido para ${product.code} (${product.base_price}).`
    );
  }

  const discountPercent = validateDiscount(input.discount_percent, product.code);
  const dimUnit: LengthUnit = input.dimension_unit || 'm';

  let dimensionsM: { width_m: number; height_m: number } | null = null;
  if (input.width !== undefined && input.height !== undefined) {
    dimensionsM = {
      width_m: normalizeToMeters(input.width, dimUnit),
      height_m: normalizeToMeters(input.height, dimUnit),
    };
  } else if (input.width !== undefined) {
    normalizeToMeters(input.width, dimUnit);
  } else if (input.height !== undefined) {
    normalizeToMeters(input.height, dimUnit);
  }

  // Estructuras: Paquete completo vs Solo estructura (Fase 2B)
  const structureMode: StructurePackageMode | undefined = isStructureProduct(product)
    ? input.structure_mode || product.metadata?.package_type || 'COMPLETE'
    : undefined;

  const structureBasePrice =
    structureMode === 'STRUCTURE_ONLY' &&
    product.metadata?.structure_only_price !== undefined &&
    product.metadata?.structure_only_price !== null
      ? Number(product.metadata.structure_only_price)
      : product.base_price;

  const hasOverride = input.override_unit_price !== undefined;
  const appliedUnitPrice = hasOverride ? input.override_unit_price! : structureBasePrice;
  const priceSource: PriceSource = hasOverride
    ? input.price_source && input.price_source !== 'TARIFARIO'
      ? input.price_source
      : 'MANUAL'
    : 'TARIFARIO';

  // Prevención de doble cobro en productos combinados
  const includedTags = new Set(
    (product.metadata?.includes || []).map((t) => t.trim().toLowerCase())
  );

  const finishesApplied: LineFinishInput[] = [];
  const finishesSkipped: Array<LineFinishInput & { reason: string }> = [];

  for (const finish of input.finishes || []) {
    if (!Number.isFinite(finish.unit_price) || finish.unit_price < 0) {
      throw new PricingValidationError(
        `Precio de acabado inválido (${finish.name}: ${finish.unit_price}).`
      );
    }
    const tag = inferFinishTag(finish);
    if (tag && includedTags.has(tag)) {
      finishesSkipped.push({
        ...finish,
        tag,
        reason: `Ya incluido en ${product.code} (${product.name}) — se omite para evitar doble cobro.`,
      });
    } else {
      finishesApplied.push({ ...finish, tag: tag || finish.tag });
    }
  }

  const finishesUnitTotal = finishesApplied.reduce((sum, f) => sum + f.unit_price, 0);
  const effectiveUnitPrice = roundHalfUp(appliedUnitPrice + finishesUnitTotal, 4);

  // Cálculo de unidades cobrables (sin redondear m² a enteros)
  let billableUnitsPerPiece = 1;
  let billableUnitsTotal = effectiveInputQuantity;
  let pricingMethod = input.pricing_method;
  let linearMode = input.linear_mode;
  let rollWidthM: number | null =
    input.roll_width_m ?? product.nominal_width_m ?? product.metadata?.roll_width_m ?? null;

  if (product.billing_unit === 'm2') {
    pricingMethod = pricingMethod || 'NET_AREA';

    if (input.direct_area_m2 !== undefined) {
      if (!Number.isFinite(input.direct_area_m2) || input.direct_area_m2 <= 0) {
        throw new PricingValidationError(
          `Área directa inválida para ${product.code} (${input.direct_area_m2} m²).`
        );
      }
      billableUnitsPerPiece = input.direct_area_m2;
      billableUnitsTotal = input.direct_area_m2 * input.quantity;
    } else if (dimensionsM) {
      const { width_m, height_m } = dimensionsM;
      if (width_m <= 0 || height_m <= 0) {
        throw new PricingValidationError(
          `Dimensiones inválidas para ${product.code}: ancho y alto deben ser mayores a 0.`
        );
      }

      if (pricingMethod === 'ROLL_CONSUMPTION') {
        if (!rollWidthM || rollWidthM <= 0) {
          throw new PricingValidationError(
            `ROLL_CONSUMPTION requiere un ancho comercial de rollo > 0 m para ${product.code}.`
          );
        }
        const shortSide = Math.min(width_m, height_m);
        const longSide = Math.max(width_m, height_m);

        if (shortSide <= rollWidthM && longSide > rollWidthM) {
          // Solo cabe en una orientación: largo a lo largo del rollo * ancho completo del rollo
          billableUnitsPerPiece = longSide * rollWidthM;
        } else if (longSide <= rollWidthM) {
          // Ambas orientaciones caben: optimiza consumo usando el lado corto a lo largo del rollo
          billableUnitsPerPiece = shortSide * rollWidthM;
        } else {
          // Excede ancho de rollo en ambos lados -> paños/traslape
          const panels = Math.ceil(shortSide / rollWidthM);
          billableUnitsPerPiece = panels * rollWidthM * longSide;
          warnings.push(
            `Las dimensiones (${width_m}×${height_m} m) exceden el ancho de rollo (${rollWidthM} m). Se calcularon ${panels} paños.`
          );
        }
      } else {
        billableUnitsPerPiece = width_m * height_m;
      }
      billableUnitsTotal = billableUnitsPerPiece * input.quantity;
    } else {
      throw new PricingValidationError(
        `Para ${product.code} (m²) debes proporcionar ancho/alto o un área directa en m².`
      );
    }
  } else if (product.billing_unit === 'ml') {
    linearMode = linearMode || 'FRACTIONAL';
    let lengthM = 0;

    if (input.linear_length !== undefined) {
      lengthM = normalizeToMeters(input.linear_length, dimUnit);
    } else if (dimensionsM) {
      lengthM = Math.max(dimensionsM.width_m, dimensionsM.height_m);
    } else {
      // Si no se especificó largo separado, se interpreta quantity directamente como metros lineales
      lengthM = 1;
    }

    if (lengthM <= 0) {
      throw new PricingValidationError(
        `Largo lineal inválido para ${product.code} (${lengthM} m).`
      );
    }

    const rawTotal = lengthM * input.quantity;
    billableUnitsPerPiece = linearMode === 'CEIL_METER' ? Math.ceil(lengthM) : lengthM;
    billableUnitsTotal = linearMode === 'CEIL_METER' ? Math.ceil(rawTotal) : rawTotal;
  } else {
    // sheet, piece, thousand, lot
    billableUnitsPerPiece = 1;
    billableUnitsTotal = effectiveInputQuantity;
  }

  // Subtotales y redondeo consistente por partida (ROUND_HALF_UP a 2 decimales)
  let lineSubtotalBeforeDiscount = 0;
  let effectiveUnitPriceForDisplay = effectiveUnitPrice;

  if (apparelBreakdown) {
    const persUnit = apparelBreakdown.personalization?.unit_price ?? 0;
    const standardSubtotal = apparelBreakdown.qty_standard * (appliedUnitPrice + persUnit);
    const eegSubtotal =
      apparelBreakdown.qty_eeg * (appliedUnitPrice + apparelBreakdown.eeg_surcharge + persUnit);
    lineSubtotalBeforeDiscount = roundHalfUp(standardSubtotal + eegSubtotal, 2);
    effectiveUnitPriceForDisplay = roundHalfUp(
      lineSubtotalBeforeDiscount / apparelBreakdown.total_qty,
      4
    );
  } else {
    const rawSubtotal = billableUnitsTotal * effectiveUnitPrice;
    lineSubtotalBeforeDiscount = roundHalfUp(rawSubtotal, 2);
  }
  const lineDiscountAmount = roundHalfUp(lineSubtotalBeforeDiscount * (discountPercent / 100), 2);
  const lineSubtotal = roundHalfUp(lineSubtotalBeforeDiscount - lineDiscountAmount, 2);

  if (product.status === 'PROPUESTO') {
    warnings.push(`${product.code} tiene estatus PROPUESTO; verifica el precio antes de enviar al cliente.`);
  }

  const displayQty = roundHalfUp(billableUnitsTotal, 4);
  const unitLabel = getBillingUnitLabel(product.billing_unit);

  const promoTechnique = input.promo_technique?.trim() || undefined;
  const finishesSummary =
    finishesApplied.length > 0
      ? ` + ${finishesApplied.map((f) => f.name).join(' + ')}`
      : '';

  const dimsLabel = dimensionsM
    ? ` (${roundHalfUp(dimensionsM.width_m, 2)}×${roundHalfUp(dimensionsM.height_m, 2)} m${
        effectiveInputQuantity > 1 ? ` × ${effectiveInputQuantity} pzas` : ''
      }${
        pricingMethod === 'ROLL_CONSUMPTION' && rollWidthM
          ? ` · rollo ${rollWidthM} m`
          : ''
      })`
    : '';

  const description = `${product.code} · ${product.name}${dimsLabel}${finishesSummary}`;

  const snapshot: CommercialLineSnapshot = {
    price_list_version: priceListVersion,
    product_code: product.code,
    product_name: product.name,
    category: product.category,
    billing_unit: product.billing_unit,
    catalog_base_price: structureBasePrice,
    applied_unit_price: appliedUnitPrice,
    finishes_unit_total: roundHalfUp(finishesUnitTotal, 4),
    effective_unit_price: roundHalfUp(effectiveUnitPriceForDisplay, 2),
    price_source: priceSource,
    pricing_method: product.billing_unit === 'm2' ? pricingMethod : undefined,
    linear_mode: product.billing_unit === 'ml' ? linearMode : undefined,
    dimensions_m: dimensionsM,
    roll_width_m: rollWidthM,
    billable_units_per_piece: roundHalfUp(billableUnitsPerPiece, 4),
    billable_units_total: displayQty,
    quantity: effectiveInputQuantity,
    finishes_applied: finishesApplied,
    finishes_skipped: finishesSkipped,
    discount_percent: discountPercent,
    line_subtotal_before_discount: lineSubtotalBeforeDiscount,
    line_discount_amount: lineDiscountAmount,
    line_subtotal: lineSubtotal,
    warnings,
    nesting: input.nesting ?? undefined,
    structure_mode: structureMode,
    apparel_breakdown: apparelBreakdown,
    promo_technique: promoTechnique,
    computed_at: new Date().toISOString(),
  };

  return {
    id: input.id,
    product_code: product.code,
    description,
    quantity: displayQty,
    unit: unitLabel,
    unit_price: roundHalfUp(effectiveUnitPriceForDisplay, 2),
    subtotal: lineSubtotal,
    discount_amount: lineDiscountAmount,
    price_source: priceSource,
    billing_unit: product.billing_unit,
    finishes_applied: finishesApplied,
    finishes_skipped: finishesSkipped,
    warnings,
    snapshot,
  };
}

/**
 * Calcula una cotización comercial completa con múltiples partidas y unidades mixtas.
 */
export function calculateCommercialQuote(input: CommercialQuoteInput): CommercialQuoteResult {
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new PricingValidationError('La cotización debe incluir al menos una partida.');
  }

  const taxRate = input.tax_rate !== undefined ? input.tax_rate : 0.16;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
    throw new PricingValidationError(`Tasa de IVA inválida (${taxRate}).`);
  }

  const taxMode: TaxMode = input.tax_mode || 'IVA_AGREGADO';
  const globalMarkupPercent = input.global_markup_percent ?? 0;
  if (!Number.isFinite(globalMarkupPercent) || globalMarkupPercent < 0) {
    throw new PricingValidationError(
      `Incremento comercial inválido (${globalMarkupPercent}%). Debe ser >= 0.`
    );
  }
  const globalDiscountMode: DiscountMode = input.global_discount_mode || 'PERCENT';
  const priceListVersion = input.price_list_version ?? 4;

  const lines = input.lines.map((line) => calculateCommercialLine(line, priceListVersion));

  const subtotalBeforeDiscount = roundHalfUp(
    lines.reduce((acc, l) => acc + l.snapshot.line_subtotal_before_discount, 0),
    2
  );
  const lineDiscountsTotal = roundHalfUp(
    lines.reduce((acc, l) => acc + l.discount_amount, 0),
    2
  );
  const subtotalAfterLineDiscounts = roundHalfUp(
    lines.reduce((acc, l) => acc + l.subtotal, 0),
    2
  );

  // Subtotal_con_incremento = Subtotal_base * (1 + incremento_pct / 100)
  const subtotalWithMarkup = roundHalfUp(
    subtotalAfterLineDiscounts * (1 + globalMarkupPercent / 100),
    2
  );
  const globalMarkupAmount = roundHalfUp(subtotalWithMarkup - subtotalAfterLineDiscounts, 2);

  // Descuento global en porcentaje (%) o monto fijo ($ MXN)
  let globalDiscountPercent = 0;
  let globalDiscountAmount = 0;

  if (globalDiscountMode === 'AMOUNT') {
    const rawAmount = input.global_discount_amount ?? 0;
    if (!Number.isFinite(rawAmount) || rawAmount < 0) {
      throw new PricingValidationError(
        `Descuento fijo inválido ($${rawAmount}). Debe ser mayor o igual a $0.00.`
      );
    }
    if (rawAmount > subtotalWithMarkup + 1e-6) {
      throw new PricingValidationError(
        `El descuento comercial ($${roundHalfUp(rawAmount, 2).toFixed(2)}) no puede exceder el subtotal base ($${subtotalWithMarkup.toFixed(2)}).`
      );
    }
    globalDiscountAmount = roundHalfUp(Math.min(rawAmount, subtotalWithMarkup), 2);
    globalDiscountPercent =
      subtotalWithMarkup > 0 ? roundHalfUp((globalDiscountAmount / subtotalWithMarkup) * 100, 2) : 0;
  } else {
    globalDiscountPercent = validateDiscount(input.global_discount_percent, 'subtotal global');
    globalDiscountAmount = roundHalfUp(
      subtotalWithMarkup * (globalDiscountPercent / 100),
      2
    );
  }
  const discountTotal = roundHalfUp(lineDiscountsTotal + globalDiscountAmount, 2);
  const netAfterDiscounts = roundHalfUp(subtotalWithMarkup - globalDiscountAmount, 2);

  let subtotal = netAfterDiscounts;
  let taxAmount = 0;
  let total = netAfterDiscounts;

  if (taxMode === 'IVA_INCLUIDO') {
    // Los montos ya incluyen IVA: desglosar sin duplicar impuesto
    total = netAfterDiscounts;
    subtotal = roundHalfUp(total / (1 + taxRate), 2);
    taxAmount = roundHalfUp(total - subtotal, 2);
  } else {
    subtotal = netAfterDiscounts;
    taxAmount = roundHalfUp(subtotal * taxRate, 2);
    total = roundHalfUp(subtotal + taxAmount, 2);
  }

  return {
    lines,
    subtotal_before_discount: subtotalBeforeDiscount,
    line_discounts_total: lineDiscountsTotal,
    subtotal_after_line_discounts: subtotalAfterLineDiscounts,
    global_markup_percent: globalMarkupPercent,
    global_markup_amount: globalMarkupAmount,
    subtotal_with_markup: subtotalWithMarkup,
    global_discount_mode: globalDiscountMode,
    global_discount_percent: globalDiscountPercent,
    global_discount_amount: globalDiscountAmount,
    discount_total: discountTotal,
    subtotal,
    tax_rate: taxRate,
    tax_mode: taxMode,
    tax_amount: taxAmount,
    total,
  };
}
