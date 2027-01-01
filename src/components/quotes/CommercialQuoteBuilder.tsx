import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Copy,
  Grid2x2,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Client, Quote, QuoteItem } from '../../types';
import {
  ApparelSizeBreakdown,
  BillingUnit,
  CatalogProduct,
  CommercialLineInput,
  DiscountMode,
  LengthUnit,
  LinearPricingMode,
  M2PricingMethod,
  PriceList,
  PriceSource,
  StructurePackageMode,
  TaxMode,
} from '../../types/catalog';
import { CATALOG_V4_SEED, PRICE_LIST_V4 } from '../../data/catalogV4Seed';
import {
  CommercialSectionId,
  countProductsBySection,
  filterProductsBySectionAndSearch,
} from '../../data/commercialSections';
import { getCleanProjectTitle } from '../../services/quotePdfService';
import { ensureCommonClientAndSort } from '../../utils/clientUtils';
import { CommercialSectionBar } from '../CommercialSectionBar';
import { catalogService } from '../../services/catalogService';
import { quoteService } from '../../services/quoteService';
import {
  APPAREL_SIZES_ORDER,
  calculateCommercialQuote,
  filterCompatibleFinishCodes,
  formatApparelBreakdownLabel,
  getBillingUnitLabel,
  getCompatibleFinishes,
  getIncludedFinishesNote,
  getSpecialUnitLabel,
  getStructureModeLabel,
  isApparelProduct,
  isPromoProduct,
  isSpecialProduct,
  isStructureProduct,
  normalizeToMeters,
  PricingValidationError,
  roundHalfUp,
  SPECIAL_PRODUCT,
  SPECIAL_PRODUCT_CODE,
  SPECIAL_UNIT_OPTIONS,
} from '../../engine/commercialPricingEngine';
import {
  calculateRollNesting,
  calculateSheetNesting,
  NestingShape,
  RollNestingResult,
  SheetNestingResult,
} from '../../engine/nestingEngine';
import type { PreloadedQuoteLine } from '../SignageVinylCalculator';
import { ImportQuoteModal } from '../ImportQuoteModal';

interface DraftLine {
  uid: string;
  productCode: string;
  quantity: number;
  useDirectArea: boolean;
  directAreaM2: number;
  width: number;
  height: number;
  dimensionUnit: LengthUnit;
  pricingMethod: M2PricingMethod;
  rollWidthM: number;
  linearLength: number;
  linearMode: LinearPricingMode;
  selectedFinishCodes: string[];
  useOverridePrice: boolean;
  overrideUnitPrice: number;
  priceSource: PriceSource;
  discountPercent: number;
  notes: string;
  // Fase 2A: Acomodo / Aprovechamiento
  useNesting: boolean;
  nestingShape: NestingShape;
  nestingPieceWidth: number;
  nestingPieceHeight: number;
  nestingDiameter: number;
  nestingUnit: LengthUnit;
  nestingQuantity: number;
  nestingGapMm: number;
  nestingRollWidthM: number;
  nestingSheetWidthM: number;
  nestingSheetHeightM: number;
  nestingAllowRotation: boolean;
  nestingWastePct: number;
  // Fase 2B: Estructuras, Playeras por talla y Promocionales
  structureMode: StructurePackageMode;
  apparelSizes: ApparelSizeBreakdown;
  apparelPersonalizationLabel: string;
  apparelPersonalizationPrice: number;
  promoTechnique: string;
  specialBillingUnit?: BillingUnit;
}

const APPAREL_PERSONALIZATION_PRESETS: Array<{ label: string; price: number }> = [
  { label: 'Sin impresión', price: 0 },
  { label: 'DTF Frente o Espalda', price: 45 },
  { label: 'DTF Frente y Espalda', price: 80 },
  { label: 'Bordado', price: 65 },
];

interface CommercialQuoteBuilderProps {
  clients: Client[];
  initialClient?: Client | null;
  initialLines?: PreloadedQuoteLine[] | null;
  initialProjectTitle?: string;
  onPreloadConsumed?: () => void;
  onQuoteCreated: (quote: Quote) => void;
  onCancel: () => void;
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info') => void;
  onConfigureClients?: () => void;
}

const makeDefaultLine = (product: CatalogProduct): DraftLine => {
  const special = isSpecialProduct(product);
  return {
    uid: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productCode: product.code,
    quantity: 1,
    useDirectArea: false,
    directAreaM2: 1,
    width: 1,
    height: 1,
    dimensionUnit: 'm',
    pricingMethod: 'NET_AREA',
    rollWidthM: product.nominal_width_m || product.metadata?.roll_width_m || 1.1,
    linearLength: 1,
    linearMode: 'FRACTIONAL',
    selectedFinishCodes: [],
    useOverridePrice: special,
    overrideUnitPrice: special ? 0 : product.base_price,
    priceSource: special ? 'MANUAL' : 'NEGOCIADO',
    discountPercent: 0,
    notes: '',
    useNesting: false,
    nestingShape: 'RECTANGULAR',
    nestingPieceWidth: product.billing_unit === 'sheet' ? 30 : 5,
    nestingPieceHeight: product.billing_unit === 'sheet' ? 40 : 10,
    nestingDiameter: 5,
    nestingUnit: 'cm',
    nestingQuantity: product.billing_unit === 'sheet' ? 12 : 1000,
    nestingGapMm: 5,
    nestingRollWidthM: product.nominal_width_m || product.metadata?.roll_width_m || 1.5,
    nestingSheetWidthM: product.nominal_width_m || 1.22,
    nestingSheetHeightM: product.nominal_height_m || 2.44,
    nestingAllowRotation: true,
    nestingWastePct: 0,
    structureMode: product.metadata?.package_type || 'COMPLETE',
    apparelSizes: { CH: 0, M: 10, G: 0, EG: 0, EEG: 0 },
    apparelPersonalizationLabel: 'Sin impresión',
    apparelPersonalizationPrice: 0,
    promoTechnique: '',
    specialBillingUnit: special ? 'piece' : undefined,
  };
};

const supportsNesting = (product: CatalogProduct): boolean =>
  product.billing_unit === 'm2' ||
  product.billing_unit === 'ml' ||
  product.billing_unit === 'sheet';

const computeLineNesting = (
  line: DraftLine,
  product: CatalogProduct
): RollNestingResult | SheetNestingResult | null => {
  if (!line.useNesting || !supportsNesting(product)) return null;
  try {
    const gapM = line.nestingGapMm / 1000;
    if (product.billing_unit === 'sheet') {
      const pw = normalizeToMeters(line.nestingPieceWidth, line.nestingUnit);
      const ph = normalizeToMeters(line.nestingPieceHeight, line.nestingUnit);
      return calculateSheetNesting({
        sheetWidthM: line.nestingSheetWidthM,
        sheetHeightM: line.nestingSheetHeightM,
        pieceWidthM: pw,
        pieceHeightM: ph,
        gapM,
        quantity: line.nestingQuantity,
        allowRotation: line.nestingAllowRotation,
        wasteReservePct: line.nestingWastePct,
      });
    }

    const dM =
      line.nestingShape === 'CIRCULAR'
        ? normalizeToMeters(line.nestingDiameter, line.nestingUnit)
        : undefined;
    const pw =
      line.nestingShape === 'RECTANGULAR'
        ? normalizeToMeters(line.nestingPieceWidth, line.nestingUnit)
        : undefined;
    const ph =
      line.nestingShape === 'RECTANGULAR'
        ? normalizeToMeters(line.nestingPieceHeight, line.nestingUnit)
        : undefined;

    return calculateRollNesting({
      rollNominalWidthM: line.nestingRollWidthM,
      shape: line.nestingShape,
      pieceWidthM: pw,
      pieceHeightM: ph,
      diameterM: dM,
      gapM,
      quantity: line.nestingQuantity,
      allowRotation: line.nestingAllowRotation,
    });
  } catch (err: any) {
    return {
      ok: false,
      mode: product.billing_unit === 'sheet' ? 'SHEET' : 'ROLL',
      error: err?.message || 'Datos inválidos para cálculo de acomodo.',
    };
  }
};

