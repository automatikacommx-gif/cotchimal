import {
  BillingUnit,
  CommercialLineInput,
  CommercialLineResult,
  CommercialLineSnapshot,
  CommercialQuoteInput,
  CommercialQuoteResult,
  LengthUnit,
  LineFinishInput,
  PriceSource,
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

function validateDiscount(discountPercent: number | undefined, label: string): number {
  if (discountPercent === undefined || discountPercent === null) return 0;
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new PricingValidationError(
      `Descuento inválido en ${label} (${discountPercent}%). Debe estar entre 0% y 100%.`
    );
  }
  return discountPercent;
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
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new PricingValidationError(
      `Cantidad inválida para ${product.code} (${input.quantity}). Debe ser mayor a 0.`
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

  const hasOverride = input.override_unit_price !== undefined;
  const appliedUnitPrice = hasOverride ? input.override_unit_price! : product.base_price;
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
  let billableUnitsTotal = input.quantity;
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
    billableUnitsTotal = input.quantity;
  }

  // Subtotales y redondeo consistente por partida (ROUND_HALF_UP a 2 decimales)
  const rawSubtotal = billableUnitsTotal * effectiveUnitPrice;
  const lineSubtotalBeforeDiscount = roundHalfUp(rawSubtotal, 2);
  const lineDiscountAmount = roundHalfUp(lineSubtotalBeforeDiscount * (discountPercent / 100), 2);
  const lineSubtotal = roundHalfUp(lineSubtotalBeforeDiscount - lineDiscountAmount, 2);

  if (product.status === 'PROPUESTO') {
    warnings.push(`${product.code} tiene estatus PROPUESTO; verifica el precio antes de enviar al cliente.`);
  }

  const displayQty = roundHalfUp(billableUnitsTotal, 4);
  const unitLabel = getBillingUnitLabel(product.billing_unit);

  const finishesSummary =
    finishesApplied.length > 0
      ? ` + ${finishesApplied.map((f) => f.name).join(' + ')}`
      : '';

  const dimsLabel = dimensionsM
    ? ` (${roundHalfUp(dimensionsM.width_m, 2)}×${roundHalfUp(dimensionsM.height_m, 2)} m${
        input.quantity > 1 ? ` × ${input.quantity} pzas` : ''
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
    catalog_base_price: product.base_price,
    applied_unit_price: appliedUnitPrice,
    finishes_unit_total: roundHalfUp(finishesUnitTotal, 4),
    effective_unit_price: roundHalfUp(effectiveUnitPrice, 2),
    price_source: priceSource,
    pricing_method: product.billing_unit === 'm2' ? pricingMethod : undefined,
    linear_mode: product.billing_unit === 'ml' ? linearMode : undefined,
    dimensions_m: dimensionsM,
    roll_width_m: rollWidthM,
    billable_units_per_piece: roundHalfUp(billableUnitsPerPiece, 4),
    billable_units_total: displayQty,
    quantity: input.quantity,
    finishes_applied: finishesApplied,
    finishes_skipped: finishesSkipped,
    discount_percent: discountPercent,
    line_subtotal_before_discount: lineSubtotalBeforeDiscount,
    line_discount_amount: lineDiscountAmount,
    line_subtotal: lineSubtotal,
    warnings,
    computed_at: new Date().toISOString(),
  };

  return {
    id: input.id,
    product_code: product.code,
    description,
    quantity: displayQty,
    unit: unitLabel,
    unit_price: roundHalfUp(effectiveUnitPrice, 2),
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
  const globalDiscountPercent = validateDiscount(input.global_discount_percent, 'subtotal global');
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

  const globalDiscountAmount = roundHalfUp(
    subtotalAfterLineDiscounts * (globalDiscountPercent / 100),
    2
  );
  const discountTotal = roundHalfUp(lineDiscountsTotal + globalDiscountAmount, 2);
  const netAfterDiscounts = roundHalfUp(subtotalAfterLineDiscounts - globalDiscountAmount, 2);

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
