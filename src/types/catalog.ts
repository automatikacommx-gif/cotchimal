/**
 * Tipos para el Catálogo Maestro v4 y Motor de Cotización Comercial (Fase 1)
 */

export type BillingUnit = 'm2' | 'ml' | 'sheet' | 'piece' | 'thousand' | 'lot';

export type CatalogStatus = 'TARIFARIO' | 'HISTORICO' | 'PROPUESTO' | 'PENDIENTE';

export type CatalogCategory =
  | 'ecosolvente'
  | 'uv'
  | 'dtf_tpu_especiales'
  | 'rigidos'
  | 'digital_laser'
  | 'acabados'
  | 'offset'
  | 'estructuras'
  | 'playeras'
  | 'promocionales'
  | 'metales_vial';

export type StructurePackageMode = 'COMPLETE' | 'STRUCTURE_ONLY';

export interface ApparelSizeBreakdown {
  CH: number;
  M: number;
  G: number;
  EG: number;
  EEG: number;
}

export interface ApparelPersonalizationInput {
  label: string;
  unit_price: number;
}

export interface ApparelBreakdownSnapshot {
  sizes: ApparelSizeBreakdown;
  qty_standard: number;
  qty_eeg: number;
  total_qty: number;
  eeg_surcharge: number;
  personalization?: ApparelPersonalizationInput | null;
}

export type LengthUnit = 'm' | 'cm' | 'mm' | 'in';

export type M2PricingMethod = 'NET_AREA' | 'ROLL_CONSUMPTION';

export type LinearPricingMode = 'FRACTIONAL' | 'CEIL_METER';

export type PriceSource = 'TARIFARIO' | 'MANUAL' | 'NEGOCIADO';

export type TaxMode = 'IVA_AGREGADO' | 'IVA_INCLUIDO';

export type DiscountMode = 'PERCENT' | 'AMOUNT';

export interface PriceList {
  id?: string;
  version: number;
  name: string;
  effective_date: string;
  is_active: boolean;
}

export interface CatalogProductMetadata {
  /** Acabados o conceptos ya incluidos (evita doble cobro) */
  includes?: string[];
  /** Ancho comercial de rollo en metros (para ROLL_CONSUMPTION o ml) */
  roll_width_m?: number;
  /** Etiqueta de acabado que representa este producto cuando se usa como aditivo */
  finish_tag?: string;
  /** Costo base (Offset por millar) antes del margen de venta */
  base_cost?: number;
  /** Porcentaje de sobreprecio aplicado sobre base_cost (ej. 30%) */
  markup_percent?: number;
  /** Precio de venta calculado (base_cost * (1 + markup_percent/100)) */
  sale_price?: number;
  /** Notas de presentación o formato */
  format_label?: string;
  /** Indica si el costo base requiere verificación contra documento físico de tabla 3.9 */
  needs_verification?: boolean;
  /** Estructuras: tipo de paquete base */
  package_type?: StructurePackageMode;
  /** Estructuras: precio solo estructura sin gráfica */
  structure_only_price?: number;
  /** Estructuras: indica si el paquete base incluye gráfica */
  graphic_included?: boolean;
  /** Playeras: habilita captura por tallas y recargo EEG */
  size_pricing?: boolean;
  /** Playeras: recargo por pieza en talla EEG */
  eeg_surcharge?: number;
  /** Playeras: lista de tallas disponibles */
  sizes?: string[];
  [key: string]: any;
}

export interface CatalogProduct {
  id?: string;
  price_list_id?: string;
  code: string;
  category: CatalogCategory;
  name: string;
  billing_unit: BillingUnit;
  base_price: number;
  status: CatalogStatus;
  nominal_width_m?: number | null;
  nominal_height_m?: number | null;
  metadata?: CatalogProductMetadata;
}

export interface LineFinishInput {
  code?: string;
  name: string;
  unit_price: number;
  /** Etiqueta normalizada: 'laminado', 'corte', 'transfer', 'depilado', 'vinil', etc. */
  tag?: string;
}