const MARKUP_PRESETS: Array<{ value: number; label: string }> = [
  { value: 0, label: '0%' },
  { value: 10, label: '+10%' },
  { value: 30, label: '+30% (Señal. / Especial)' },
  { value: 35, label: '+35% (Reflej.)' },
  { value: 50, label: '+50%' },
  { value: 100, label: '+100%' },
  { value: 112, label: '+112% (Vial)' },
];

const DISCOUNT_PRESETS: Array<{ value: number; label: string }> = [
  { value: 0, label: '0%' },
  { value: 5, label: '5%' },
  { value: 10, label: '10% (Cliente frec.)' },
];

export const CommercialQuoteBuilder: React.FC<CommercialQuoteBuilderProps> = ({
  clients,
  initialClient,
  initialLines,
  initialProjectTitle,
  onPreloadConsumed,
  onQuoteCreated,
  onCancel,
  onShowNotification,
  onConfigureClients,
}) => {
  const [priceList, setPriceList] = useState<PriceList>(PRICE_LIST_V4);
  const [products, setProducts] = useState<CatalogProduct[]>(CATALOG_V4_SEED);
  const [catalogSource, setCatalogSource] = useState<'supabase' | 'seed'>('seed');

  const sortedClients = useMemo(
    () => ensureCommonClientAndSort(clients),
    [clients]
  );

  const [selectedClientId, setSelectedClientId] = useState<string>(
    () => initialClient?.id || ensureCommonClientAndSort(clients)[0]?.id || ''
  );
  const [projectTitle, setProjectTitle] = useState('');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  });
  const [observations, setObservations] = useState('');
  const [globalMarkupPercent, setGlobalMarkupPercent] = useState<number>(0);
  const [globalDiscountMode, setGlobalDiscountMode] = useState<DiscountMode>('PERCENT');
  const [globalDiscountPercent, setGlobalDiscountPercent] = useState<number>(0);
  const [globalDiscountFixedAmount, setGlobalDiscountFixedAmount] = useState<number>(0);
  const [taxMode, setTaxMode] = useState<TaxMode>('IVA_AGREGADO');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [activeSection, setActiveSection] = useState<CommercialSectionId>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  const [newProductCode, setNewProductCode] = useState<string>('ECO-003');
  const [lines, setLines] = useState<DraftLine[]>([]);

  useEffect(() => {
    let active = true;
    catalogService.getActiveCatalog().then((res) => {
      if (!active) return;
      setPriceList(res.priceList);
      setProducts(res.products);
      setCatalogSource(res.source);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedClientId && sortedClients.length > 0) {
      setSelectedClientId(initialClient?.id || sortedClients[0].id);
    }
  }, [sortedClients, initialClient, selectedClientId]);

  const allProducts = useMemo(() => {
    const hasSpecial = products.some((p) => p.code.toUpperCase() === SPECIAL_PRODUCT_CODE);
    return hasSpecial ? products : [...products, SPECIAL_PRODUCT];
  }, [products]);

  const buildDraftLinesFromPreloaded = (items: PreloadedQuoteLine[]): DraftLine[] =>
    items.map((item) => {
      const prod =
        allProducts.find((p) => p.code === item.productCode) ||
        CATALOG_V4_SEED.find((p) => p.code === item.productCode) ||
        allProducts[0];
      const base = makeDefaultLine(prod);
      const special = isSpecialProduct(prod);
      return {
        ...base,
        quantity: item.quantity !== undefined ? item.quantity : base.quantity,
        width: item.width !== undefined ? item.width : base.width,
        height: item.height !== undefined ? item.height : base.height,
        dimensionUnit: item.dimensionUnit || base.dimensionUnit,
        linearLength: item.linearLength !== undefined ? item.linearLength : base.linearLength,
        linearMode: item.linearMode || base.linearMode,
        rollWidthM: item.rollWidthM !== undefined ? item.rollWidthM : base.rollWidthM,
        useNesting: special ? false : item.useNesting !== undefined ? item.useNesting : base.useNesting,
        nestingPieceWidth:
          item.nestingPieceWidth !== undefined ? item.nestingPieceWidth : base.nestingPieceWidth,
        nestingPieceHeight:
          item.nestingPieceHeight !== undefined ? item.nestingPieceHeight : base.nestingPieceHeight,
        nestingUnit: item.nestingUnit || base.nestingUnit,
        nestingQuantity:
          item.nestingQuantity !== undefined ? item.nestingQuantity : base.nestingQuantity,
        useOverridePrice: special
          ? true
          : item.useOverridePrice !== undefined
          ? item.useOverridePrice
          : base.useOverridePrice,
        overrideUnitPrice:
          item.overrideUnitPrice !== undefined ? item.overrideUnitPrice : base.overrideUnitPrice,
        priceSource: special ? 'MANUAL' : item.priceSource || base.priceSource,
        specialBillingUnit: special ? item.specialBillingUnit || 'piece' : undefined,
        notes: item.notes || '',
      };
    });

  useEffect(() => {
    if (!initialLines || initialLines.length === 0) return;
    setLines(buildDraftLinesFromPreloaded(initialLines));
    if (initialProjectTitle) {
      setProjectTitle(initialProjectTitle);
    }
    onPreloadConsumed?.();
  }, [initialLines, initialProjectTitle, onPreloadConsumed, products]);

  const handleImportedLines = (imported: PreloadedQuoteLine[], suggestedTitle: string) => {
    const newDraftLines = buildDraftLinesFromPreloaded(imported);
    setLines((prev) => {
      const isFreshDefault =
        prev.length === 1 &&
        !prev[0].notes &&
        prev[0].quantity === 1 &&
        prev[0].width === 1 &&
        prev[0].height === 1 &&
        !prev[0].useNesting &&
        prev[0].selectedFinishCodes.length === 0;
      return isFreshDefault ? newDraftLines : [...prev, ...newDraftLines];
    });
    if (suggestedTitle) {
      setProjectTitle((prev) => (prev.trim() ? prev : suggestedTitle));
    }
    onShowNotification(
      `${newDraftLines.length} partida(s) importada(s) al cotizador. Verifica medidas y precios antes de generar.`,
      'success'
    );
  };

  const productMap = useMemo(() => {
    const map = new Map<string, CatalogProduct>();
    for (const p of allProducts) map.set(p.code, p);
    return map;
  }, [allProducts]);

  const sectionCounts = useMemo(() => countProductsBySection(allProducts), [allProducts]);

  const filteredCatalog = useMemo(
    () => filterProductsBySectionAndSearch(allProducts, activeSection, productSearch),
    [allProducts, activeSection, productSearch]
  );

  useEffect(() => {
    if (
      filteredCatalog.length > 0 &&
      !filteredCatalog.some((p) => p.code === newProductCode)
    ) {
      setNewProductCode(filteredCatalog[0].code);
    }
  }, [filteredCatalog, newProductCode]);

  const updateLine = (uid: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  };

  const toggleFinish = (uid: string, finishCode: string) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.uid !== uid) return l;
        const exists = l.selectedFinishCodes.includes(finishCode);
        return {
          ...l,
          selectedFinishCodes: exists
            ? l.selectedFinishCodes.filter((c) => c !== finishCode)
            : [...l.selectedFinishCodes, finishCode],
        };
      })
    );
  };

  const handleAddLine = () => {
    const prod = filteredCatalog.find((p) => p.code === newProductCode) || filteredCatalog[0];
    if (!prod) return;
    setLines((prev) => [...prev, makeDefaultLine(prod)]);
  };

  const handleDuplicateLine = (uid: string) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.uid === uid);
      if (idx === -1) return prev;
      const source = prev[idx];
      const clone: DraftLine = {
        ...source,
        uid: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        selectedFinishCodes: [...source.selectedFinishCodes],
        apparelSizes: { ...source.apparelSizes },
      };
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
    onShowNotification('Partida duplicada. Ajusta cantidad y precio según requieras.', 'info');
  };

  const handleRemoveLine = (uid: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.uid !== uid) : prev));
  };

  const nestingByLine = useMemo(() => {
    const map = new Map<string, RollNestingResult | SheetNestingResult | null>();
    for (const line of lines) {
      const product = productMap.get(line.productCode) || products[0];
      map.set(line.uid, computeLineNesting(line, product));
    }
    return map;
  }, [lines, productMap, products]);

  const { calculation, calcError } = useMemo(() => {
    if (lines.length === 0) {
      return { calculation: null, calcError: null };
    }
    try {
      const engineLines: CommercialLineInput[] = lines.map((line) => {
        const baseProduct = productMap.get(line.productCode) || allProducts[0];
        const special = isSpecialProduct(baseProduct);
        const product: CatalogProduct = special
          ? { ...baseProduct, billing_unit: line.specialBillingUnit || 'piece' }
          : baseProduct;
        const compatibleCodes = new Set(
          getCompatibleFinishes(product, products).map((f) => f.code)
        );
        const finishes = line.selectedFinishCodes
          .filter((code) => compatibleCodes.has(code))
          .map((code) => productMap.get(code))
          .filter((p): p is CatalogProduct => Boolean(p))
          .map((f) => ({
            code: f.code,
            name: f.name,
            unit_price: f.base_price,
            tag: f.metadata?.finish_tag,
          }));

        const nesting = nestingByLine.get(line.uid) || null;
        if (nesting && !nesting.ok) {
          throw new PricingValidationError(`${product.code}: ${nesting.error}`);
        }

        if (nesting && nesting.ok) {
          if (product.billing_unit === 'm2' && nesting.mode === 'ROLL') {
            return {
              id: line.uid,
              product,
              quantity: 1,
              direct_area_m2: nesting.consumedAreaM2,
              dimension_unit: 'm',
              pricing_method: 'ROLL_CONSUMPTION',
              roll_width_m: nesting.rollNominalWidthM,
              finishes,
              override_unit_price: line.useOverridePrice ? line.overrideUnitPrice : undefined,
              price_source: line.useOverridePrice ? line.priceSource : 'TARIFARIO',
              discount_percent: line.discountPercent,
              notes: line.notes,
              nesting,
            };
          }
          if (product.billing_unit === 'ml' && nesting.mode === 'ROLL') {
            return {
              id: line.uid,
              product,
              quantity: 1,
              linear_length: nesting.lengthM,
              dimension_unit: 'm',
              linear_mode: line.linearMode,
              roll_width_m: nesting.rollNominalWidthM,
              finishes,
              override_unit_price: line.useOverridePrice ? line.overrideUnitPrice : undefined,
              price_source: line.useOverridePrice ? line.priceSource : 'TARIFARIO',
              discount_percent: line.discountPercent,
              notes: line.notes,
              nesting,
            };
          }
          if (product.billing_unit === 'sheet' && nesting.mode === 'SHEET') {
            return {
              id: line.uid,
              product,
              quantity: nesting.purchaseSheets,
              finishes,
              override_unit_price: line.useOverridePrice ? line.overrideUnitPrice : undefined,
              price_source: line.useOverridePrice ? line.priceSource : 'TARIFARIO',
              discount_percent: line.discountPercent,
              notes: line.notes,
              nesting,
            };
          }
        }

        const structureMode: StructurePackageMode | undefined = isStructureProduct(product)
          ? line.structureMode
          : undefined;
        const apparelActive = isApparelProduct(product);
        const promoActive = isPromoProduct(product);

        return {
          id: line.uid,
          product,
          quantity: line.quantity,
          width: !line.useDirectArea && product.billing_unit === 'm2' ? line.width : undefined,
          height: !line.useDirectArea && product.billing_unit === 'm2' ? line.height : undefined,
          dimension_unit: line.dimensionUnit,
          direct_area_m2:
            line.useDirectArea && product.billing_unit === 'm2' ? line.directAreaM2 : undefined,
          pricing_method: line.pricingMethod,
          roll_width_m: line.pricingMethod === 'ROLL_CONSUMPTION' ? line.rollWidthM : undefined,
          linear_length: product.billing_unit === 'ml' ? line.linearLength : undefined,
          linear_mode: line.linearMode,
          finishes,
          override_unit_price: special
            ? line.overrideUnitPrice
            : line.useOverridePrice
            ? line.overrideUnitPrice
            : undefined,
          price_source: special
            ? 'MANUAL'
            : line.useOverridePrice
            ? line.priceSource
            : 'TARIFARIO',
          discount_percent: line.discountPercent,
          notes: line.notes,
          structure_mode: structureMode,
          apparel_sizes: apparelActive ? line.apparelSizes : undefined,
          apparel_personalization: apparelActive
            ? {
                label: line.apparelPersonalizationLabel,
                unit_price: line.apparelPersonalizationPrice,
              }
            : undefined,
          promo_technique: promoActive ? line.promoTechnique : undefined,
        };
      });

      const res = calculateCommercialQuote({
        lines: engineLines,
        global_markup_percent: globalMarkupPercent,
        global_discount_mode: globalDiscountMode,
        global_discount_percent: globalDiscountMode === 'PERCENT' ? globalDiscountPercent : undefined,
        global_discount_amount: globalDiscountMode === 'AMOUNT' ? globalDiscountFixedAmount : undefined,
        tax_rate: 0.16,
        tax_mode: taxMode,
        price_list_version: priceList.version,
      });
      return { calculation: res, calcError: null };
    } catch (err: any) {
      return {
        calculation: null,
        calcError:
          err instanceof PricingValidationError
            ? err.message
            : err?.message || 'Error calculando cotización.',
      };
    }
  }, [
    lines,
    productMap,
    products,
    allProducts,
    nestingByLine,
    globalMarkupPercent,
    globalDiscountMode,
    globalDiscountPercent,
    globalDiscountFixedAmount,
    taxMode,
    priceList.version,
  ]);

  const hasZeroPriceLine = useMemo(() => {
    if (lines.length === 0) return false;
    const hasSpecialZero = lines.some((l) => {
      const prod = productMap.get(l.productCode);
      return (
        prod &&
        isSpecialProduct(prod) &&
        (!Number.isFinite(l.overrideUnitPrice) || l.overrideUnitPrice <= 0)
      );
    });
    if (hasSpecialZero) return true;
    if (!calculation) return false;
    return calculation.lines.some((l) => !Number.isFinite(l.unit_price) || l.unit_price <= 0);
  }, [lines, productMap, calculation]);

  const handleSave = async (isDraft: boolean) => {
    if (!selectedClientId) {
      onShowNotification('Selecciona un cliente registrado antes de guardar.', 'error');
      return;
    }
    if (lines.length === 0) {
      onShowNotification('Agrega al menos una partida antes de guardar la cotización.', 'error');
      return;
    }
    if (!calculation) {
      onShowNotification(calcError || 'Corrige los errores de validación antes de guardar.', 'error');
      return;
    }
    if (!isDraft && hasZeroPriceLine) {
      onShowNotification(
        'Hay partida(s) con precio $0.00. Asigna el precio unitario manual antes de generar la cotización o el PDF.',
        'error'
      );
      return;
    }

    const titleToSave =
      projectTitle.trim() ||
      getCleanProjectTitle({
        project_title: '',
        items: calculation.lines.map((l) => ({
          description: l.product_name,
          quantity: l.quantity,
          unit: l.billing_unit,
          unit_price: l.unit_price,
          subtotal: l.subtotal,
        })),
      });

    // Aplicar incremento comercial (markup) directamente en el precio final de venta
    // para que el PDF del cliente NUNCA exponga el porcentaje interno de margen.
    const markupFactor = 1 + globalMarkupPercent / 100;
    let allocatedMarkupSum = 0;

    const quoteItems: Omit<QuoteItem, 'id' | 'quote_id'>[] = calculation.lines.map((l, i) => {
      let saleSubtotal = l.subtotal;
      let saleUnitPrice = l.unit_price;

      if (globalMarkupPercent > 0) {
        if (i === calculation.lines.length - 1) {
          saleSubtotal = roundHalfUp(calculation.subtotal_with_markup - allocatedMarkupSum, 2);
        } else {
          saleSubtotal = roundHalfUp(l.subtotal * markupFactor, 2);
          allocatedMarkupSum = roundHalfUp(allocatedMarkupSum + saleSubtotal, 2);
        }
        saleUnitPrice =
          l.quantity > 0 ? roundHalfUp(saleSubtotal / l.quantity, 2) : roundHalfUp(l.unit_price * markupFactor, 2);
      }

      return {
        description: l.description,
        quantity: l.quantity,
        unit:
          l.product_code === SPECIAL_PRODUCT_CODE
            ? getSpecialUnitLabel(l.billing_unit)
            : l.unit,
        unit_price: saleUnitPrice,
        subtotal: saleSubtotal,
        substrate_finishing: [
          l.price_source !== 'TARIFARIO' ? `Precio ${l.price_source}` : `Tarifario v${priceList.version}`,
          l.snapshot.structure_mode ? getStructureModeLabel(l.snapshot.structure_mode) : '',
          l.snapshot.apparel_breakdown
            ? formatApparelBreakdownLabel(l.snapshot.apparel_breakdown)
            : '',
          l.snapshot.promo_technique || '',
          l.finishes_applied.length > 0
            ? `Acabados: ${l.finishes_applied.map((f) => f.name).join(', ')}`
            : '',
          lines[lines.findIndex((dl) => dl.uid === l.id)]?.notes?.trim() || '',
        ]
          .filter(Boolean)
          .join(' · '),
        product_code: l.product_code,
        billing_unit: l.billing_unit,
        price_source: l.price_source,
        discount_percent: l.snapshot.discount_percent,
        pricing_snapshot: {
          ...l.snapshot,
          global_markup_percent: globalMarkupPercent > 0 ? globalMarkupPercent : undefined,
          global_discount_mode: calculation.global_discount_amount > 0 ? globalDiscountMode : undefined,
          global_discount_percent:
            calculation.global_discount_amount > 0 && globalDiscountMode === 'PERCENT'
              ? calculation.global_discount_percent
              : undefined,
          global_discount_amount:
            calculation.global_discount_amount > 0 ? calculation.global_discount_amount : undefined,
        },
      };
    });

    setIsSubmitting(true);
    try {
      const { data, error } = await quoteService.createQuote(
        {
          client_id: selectedClientId,
          project_title: titleToSave,
          project_type: 'comercial_v4',
          status: isDraft ? 'borrador' : 'enviada',
          subtotal: calculation.subtotal,
          tax_rate: 16,
          tax_amount: calculation.tax_amount,
          discount_amount: calculation.discount_total,
          total: calculation.total,
          currency: 'MXN',
          valid_until: validUntil,
          tax_mode: taxMode,
          technical_notes:
            `Motor Comercial Tarifario v${priceList.version} (${taxMode})` +
            (observations.trim() ? ` | ${observations.trim()}` : ''),
          observations: observations.trim() || undefined,
        },
        quoteItems
      );

      if (error || !data) {
        throw new Error(error || 'No se pudo guardar la cotización.');
      }

      onShowNotification(
        isDraft
          ? `Borrador ${data.quote_number} guardado con snapshot v${priceList.version}`
          : `Cotización ${data.quote_number} generada con éxito`,
        'success'
      );
      onQuoteCreated(data);
    } catch (err: any) {
      onShowNotification(err?.message || 'Error guardando cotización', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Header del motor */}
      <div className="bg-white rounded-3xl border border-[#DEE4DF] p-5 sm:p-6 shadow-2xs flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5E9] text-[#0F5132] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Cotización Comercial Multi-Partida
              </h2>
              <p className="text-xs text-slate-500">
                {priceList.name} · Vigencia {priceList.effective_date} ({products.length} productos)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Importar PDF / WhatsApp</span>
            </button>

            <span
              className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full border ${
                catalogSource === 'supabase'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {catalogSource === 'supabase' ? 'Catálogo Supabase v4' : 'Catálogo Local v4 (Seed)'}
            </span>
          </div>
        </div>

        {/* Cliente, proyecto, vigencia */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" /> Cliente
            </label>
            {sortedClients.length > 0 ? (
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#198754]"
              >
                {sortedClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                onClick={onConfigureClients}
                className="px-3 py-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-bold text-left cursor-pointer"
              >
                Sin clientes registrados — Ir a Clientes
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase">Título / Proyecto</label>
            <input
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="Ej. Lonas promocionales, Volantes campaña..."
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#198754]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Vigencia
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#198754]"
            />
          </div>
        </div>
      </div>

      {/* Selector visual por Secciones Comerciales para agregar nueva partida */}
      <div className="bg-white rounded-2xl border border-[#DEE4DF] p-4 sm:p-5 flex flex-col gap-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Secciones Comerciales
          </span>
          <span className="text-[11px] text-slate-400">
            {filteredCatalog.length} producto{filteredCatalog.length === 1 ? '' : 's'} visible{filteredCatalog.length === 1 ? '' : 's'} · cambiar de sección conserva tus partidas
          </span>
        </div>

        <CommercialSectionBar
          activeSection={activeSection}
          counts={sectionCounts}
          onSelect={(sec) => {
            setActiveSection(sec);
            const next = filterProductsBySectionAndSearch(allProducts, sec, productSearch);
            if (next.length > 0 && !next.some((p) => p.code === newProductCode)) {
              setNewProductCode(next[0].code);
            }
          }}
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-col gap-1 w-full sm:w-64">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Buscar rápido</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Ej. micro, volante, lona..."
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:border-[#166534]"
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 w-full flex-1 min-w-0">
            <label className="text-[10px] font-bold text-slate-500 uppercase">
              Producto del Tarifario v{priceList.version}
            </label>
            <select
              value={filteredCatalog.some((p) => p.code === newProductCode) ? newProductCode : ''}
              onChange={(e) => setNewProductCode(e.target.value)}
              disabled={filteredCatalog.length === 0}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#166534] disabled:opacity-60"
            >
              {filteredCatalog.length === 0 ? (
                <option value="">Sin productos que coincidan con la búsqueda</option>
              ) : (
                filteredCatalog.map((p) => (
                  <option key={p.code} value={p.code}>
                    {isSpecialProduct(p)
                      ? `${p.code} · ${p.name} (Precio manual)`
                      : `${p.code} · ${p.name}${p.metadata?.format_label ? ` (${p.metadata.format_label})` : ''} — $${p.base_price.toFixed(2)}/${getBillingUnitLabel(p.billing_unit)}${p.status !== 'TARIFARIO' ? ` [${p.status}]` : ''}`}
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={handleAddLine}
            disabled={filteredCatalog.length === 0}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" /> Agregar partida
          </button>
        </div>
      </div>

      {/* Partidas */}
      <div className="flex flex-col gap-3">
        {lines.length === 0 && (
          <div className="bg-white/70 rounded-2xl border-2 border-dashed border-[#C9DDD0] px-6 py-10 flex flex-col items-center justify-center text-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF5F0] text-[#166534] flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 max-w-md leading-relaxed">
              Aún no hay partidas en esta cotización. Selecciona un producto arriba y presiona &apos;+ Agregar partida&apos;, o usa el importador con IA.
            </p>
          </div>
        )}
        {lines.map((line, idx) => {
          const baseProd = productMap.get(line.productCode) || allProducts[0];
          const isSpecial = isSpecialProduct(baseProd);
          const prod: CatalogProduct = isSpecial
            ? { ...baseProd, billing_unit: line.specialBillingUnit || 'piece' }
            : baseProd;
          const computed = calculation?.lines[idx];
          const applicableFinishes = getCompatibleFinishes(prod, products);
          const includedFinishesNote = getIncludedFinishesNote(prod);
          const canNest = !isSpecial && supportsNesting(prod);
          const nestingResult = nestingByLine.get(line.uid) || null;
          const isStructure = isStructureProduct(prod);
          const isApparel = isApparelProduct(prod);
          const isPromo = isPromoProduct(prod);
          const structureEffectiveBase =
            isStructure &&
            line.structureMode === 'STRUCTURE_ONLY' &&
            prod.metadata?.structure_only_price !== undefined
              ? Number(prod.metadata.structure_only_price)
              : prod.base_price;

          return (
            <div
              key={line.uid}
              className="bg-white rounded-2xl border border-[#DEE4DF] p-4 sm:p-5 flex flex-col gap-3 shadow-2xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="flex-1 min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0F5132]">
                      {prod.code}
                    </span>
                    <select
                      value={line.productCode}
                      onChange={(e) => {
                        const next = productMap.get(e.target.value);
                        if (next) {
                          const nextIsSpecial = isSpecialProduct(next);
                          updateLine(line.uid, {
                            productCode: next.code,
                            rollWidthM: next.nominal_width_m || next.metadata?.roll_width_m || 1.1,
                            useOverridePrice: nextIsSpecial ? true : false,
                            overrideUnitPrice: nextIsSpecial ? 0 : next.base_price,
                            priceSource: nextIsSpecial ? 'MANUAL' : 'NEGOCIADO',
                            specialBillingUnit: nextIsSpecial ? 'piece' : undefined,
                            useNesting: !nextIsSpecial && supportsNesting(next) ? line.useNesting : false,
                            nestingRollWidthM:
                              next.nominal_width_m || next.metadata?.roll_width_m || 1.5,
                            nestingSheetWidthM: next.nominal_width_m || 1.22,
                            nestingSheetHeightM: next.nominal_height_m || 2.44,
                            structureMode: next.metadata?.package_type || 'COMPLETE',
                            selectedFinishCodes: filterCompatibleFinishCodes(
                              line.selectedFinishCodes,
                              next,
                              products
                            ),
                          });
                        }
                      }}
                      className="text-sm font-bold text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:outline-none focus:border-[#198754] max-w-full"
                    >
                      {allProducts.map((p) => (
                        <option key={p.code} value={p.code}>
                          {isSpecialProduct(p)
                            ? `${p.name} (Precio manual)`
                            : `${p.name} ($${p.base_price.toFixed(2)}/${getBillingUnitLabel(p.billing_unit)})`}
                        </option>
                      ))}
                    </select>
                    {isSpecial && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                        Trabajo Especial
                      </span>
                    )}
                    {prod.status !== 'TARIFARIO' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {prod.status}
                      </span>
                    )}
                    {prod.category === 'offset' && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200"
                        title="El precio unitario de Offset ya incluye el 30% de margen comercial; evita aplicar otro incremento encima."
                      >
                        Margen incluido en tarifario
                      </span>
                    )}
                    {prod.metadata?.includes && prod.metadata.includes.length > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                        Incluye: {prod.metadata.includes.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-start gap-1.5">
                    <textarea
                      rows={1}
                      value={line.notes}
                      onChange={(e) => updateLine(line.uid, { notes: e.target.value })}
                      placeholder="Nota o especificación para el PDF (opcional)..."
                      aria-label={`Nota de partida ${idx + 1}`}
                      className={`w-full text-[11px] rounded-lg px-2.5 py-1.5 font-medium resize-y min-h-[28px] max-h-20 focus:outline-none transition-colors ${
                        line.notes.trim()
                          ? 'text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] focus:border-[#166534]'
                          : 'text-slate-600 bg-slate-50 border border-slate-200 placeholder-slate-400 focus:bg-white focus:border-[#166534]'
                      }`}
                    />
                    {line.notes && (
                      <button
                        type="button"
                        onClick={() => updateLine(line.uid, { notes: '' })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                        title="Limpiar nota"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t border-slate-100 sm:border-t-0">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-slate-400 uppercase block font-bold">Subtotal partida</span>
                    <span className="font-mono text-sm font-black text-[#0F5132]">
                      ${computed ? computed.subtotal.toFixed(2) : '—'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicateLine(line.uid)}
                      className="p-2 rounded-lg text-slate-400 hover:text-[#166534] hover:bg-[#E8F5E9] cursor-pointer"
                      title="Duplicar partida"
                      aria-label={`Duplicar partida ${idx + 1}`}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.uid)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Eliminar partida"
                      aria-label={`Eliminar partida ${idx + 1}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Switch opcional: Calcular por acomodo (Etiquetas / Piezas) */}
              {canNest && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(line.uid, {
                        useNesting: !line.useNesting,
                        nestingRollWidthM:
                          prod.nominal_width_m || prod.metadata?.roll_width_m || line.nestingRollWidthM || 1.5,
                        nestingSheetWidthM: prod.nominal_width_m || line.nestingSheetWidthM || 1.22,
                        nestingSheetHeightM: prod.nominal_height_m || line.nestingSheetHeightM || 2.44,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      line.useNesting
                        ? 'bg-[#166534] text-white border-[#166534]'
                        : 'bg-[#F8FAF8] text-[#166534] border-[#C9DDD0] hover:bg-[#E8F5E9]'
                    }`}
                  >
                    <Grid2x2 className="w-3.5 h-3.5" />
                    <span>Calcular por acomodo (Etiquetas / Piezas)</span>
                  </button>
                  {line.useNesting && prod.billing_unit === 'ml' && (
                    <select
                      value={line.linearMode}
                      onChange={(e) =>
                        updateLine(line.uid, { linearMode: e.target.value as LinearPricingMode })
                      }
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold"
                      title="Modo de cobro en metros lineales"
                    >
                      <option value="FRACTIONAL">Cobro ML fraccional</option>
                      <option value="CEIL_METER">Cobro metro cerrado ↑</option>
                    </select>
                  )}
                </div>
              )}

              {/* Panel de acomodo en Rollo (m² / ml) */}
              {canNest && line.useNesting && (prod.billing_unit === 'm2' || prod.billing_unit === 'ml') && (
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#C9DDD0] flex flex-col gap-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Forma</label>
                      <select
                        value={line.nestingShape}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingShape: e.target.value as NestingShape })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="RECTANGULAR">Rectangular</option>
                        <option value="CIRCULAR">Circular</option>
                      </select>
                    </div>

                    {line.nestingShape === 'CIRCULAR' ? (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Diámetro</label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.nestingDiameter}
                          onChange={(e) =>
                            updateLine(line.uid, { nestingDiameter: Number(e.target.value) })
                          }
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho pza</label>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.nestingPieceWidth}
                            onChange={(e) =>
                              updateLine(line.uid, { nestingPieceWidth: Number(e.target.value) })
                            }
                            className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Alto pza</label>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.nestingPieceHeight}
                            onChange={(e) =>
                              updateLine(line.uid, { nestingPieceHeight: Number(e.target.value) })
                            }
                            className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                          />
                        </div>
                      </>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Unidad</label>
                      <select
                        value={line.nestingUnit}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingUnit: e.target.value as LengthUnit })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="m">m</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Piezas</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={line.nestingQuantity}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingQuantity: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Sep. (mm)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={line.nestingGapMm}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingGapMm: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Rollo (m)</label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.01"
                        value={line.nestingRollWidthM}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingRollWidthM: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Desc. %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={line.discountPercent}
                        onChange={(e) =>
                          updateLine(line.uid, { discountPercent: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={line.nestingAllowRotation}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingAllowRotation: e.target.checked })
                        }
                      />
                      <span>Permitir giro 90°</span>
                    </label>

                    {nestingResult && nestingResult.ok && nestingResult.mode === 'ROLL' ? (
                      <div className="px-2.5 py-1 rounded-lg bg-white border border-[#BBF7D0] text-[#166534] font-mono font-bold">
                        {nestingResult.columns} cols × {nestingResult.rows} filas · Largo:{' '}
                        {nestingResult.lengthM.toFixed(2)} m · Consumo:{' '}
                        {nestingResult.consumedAreaM2.toFixed(2)} m² · Aprovechamiento:{' '}
                        {nestingResult.efficiencyPct.toFixed(1)}% (Desperdicio:{' '}
                        {nestingResult.wastePct.toFixed(1)}%)
                        {nestingResult.rotated ? ' · Girado 90°' : ''}
                      </div>
                    ) : nestingResult && !nestingResult.ok ? (
                      <div className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{nestingResult.error}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Panel de acomodo en Hoja / Placa (sheet) */}
              {canNest && line.useNesting && prod.billing_unit === 'sheet' && (
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#C9DDD0] flex flex-col gap-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Hoja A (m)</label>
                      <input
                        type="number"
                        min="0.05"
                        step="0.01"
                        value={line.nestingSheetWidthM}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingSheetWidthM: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Hoja H (m)</label>
                      <input
                        type="number"
                        min="0.05"
                        step="0.01"
                        value={line.nestingSheetHeightM}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingSheetHeightM: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho pza</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={line.nestingPieceWidth}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingPieceWidth: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Alto pza</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={line.nestingPieceHeight}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingPieceHeight: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Unidad</label>
                      <select
                        value={line.nestingUnit}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingUnit: e.target.value as LengthUnit })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="m">m</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Piezas</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={line.nestingQuantity}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingQuantity: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Sep. (mm)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={line.nestingGapMm}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingGapMm: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Merma %</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={line.nestingWastePct}
                        onChange={(e) =>
                          updateLine(line.uid, { nestingWastePct: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={line.nestingAllowRotation}
                          onChange={(e) =>
                            updateLine(line.uid, { nestingAllowRotation: e.target.checked })
                          }
                        />
                        <span>Permitir giro 90°</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
                        <span>Desc. %:</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={line.discountPercent}
                          onChange={(e) =>
                            updateLine(line.uid, { discountPercent: Number(e.target.value) })
                          }
                          className="w-16 px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-mono font-bold"
                        />
                      </label>
                    </div>

                    {nestingResult && nestingResult.ok && nestingResult.mode === 'SHEET' ? (
                      <div className="px-2.5 py-1 rounded-lg bg-white border border-[#BBF7D0] text-[#166534] font-mono font-bold">
                        {nestingResult.piecesPerSheet} pzas/hoja · {nestingResult.purchaseSheets} hoja(s) necesaria(s)
                        {nestingResult.wasteReservePct > 0
                          ? ` (${nestingResult.netSheets} netas + ${nestingResult.wasteReservePct}% merma)`
                          : ''}{' '}
                        · Aprovechamiento: {nestingResult.efficiencyPct.toFixed(1)}%
                        {nestingResult.rotated ? ' · Girado 90°' : ''}
                      </div>
                    ) : nestingResult && !nestingResult.ok ? (
                      <div className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{nestingResult.error}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Estructuras y Paquetes (EST-*): Paquete completo vs Solo estructura */}
              {isStructure && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() =>
                        updateLine(line.uid, {
                          structureMode: 'COMPLETE',
                          overrideUnitPrice: prod.base_price,
                        })
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        line.structureMode === 'COMPLETE'
                          ? 'bg-[#166534] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Paquete completo (Estructura + Gráfica) · ${prod.base_price.toFixed(2)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLine(line.uid, {
                          structureMode: 'STRUCTURE_ONLY',
                          overrideUnitPrice:
                            prod.metadata?.structure_only_price !== undefined
                              ? Number(prod.metadata.structure_only_price)
                              : prod.base_price,
                        })
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        line.structureMode === 'STRUCTURE_ONLY'
                          ? 'bg-[#166534] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Solo estructura · $
                      {Number(prod.metadata?.structure_only_price ?? prod.base_price).toFixed(2)}
                    </button>
                  </div>
                  {line.structureMode === 'COMPLETE' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      Incluye gráfica impresa
                    </span>
                  )}
                </div>
              )}

              {/* Captura por Tallas y Personalización en Playeras (PLA-*) */}
              {isApparel && (
                <div className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#C9DDD0] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#166534] uppercase tracking-wider">
                      Captura por Tallas (Recargo EEG: +${Number(prod.metadata?.eeg_surcharge ?? 0).toFixed(2)}/pza)
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#0F5132]">
                      {(() => {
                        const qtyStd =
                          line.apparelSizes.CH +
                          line.apparelSizes.M +
                          line.apparelSizes.G +
                          line.apparelSizes.EG;
                        const qtyEeg = line.apparelSizes.EEG;
                        return `${qtyStd} est. + ${qtyEeg} EEG = ${qtyStd + qtyEeg} pzas`;
                      })()}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {APPAREL_SIZES_ORDER.map((size) => (
                      <div key={size} className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-600 uppercase text-center">
                          {size}
                          {size === 'EEG' && (
                            <span className="ml-1 text-amber-700">
                              (+${Number(prod.metadata?.eeg_surcharge ?? 0)})
                            </span>
                          )}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={line.apparelSizes[size]}
                          onChange={(e) =>
                            updateLine(line.uid, {
                              apparelSizes: {
                                ...line.apparelSizes,
                                [size]: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className={`px-2 py-1.5 bg-white border rounded-lg text-xs font-mono font-bold text-center ${
                            size === 'EEG' ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'
                          }`}
                        />
                      </div>
                    ))}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase text-center">
                        Desc. %
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={line.discountPercent}
                        onChange={(e) =>
                          updateLine(line.uid, { discountPercent: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-center"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-2.5 pt-1 border-t border-[#DDE8E0]">
                    <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">
                        Personalización por pieza
                      </label>
                      <select
                        value={line.apparelPersonalizationLabel}
                        onChange={(e) => {
                          const preset = APPAREL_PERSONALIZATION_PRESETS.find(
                            (p) => p.label === e.target.value
                          );
                          updateLine(line.uid, {
                            apparelPersonalizationLabel: e.target.value,
                            apparelPersonalizationPrice: preset ? preset.price : 0,
                          });
                        }}
                        className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        {APPAREL_PERSONALIZATION_PRESETS.map((preset) => (
                          <option key={preset.label} value={preset.label}>
                            {preset.label} (+${preset.price})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1 w-28">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">
                        +$ / pieza
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={line.apparelPersonalizationPrice}
                        onChange={(e) =>
                          updateLine(line.uid, {
                            apparelPersonalizationPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Controles de cantidad y dimensiones (ocultos cuando el acomodo o las tallas controlan la cantidad) */}
              {!(canNest && line.useNesting) && !isApparel && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    {prod.billing_unit === 'thousand'
                      ? 'Millares'
                      : prod.billing_unit === 'sheet'
                      ? 'Hojas'
                      : prod.billing_unit === 'ml'
                      ? 'Piezas / Tramos'
                      : 'Cantidad'}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={line.quantity}
                    onChange={(e) => updateLine(line.uid, { quantity: Number(e.target.value) })}
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                  />
                </div>

                {isSpecial && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Unidad
                    </label>
                    <select
                      value={line.specialBillingUnit || 'piece'}
                      onChange={(e) =>
                        updateLine(line.uid, {
                          specialBillingUnit: e.target.value as BillingUnit,
                        })
                      }
                      aria-label={`Unidad de trabajo especial partida ${idx + 1}`}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                    >
                      {SPECIAL_UNIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {prod.billing_unit === 'm2' && (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Modo Área</label>
                      <select
                        value={line.useDirectArea ? 'direct' : line.pricingMethod}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'direct') {
                            updateLine(line.uid, { useDirectArea: true, pricingMethod: 'NET_AREA' });
                          } else {
                            updateLine(line.uid, {
                              useDirectArea: false,
                              pricingMethod: v as M2PricingMethod,
                            });
                          }
                        }}
                        className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="NET_AREA">Área neta</option>
                        <option value="ROLL_CONSUMPTION">Rollo completo</option>
                        <option value="direct">m² directos</option>
                      </select>
                    </div>

                    {line.useDirectArea ? (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">m² totales</label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.directAreaM2}
                          onChange={(e) => updateLine(line.uid, { directAreaM2: Number(e.target.value) })}
                          className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho</label>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.width}
                            onChange={(e) => updateLine(line.uid, { width: Number(e.target.value) })}
                            className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Alto</label>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.height}
                            onChange={(e) => updateLine(line.uid, { height: Number(e.target.value) })}
                            className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Unidad</label>
                          <select
                            value={line.dimensionUnit}
                            onChange={(e) =>
                              updateLine(line.uid, { dimensionUnit: e.target.value as LengthUnit })
                            }
                            className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                          >
                            <option value="m">m</option>
                            <option value="cm">cm</option>
                            <option value="mm">mm</option>
                            <option value="in">in</option>
                          </select>
                        </div>
                        {line.pricingMethod === 'ROLL_CONSUMPTION' && (
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho rollo (m)</label>
                            <input
                              type="number"
                              min="0.1"
                              step="0.01"
                              value={line.rollWidthM}
                              onChange={(e) =>
                                updateLine(line.uid, { rollWidthM: Number(e.target.value) })
                              }
                              className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {prod.billing_unit === 'ml' && (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Largo (m)</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={line.linearLength}
                        onChange={(e) => updateLine(line.uid, { linearLength: Number(e.target.value) })}
                        className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Cobro ML</label>
                      <select
                        value={line.linearMode}
                        onChange={(e) =>
                          updateLine(line.uid, { linearMode: e.target.value as LinearPricingMode })
                        }
                        className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                      >
                        <option value="FRACTIONAL">Fraccional</option>
                        <option value="CEIL_METER">Metro cerrado ↑</option>
                      </select>
                    </div>
                  </>
                )}

                {isPromo && (
                  <div className="flex flex-col gap-1 col-span-2 sm:col-span-2 lg:col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Técnica / Nota (opcional)
                    </label>
                    <input
                      type="text"
                      value={line.promoTechnique}
                      onChange={(e) => updateLine(line.uid, { promoTechnique: e.target.value })}
                      placeholder="Ej. Sublimación, Grabado láser, DTF UV..."
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Desc. %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={line.discountPercent}
                    onChange={(e) =>
                      updateLine(line.uid, { discountPercent: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                  />
                </div>
              </div>
              )}

              {/* Precio manual / negociado */}
              <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100 text-xs">
                <label className={`flex items-center gap-1.5 font-semibold ${isSpecial ? 'text-amber-800' : 'text-slate-600 cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={isSpecial ? true : line.useOverridePrice}
                    disabled={isSpecial}
                    onChange={(e) =>
                      updateLine(line.uid, {
                        useOverridePrice: e.target.checked,
                        overrideUnitPrice: structureEffectiveBase,
                      })
                    }
                  />
                  <Tag className={`w-3.5 h-3.5 ${isSpecial ? 'text-amber-600' : 'text-slate-400'}`} />
                  {isSpecial ? 'Precio unitario manual (obligatorio)' : 'Precio negociado / manual'}
                </label>

                {(isSpecial || line.useOverridePrice) && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-700 pointer-events-none">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.overrideUnitPrice}
                        onChange={(e) =>
                          updateLine(line.uid, { overrideUnitPrice: Number(e.target.value) })
                        }
                        aria-label={`Precio unitario manual partida ${idx + 1}`}
                        className={`w-28 pl-5 pr-2 py-1 rounded-lg font-mono font-bold text-xs focus:outline-none ${
                          line.overrideUnitPrice <= 0
                            ? 'border-2 border-amber-500 ring-2 ring-amber-200 bg-amber-50 text-amber-950'
                            : 'border border-amber-300 bg-amber-50 text-slate-900'
                        }`}
                      />
                    </div>
                    {!isSpecial && (
                      <select
                        value={line.priceSource === 'TARIFARIO' ? 'NEGOCIADO' : line.priceSource}
                        onChange={(e) =>
                          updateLine(line.uid, { priceSource: e.target.value as PriceSource })
                        }
                        className="px-2 py-1 border border-amber-300 bg-amber-50 rounded-lg text-[11px] font-bold"
                      >
                        <option value="NEGOCIADO">NEGOCIADO</option>
                        <option value="MANUAL">MANUAL</option>
                      </select>
                    )}
                    {isSpecial && line.overrideUnitPrice <= 0 && (
                      <span className="text-[11px] font-bold text-amber-800 inline-flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Ingresa precio &gt; $0.00
                      </span>
                    )}
                  </div>
                )}

                {computed && (
                  <span className="ml-auto text-[11px] text-slate-500 font-mono">
                    {computed.quantity}{' '}
                    {isSpecial ? getSpecialUnitLabel(computed.billing_unit) : computed.unit} × $
                    {computed.unit_price.toFixed(2)} ({computed.price_source})
                  </span>
                )}
              </div>

              {/* Acabados adicionales (filtrados por compatibilidad y sin doble cobro) */}
              {(applicableFinishes.length > 0 || includedFinishesNote) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">
                    Acabados:
                  </span>
                  {includedFinishesNote && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      {includedFinishesNote}
                    </span>
                  )}
                  {applicableFinishes.map((fin) => {
                    const checked = line.selectedFinishCodes.includes(fin.code);
                    return (
                      <button
                        key={fin.code}
                        type="button"
                        onClick={() => toggleFinish(line.uid, fin.code)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#0F5132] text-white border-[#0F5132]'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {fin.name} (+${fin.base_price}/{getBillingUnitLabel(fin.billing_unit)})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Alertas de doble cobro omitido o estatus PROPUESTO */}
              {computed && (computed.finishes_skipped.length > 0 || computed.warnings.length > 0) && (
                <div className="flex flex-col gap-1 pt-1">
                  {computed.finishes_skipped.map((sk, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-2.5 py-1.5"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>{sk.reason}</span>
                    </div>
                  ))}
                  {computed.warnings.map((w, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Error de validación */}
      {calcError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{calcError}</span>
        </div>
      )}

      {/* Totales, IVA y Guardado */}
      <div className="bg-white rounded-3xl border border-[#DEE4DF] p-5 sm:p-6 shadow-2xs flex flex-col gap-4">
        {/* Presets rápidos de Incremento comercial (Markup %) y Descuento comercial (%) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pb-3 border-b border-slate-100">
          <div className="p-3 rounded-2xl bg-[#F8FAF8] border border-[#E4EAE5] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-[#166534] uppercase tracking-wider">
                Incremento comercial (Markup %)
              </span>
              <span className="text-[10px] text-slate-400">Oculto en PDF del cliente</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {MARKUP_PRESETS.map((preset) => {
                const active = globalMarkupPercent === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setGlobalMarkupPercent(preset.value)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#166534] text-white border-[#166534]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-[#166534]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <div className="inline-flex items-center gap-1 ml-auto">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={globalMarkupPercent}
                  onChange={(e) => setGlobalMarkupPercent(Math.max(0, Number(e.target.value) || 0))}
                  className="w-16 px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-xs text-right"
                  aria-label="Incremento comercial porcentaje"
                />
                <span className="text-xs font-bold text-slate-500">%</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#F8FAF8] border border-[#E4EAE5] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                Descuento comercial ({globalDiscountMode === 'AMOUNT' ? '$ MXN' : '%'})
              </span>
              <div
                className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5"
                role="group"
                aria-label="Modo de descuento comercial"
              >
                <button
                  type="button"
                  onClick={() => setGlobalDiscountMode('PERCENT')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    globalDiscountMode === 'PERCENT'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalDiscountMode('AMOUNT')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    globalDiscountMode === 'AMOUNT'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  $ MXN
                </button>
              </div>
            </div>

            {globalDiscountMode === 'PERCENT' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {DISCOUNT_PRESETS.map((preset) => {
                  const active = globalDiscountPercent === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setGlobalDiscountPercent(preset.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-rose-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <div className="inline-flex items-center gap-1 ml-auto">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={globalDiscountPercent}
                    onChange={(e) =>
                      setGlobalDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-16 px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-xs text-right"
                    aria-label="Descuento comercial porcentaje"
                  />
                  <span className="text-xs font-bold text-slate-500">%</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[130px]">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                    $
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={globalDiscountFixedAmount === 0 ? '' : globalDiscountFixedAmount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setGlobalDiscountFixedAmount(Number.isFinite(val) && val >= 0 ? val : 0);
                    }}
                    placeholder="0.00"
                    className="w-full pl-6 pr-12 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-xs text-right focus:outline-none focus:border-rose-500"
                    aria-label="Descuento comercial monto fijo MXN"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none">
                    MXN
                  </span>
                </div>
                {globalDiscountFixedAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setGlobalDiscountFixedAmount(0)}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-slate-600 hover:border-rose-400 cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
                {calculation && globalDiscountFixedAmount > 0 && (
                  <span className="text-[11px] font-semibold text-rose-600 ml-auto">
                    ≈ {calculation.global_discount_percent.toFixed(2)}% del subtotal
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-[11px] font-bold text-slate-500 uppercase">Observaciones</label>
            <textarea
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Tiempo de entrega, instalación, condiciones..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#198754] resize-none"
            />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTaxMode('IVA_AGREGADO')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    taxMode === 'IVA_AGREGADO' ? 'bg-white text-[#0F5132] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  + 16% IVA
                </button>
                <button
                  type="button"
                  onClick={() => setTaxMode('IVA_INCLUIDO')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    taxMode === 'IVA_INCLUIDO' ? 'bg-white text-[#0F5132] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  IVA incluido
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-1.5 text-right text-xs bg-[#F8FAF8] p-4 rounded-2xl border border-[#E4EAE5]">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal base:</span>
              <span className="font-mono">
                ${calculation ? calculation.subtotal_after_line_discounts.toFixed(2) : '0.00'}
              </span>
            </div>
            {calculation && calculation.global_markup_amount > 0 && (
              <div className="flex justify-between text-[#166534] font-semibold">
                <span>Incremento interno (+{calculation.global_markup_percent}%):</span>
                <span className="font-mono">+${calculation.global_markup_amount.toFixed(2)}</span>
              </div>
            )}
            {calculation && calculation.global_discount_amount > 0 && (
              <div className="flex justify-between text-rose-600 font-semibold">
                <span>
                  {calculation.global_discount_mode === 'PERCENT'
                    ? `Descuento comercial (${calculation.global_discount_percent}%):`
                    : 'Descuento comercial:'}
                </span>
                <span className="font-mono">-${calculation.global_discount_amount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 font-semibold">
              <span>Subtotal neto (base gravable):</span>
              <span className="font-mono">${calculation ? calculation.subtotal.toFixed(2) : '0.00'}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>IVA (16% {taxMode === 'IVA_INCLUIDO' ? 'desglosado' : 'agregado'}):</span>
              <span className="font-mono">${calculation ? calculation.tax_amount.toFixed(2) : '0.00'}</span>
            </div>
            <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>TOTAL MXN:</span>
              <span className="font-mono text-lg text-[#0F5132]">
                ${calculation ? calculation.total.toFixed(2) : '0.00'}
              </span>
            </div>
          </div>
        </div>

        {hasZeroPriceLine && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Hay partida(s) con precio $0.00. Asigna el precio unitario manual antes de generar la
              cotización o el PDF.
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
          >
            Cancelar
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              disabled={isSubmitting || lines.length === 0 || Boolean(calcError)}
              onClick={() => handleSave(true)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" /> Guardar Borrador
            </button>
            <button
              type="button"
              disabled={isSubmitting || lines.length === 0 || Boolean(calcError) || hasZeroPriceLine}
              onClick={() => handleSave(false)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-6 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Guardando...' : 'Generar Cotización v4'}
            </button>
          </div>
        </div>
      </div>

      <ImportQuoteModal
        isOpen={isImportModalOpen}
        catalog={products}
        onClose={() => setIsImportModalOpen(false)}
        onLoadLines={handleImportedLines}
        onShowNotification={onShowNotification}
      />
    </div>
  );
};