export interface CommercialLineInput {
  id?: string;
  product: CatalogProduct;
  quantity: number;
  /** Dimensiones opcionales (obligatorias para m2 si no se pasa directAreaM2) */
  width?: number;
  height?: number;
  dimension_unit?: LengthUnit;
  /** Permite capturar directamente m² totales (ej. 20 + 50 = 70 m² o 507.80 m²) */
  direct_area_m2?: number;
  /** Método de cobro para m2 */
  pricing_method?: M2PricingMethod;
  /** Ancho comercial del rollo en metros (sobrescribe product.nominal_width_m) */
  roll_width_m?: number;
  /** Largo en metros lineales (para ml cuando no viene de width/height) */
  linear_length?: number;
  linear_mode?: LinearPricingMode;
  /** Acabados adicionales a sumar (el motor evita doble cobro automáticamente) */
  finishes?: LineFinishInput[];
  /** Precio unitario manual/negociado que sobrescribe el tarifario */
  override_unit_price?: number;
  price_source?: PriceSource;
  /** Descuento porcentual de partida (0 - 100) */
  discount_percent?: number;
  /** Notas libres de la partida */
  notes?: string;
  /** Desglose de acomodo/aprovechamiento (Fase 2A) para trazabilidad en pricing_snapshot */
  nesting?: Record<string, any> | null;
  /** Estructuras (Fase 2B): paquete completo vs solo estructura */
  structure_mode?: StructurePackageMode;
  /** Playeras (Fase 2B): cantidades por talla */
  apparel_sizes?: Partial<ApparelSizeBreakdown>;
  /** Playeras (Fase 2B): personalización por pieza (DTF, bordado, etc.) */
  apparel_personalization?: ApparelPersonalizationInput | null;
  /** Promocionales (Fase 2B): técnica o nota de personalización */
  promo_technique?: string;
}

export interface CommercialLineSnapshot {
  price_list_version: number;
  product_code: string;
  product_name: string;
  category: CatalogCategory;
  billing_unit: BillingUnit;
  catalog_base_price: number;
  applied_unit_price: number;
  finishes_unit_total: number;
  effective_unit_price: number;
  price_source: PriceSource;
  pricing_method?: M2PricingMethod;
  linear_mode?: LinearPricingMode;
  dimensions_m?: { width_m: number; height_m: number } | null;
  roll_width_m?: number | null;
  billable_units_per_piece: number;
  billable_units_total: number;
  quantity: number;
  finishes_applied: LineFinishInput[];
  finishes_skipped: Array<LineFinishInput & { reason: string }>;
  discount_percent: number;
  line_subtotal_before_discount: number;
  line_discount_amount: number;
  line_subtotal: number;
  warnings: string[];
  nesting?: Record<string, any> | null;
  structure_mode?: StructurePackageMode;
  apparel_breakdown?: ApparelBreakdownSnapshot;
  promo_technique?: string;
  computed_at: string;
}

export interface CommercialLineResult {
  id?: string;
  product_code: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  subtotal: number;
  discount_amount: number;
  price_source: PriceSource;
  billing_unit: BillingUnit;
  finishes_applied: LineFinishInput[];
  finishes_skipped: Array<LineFinishInput & { reason: string }>;
  warnings: string[];
  snapshot: CommercialLineSnapshot;
}

export interface CommercialQuoteInput {
  lines: CommercialLineInput[];
  /** Incremento comercial / markup global porcentual sobre el subtotal base (>= 0) */
  global_markup_percent?: number;
  /** Descuento global porcentual sobre el subtotal con incremento (0 - 100) */
  global_discount_percent?: number;
  /** Modo de descuento global: porcentaje ('PERCENT') o monto fijo MXN ('AMOUNT') */
  global_discount_mode?: DiscountMode;
  /** Monto fijo de descuento global en MXN cuando global_discount_mode === 'AMOUNT' */
  global_discount_amount?: number;
  /** Tasa de IVA (default 0.16) */
  tax_rate?: number;
  /** 'IVA_AGREGADO' suma 16%, 'IVA_INCLUIDO' desglosa sin duplicar */
  tax_mode?: TaxMode;
  price_list_version?: number;
}

export interface CommercialQuoteResult {
  lines: CommercialLineResult[];
  subtotal_before_discount: number;
  line_discounts_total: number;
  subtotal_after_line_discounts: number;
  global_markup_percent: number;
  global_markup_amount: number;
  subtotal_with_markup: number;
  global_discount_mode: DiscountMode;
  global_discount_percent: number;
  global_discount_amount: number;
  discount_total: number;
  /** Base gravable antes de IVA */
  subtotal: number;
  tax_rate: number;
  tax_mode: TaxMode;
  tax_amount: number;
  total: number;
}
