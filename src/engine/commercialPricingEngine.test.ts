import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCommercialLine,
  calculateCommercialQuote,
  filterCompatibleFinishCodes,
  getCompatibleFinishes,
  getIncludedFinishesNote,
  normalizeToMeters,
  PricingValidationError,
  roundHalfUp,
  SPECIAL_PRODUCT,
  getSpecialUnitLabel,
} from './commercialPricingEngine';
import { CATALOG_V4_SEED } from '../data/catalogV4Seed';
import { CatalogProduct } from '../types/catalog';

const byCode = (code: string): CatalogProduct => {
  const found = CATALOG_V4_SEED.find((p) => p.code === code);
  if (!found) throw new Error(`Producto no encontrado en seed v4: ${code}`);
  return found;
};

test('1. Dodge Industrial (Muros): 20 m² + 50 m² = 70 m² Vinil ECO ($160) + Laminado ($70)', () => {
  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: byCode('ECO-003'),
        quantity: 1,
        direct_area_m2: 20,
        finishes: [{ code: 'ACA-006', name: 'Laminado vinil', unit_price: 70, tag: 'laminado' }],
      },
      {
        product: byCode('ECO-003'),
        quantity: 1,
        direct_area_m2: 50,
        finishes: [{ code: 'ACA-006', name: 'Laminado vinil', unit_price: 70, tag: 'laminado' }],
      },
    ],
  });

  assert.equal(result.subtotal, 16100.0);
  assert.equal(result.tax_amount, 2576.0);
  assert.equal(result.total, 18676.0);
});

test('2. GCE-100926-01: 1.50 × 2.00 m (3 m²) ECO-013 ($380) y prevención de doble cobro', () => {
  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: byCode('ECO-013'),
        quantity: 1,
        width: 1.5,
        height: 2.0,
        dimension_unit: 'm',
        // Intentar agregar laminado y corte: ECO-013 ya los incluye -> deben omitirse
        finishes: [
          { code: 'ACA-006', name: 'Laminado vinil', unit_price: 70, tag: 'laminado' },
          { code: 'ACA-007', name: 'Corte a registro gran formato', unit_price: 150, tag: 'corte' },
        ],
      },
    ],
  });

  assert.equal(result.lines[0].quantity, 3);
  assert.equal(result.lines[0].finishes_applied.length, 0);
  assert.equal(result.lines[0].finishes_skipped.length, 2);
  assert.equal(result.subtotal, 1140.0);
  assert.equal(result.tax_amount, 182.4);
  assert.equal(result.total, 1322.4);
});

test('3. Jorge Parra (Ancho completo): 8 lonas 1.90 × 0.80 m con ROLL_CONSUMPTION ancho 1.10 m a $70/m²', () => {
  const result = calculateCommercialQuote({
    lines: [
      {
        product: byCode('ECO-001'),
        quantity: 8,
        width: 1.9,
        height: 0.8,
        dimension_unit: 'm',
        pricing_method: 'ROLL_CONSUMPTION',
        roll_width_m: 1.1,
      },
    ],
  });

  assert.equal(result.lines[0].quantity, 16.72);
  assert.equal(result.subtotal, 1170.4);
});

test('4. Yandira Ortega (Multi-producto con precio negociado y snapshot)', () => {
  const portabanner: CatalogProduct = {
    code: 'MAN-PB',
    category: 'dtf_tpu_especiales',
    name: 'Portabanner',
    billing_unit: 'piece',
    base_price: 80,
    status: 'TARIFARIO',
  };
  const vinilPodium: CatalogProduct = {
    code: 'MAN-POD',
    category: 'ecosolvente',
    name: 'Vinil pódium',
    billing_unit: 'piece',
    base_price: 268.8,
    status: 'TARIFARIO',
  };
  const etiquetas: CatalogProduct = {
    code: 'MAN-ETQ',
    category: 'digital_laser',
    name: 'Etiquetas (lote)',
    billing_unit: 'lot',
    base_price: 615.6,
    status: 'TARIFARIO',
  };

  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: byCode('ECO-001'),
        quantity: 1,
        direct_area_m2: 507.8,
        override_unit_price: 65,
        price_source: 'NEGOCIADO',
      },
      {
        product: portabanner,
        quantity: 10,
      },
      {
        product: vinilPodium,
        quantity: 3,
      },
      {
        product: etiquetas,
        quantity: 1,
      },
    ],
  });

  assert.equal(result.lines[0].price_source, 'NEGOCIADO');
  assert.equal(result.lines[0].snapshot.catalog_base_price, 70);
  assert.equal(result.lines[0].snapshot.applied_unit_price, 65);
  assert.equal(result.lines[0].subtotal, 33007.0);
  assert.equal(result.lines[1].subtotal, 800.0);
  assert.equal(result.lines[2].subtotal, 806.4);
  assert.equal(result.lines[3].subtotal, 615.6);
  assert.equal(result.subtotal, 35229.0);
  assert.equal(result.tax_amount, 5636.64);
  assert.equal(result.total, 40865.64);
});

test('5. Digital 12x18: 5 hojas adhesivo couché ($10) + laminado ($9) + corte ($35)', () => {
  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: byCode('DIG-009'),
        quantity: 5,
        finishes: [
          { code: 'ACA-003', name: 'Laminado 12x18', unit_price: 9, tag: 'laminado' },
          { code: 'ACA-004', name: 'Corte a registro 12x18', unit_price: 35, tag: 'corte' },
        ],
      },
    ],
  });

  assert.equal(result.subtotal, 270.0);
  assert.equal(result.tax_amount, 43.2);
  assert.equal(result.total, 313.2);
});

test('6. Offset: 1,000 volantes 1/2 carta 4x1 (base $300 + 30% = $390)', () => {
  const product = byCode('OFF-014');
  assert.equal(product.metadata?.base_cost, 300);
  assert.equal(product.base_price, 390);
  assert.equal(product.status, 'TARIFARIO');

  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product,
        quantity: 1, // 1 millar = 1,000 volantes
      },
    ],
  });

  assert.equal(result.subtotal, 390.0);
  assert.equal(result.tax_amount, 62.4);
  assert.equal(result.total, 452.4);
});

test('7. Validaciones: unidades, cantidad 0, medidas negativas, descuento > 100% e IVA incluido', () => {
  // Normalización cm -> m
  assert.equal(normalizeToMeters(150, 'cm'), 1.5);
  assert.equal(normalizeToMeters(1500, 'mm'), 1.5);
  assert.equal(roundHalfUp(1.005, 2), 1.01);

  // Cantidad 0 rechazada
  assert.throws(
    () =>
      calculateCommercialLine({
        product: byCode('DIG-001'),
        quantity: 0,
      }),
    PricingValidationError
  );

  // Medida negativa rechazada
  assert.throws(
    () => normalizeToMeters(-10, 'cm'),
    PricingValidationError
  );

  // Descuento > 100% rechazado
  assert.throws(
    () =>
      calculateCommercialQuote({
        global_discount_percent: 105,
        lines: [{ product: byCode('DIG-001'), quantity: 5 }],
      }),
    PricingValidationError
  );

  // IVA incluido no duplica impuesto
  const ivaIncl = calculateCommercialQuote({
    tax_mode: 'IVA_INCLUIDO',
    tax_rate: 0.16,
    lines: [
      {
        product: {
          code: 'TEST-IVA',
          category: 'ecosolvente',
          name: 'Servicio IVA incluido',
          billing_unit: 'lot',
          base_price: 1160,
          status: 'TARIFARIO',
        },
        quantity: 1,
      },
    ],
  });
  assert.equal(ivaIncl.total, 1160.0);
  assert.equal(ivaIncl.subtotal, 1000.0);
  assert.equal(ivaIncl.tax_amount, 160.0);

  // ML con CEIL_METER vs FRACTIONAL
  const mlFrac = calculateCommercialLine({
    product: byCode('DTF-001'),
    quantity: 1,
    linear_length: 1.4,
    linear_mode: 'FRACTIONAL',
  });
  const mlCeil = calculateCommercialLine({
    product: byCode('DTF-001'),
    quantity: 1,
    linear_length: 1.4,
    linear_mode: 'CEIL_METER',
  });
  assert.equal(mlFrac.subtotal, 350.0);
  assert.equal(mlCeil.subtotal, 500.0);
});

test('Catálogo v4 contiene las 24 partidas oficiales de Offset Tabla 3.9 (+30% exacto, TARIFARIO)', () => {
  const expectedTabla39: Array<[string, number, number]> = [
    ['OFF-001', 130, 169],
    ['OFF-002', 260, 338],
    ['OFF-003', 390, 507],
    ['OFF-004', 260, 338],
    ['OFF-005', 580, 754],
    ['OFF-006', 260, 338],
    ['OFF-007', 200, 260],
    ['OFF-008', 400, 520],
    ['OFF-009', 350, 455],
    ['OFF-010', 950, 1235],
    ['OFF-011', 600, 780],
    ['OFF-012', 430, 559],
    ['OFF-013', 200, 260],
    ['OFF-014', 300, 390],
    ['OFF-015', 600, 780],
    ['OFF-016', 945, 1228.5],
    ['OFF-017', 1200, 1560],
    ['OFF-018', 400, 520],
    ['OFF-019', 600, 780],
    ['OFF-020', 900, 1170],
    ['OFF-021', 1800, 2340],
    ['OFF-022', 2600, 3380],
    ['OFF-023', 4900, 6370],
    ['OFF-024', 5850, 7605],
  ];

  const offsetItems = CATALOG_V4_SEED.filter((p) => p.category === 'offset');
  assert.equal(offsetItems.length, 24);
  const uniqueCodes = new Set(CATALOG_V4_SEED.map((p) => p.code));
  assert.equal(uniqueCodes.size, CATALOG_V4_SEED.length);

  for (const [code, baseCost, salePrice] of expectedTabla39) {
    const item = byCode(code);
    assert.equal(item.status, 'TARIFARIO', `${code} debe tener status TARIFARIO`);
    assert.equal(item.metadata?.needs_verification, undefined, `${code} no debe tener needs_verification`);
    assert.equal(item.metadata?.base_cost, baseCost, `${code} base_cost`);
    assert.equal(item.metadata?.sale_price, salePrice, `${code} sale_price`);
    assert.equal(item.base_price, salePrice, `${code} base_price`);
    assert.equal(roundHalfUp(baseCost * 1.3, 2), salePrice, `${code} +30%`);
  }
});

test('Filtrado de acabados compatibles por categoría, sin duplicado ECO-009 y sin incluidos', () => {
  const codesFor = (productCode: string) =>
    getCompatibleFinishes(byCode(productCode), CATALOG_V4_SEED).map((f) => f.code);

  // ECO-009 sigue existiendo como producto independiente en el catálogo
  assert.equal(byCode('ECO-009').category, 'ecosolvente');
  assert.equal(byCode('ECO-009').base_price, 70);

  // Gran Formato por m² (Ecosolvente, UV, Electrostático): solo ACA-006 y ACA-007 (sin ECO-009)
  assert.deepEqual(codesFor('ECO-003'), ['ACA-006', 'ACA-007']);
  assert.deepEqual(codesFor('UV-002'), ['ACA-006', 'ACA-007']);
  assert.deepEqual(codesFor('ELEC-001'), ['ACA-006', 'ACA-007']);
  assert.equal(codesFor('ECO-003').includes('ECO-009'), false);

  // Ningún producto del catálogo debe listar ECO-009 como acabado seleccionable
  for (const prod of CATALOG_V4_SEED) {
    assert.equal(
      getCompatibleFinishes(prod, CATALOG_V4_SEED).some((f) => f.code === 'ECO-009'),
      false,
      `${prod.code} no debe mostrar ECO-009 como acabado`
    );
  }

  // Digital Láser Carta (DIG-001..DIG-006): solo ACA-001
  for (const code of ['DIG-001', 'DIG-002', 'DIG-003', 'DIG-004', 'DIG-005', 'DIG-006']) {
    assert.deepEqual(codesFor(code), ['ACA-001'], `${code} solo debe permitir ACA-001`);
  }

  // Digital Láser 12×18 (DIG-007..DIG-010): ACA-002..ACA-005
  for (const code of ['DIG-007', 'DIG-008', 'DIG-009', 'DIG-010']) {
    assert.deepEqual(
      codesFor(code),
      ['ACA-002', 'ACA-003', 'ACA-004', 'ACA-005'],
      `${code} solo debe permitir acabados 12x18/29x38`
    );
  }

  // Productos sin acabados compatibles
  for (const code of [
    'DTF-001',
    'DTF-002',
    'TPU-001',
    'OFF-001',
    'OFF-014',
    'ECO-010',
    'ECO-009',
    'IMAN-001',
    'RIG-001',
    'RIG-007',
    'RIG-008',
    'RIG-009',
    'ACA-006',
  ]) {
    assert.deepEqual(codesFor(code), [], `${code} no debe mostrar acabados`);
  }

  // Productos combinados con laminado incluido: ocultar ACA-006, mantener ACA-007
  for (const code of ['ECO-012', 'UV-006']) {
    assert.deepEqual(codesFor(code), ['ACA-007'], `${code} debe ocultar laminado`);
    assert.equal(getIncludedFinishesNote(byCode(code)), 'Incluye laminado');
  }

  // Productos combinados con laminado y corte incluidos: ocultar ambos y mostrar etiqueta
  for (const code of ['ECO-013', 'UV-007', 'UV-008']) {
    assert.deepEqual(codesFor(code), [], `${code} debe ocultar laminado y corte`);
    assert.equal(
      getIncludedFinishesNote(byCode(code)),
      'Incluye laminado y corte a registro'
    );
  }

  // Limpieza automática al cambiar de producto
  assert.deepEqual(
    filterCompatibleFinishCodes(['ACA-006', 'ACA-007'], byCode('ECO-012'), CATALOG_V4_SEED),
    ['ACA-007']
  );
  assert.deepEqual(
    filterCompatibleFinishCodes(['ACA-006', 'ACA-007'], byCode('ECO-013'), CATALOG_V4_SEED),
    []
  );
  assert.deepEqual(
    filterCompatibleFinishCodes(['ACA-006', 'ACA-007'], byCode('DIG-009'), CATALOG_V4_SEED),
    []
  );
  assert.deepEqual(
    filterCompatibleFinishCodes(['ACA-001'], byCode('DIG-009'), CATALOG_V4_SEED),
    []
  );
  assert.deepEqual(
    filterCompatibleFinishCodes(['ACA-003', 'ACA-004'], byCode('DIG-008'), CATALOG_V4_SEED),
    ['ACA-003', 'ACA-004']
  );
});

test('Fase 2B: Playeras mixtas por talla (CH/M + EEG con recargo y DTF Frente) con ROUND_HALF_UP', () => {
  const pla = byCode('PLA-001'); // $135 base, +$25 EEG
  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: pla,
        quantity: 1, // Ignorado cuando se pasa apparel_sizes
        apparel_sizes: { CH: 10, M: 10, G: 0, EG: 0, EEG: 2 },
        apparel_personalization: { label: 'DTF Frente o Espalda', unit_price: 45 },
      },
    ],
  });

  // 20 est. * (135 + 45) = 3600.00
  // 2 EEG * (135 + 25 + 45) = 410.00
  // Subtotal = 4010.00, IVA 16% = 641.60, Total = 4651.60
  const line = result.lines[0];
  assert.equal(line.quantity, 22);
  assert.equal(line.unit_price, 182.27); // ROUND_HALF_UP(4010 / 22, 2)
  assert.equal(result.subtotal, 4010.0);
  assert.equal(result.tax_amount, 641.6);
  assert.equal(result.total, 4651.6);
  assert.equal(line.snapshot.apparel_breakdown?.qty_standard, 20);
  assert.equal(line.snapshot.apparel_breakdown?.qty_eeg, 2);
  assert.equal(line.snapshot.apparel_breakdown?.total_qty, 22);
  assert.equal(line.snapshot.apparel_breakdown?.personalization?.unit_price, 45);
});

test('Fase 2B: Estructura en modo Paquete completo vs Solo estructura', () => {
  const est = byCode('EST-003'); // Roll Up $1,150 completo / $750 solo estructura
  const complete = calculateCommercialLine({
    product: est,
    quantity: 2,
    structure_mode: 'COMPLETE',
  });
  const onlyStructure = calculateCommercialLine({
    product: est,
    quantity: 2,
    structure_mode: 'STRUCTURE_ONLY',
  });

  assert.equal(complete.unit_price, 1150);
  assert.equal(complete.subtotal, 2300);
  assert.equal(complete.snapshot.structure_mode, 'COMPLETE');
  assert.equal(complete.price_source, 'TARIFARIO');

  assert.equal(onlyStructure.unit_price, 750);
  assert.equal(onlyStructure.subtotal, 1500);
  assert.equal(onlyStructure.snapshot.structure_mode, 'STRUCTURE_ONLY');
  assert.equal(onlyStructure.price_source, 'TARIFARIO');
});

test('Fase 2B: Promocionales con descuento por volumen e IVA 16%', () => {
  const termo = byCode('PRO-002'); // Termo Metálico $220
  const result = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: termo,
        quantity: 50,
        discount_percent: 10,
        promo_technique: 'Grabado láser',
      },
    ],
  });

  // Bruto: 50 * 220 = 11,000.00 | Desc 10%: 1,100.00 | Subtotal: 9,900.00 | IVA 16%: 1,584.00 | Total: 11,484.00
  assert.equal(result.subtotal_before_discount, 11000.0);
  assert.equal(result.discount_total, 1100.0);
  assert.equal(result.subtotal, 9900.0);
  assert.equal(result.tax_amount, 1584.0);
  assert.equal(result.total, 11484.0);
  assert.equal(result.lines[0].snapshot.promo_technique, 'Grabado láser');
});

test('Paso 3: Incremento comercial (Markup %) + Descuento comercial (%) + IVA 16% sobre neto', () => {
  const lamina = byCode('MET-001'); // $1,509
  const res = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    global_markup_percent: 30,
    global_discount_percent: 10,
    lines: [{ product: lamina, quantity: 2 }],
  });

  // Base: 3018.00 | +30%: 3923.40 (markup +905.40) | -10%: 3531.06 (desc -392.34) | IVA 16%: 564.97 | Total: 4096.03
  assert.equal(res.subtotal_after_line_discounts, 3018.0);
  assert.equal(res.global_markup_amount, 905.4);
  assert.equal(res.subtotal_with_markup, 3923.4);
  assert.equal(res.global_discount_amount, 392.34);
  assert.equal(res.subtotal, 3531.06);
  assert.equal(res.tax_amount, 564.97);
  assert.equal(res.total, 4096.03);
});

test('Descuento comercial en monto fijo ($ MXN) y validación contra subtotal', () => {
  const est = byCode('EST-003'); // $1,150
  const taza = byCode('PRO-001'); // $65 -> 1,150 + 65*2 = 1,280.00 (subtotal base)
  const res = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    global_discount_mode: 'AMOUNT',
    global_discount_amount: 280,
    lines: [
      { product: est, quantity: 1 },
      { product: taza, quantity: 2 },
    ],
  });

  // 1,280 - 280 = 1,000.00 | IVA 16% = 160.00 | Total = 1,160.00
  assert.equal(res.global_discount_mode, 'AMOUNT');
  assert.equal(res.subtotal_with_markup, 1280.0);
  assert.equal(res.global_discount_amount, 280.0);
  assert.equal(res.subtotal, 1000.0);
  assert.equal(res.tax_amount, 160.0);
  assert.equal(res.total, 1160.0);

  // Exceder el subtotal debe lanzar error controlado
  assert.throws(
    () =>
      calculateCommercialQuote({
        tax_mode: 'IVA_AGREGADO',
        tax_rate: 0.16,
        global_discount_mode: 'AMOUNT',
        global_discount_amount: 1500,
        lines: [{ product: est, quantity: 1 }],
      }),
    /no puede exceder el subtotal base/i
  );

  // Monto negativo debe lanzar error controlado
  assert.throws(
    () =>
      calculateCommercialQuote({
        tax_mode: 'IVA_AGREGADO',
        tax_rate: 0.16,
        global_discount_mode: 'AMOUNT',
        global_discount_amount: -50,
        lines: [{ product: est, quantity: 1 }],
      }),
    /Descuento fijo inválido/i
  );
});

test('Trabajo Especial (ESP-000) con precio manual, unidades y prevención de acabados', () => {
  const res = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: SPECIAL_PRODUCT,
        quantity: 500,
        override_unit_price: 45,
        price_source: 'MANUAL',
      },
      {
        product: { ...SPECIAL_PRODUCT, billing_unit: 'lot' },
        quantity: 2,
        override_unit_price: 1200,
        price_source: 'MANUAL',
      },
    ],
  });

  // 500 * 45 = 22,500 + 2 * 1,200 = 2,400 => 24,900 | IVA 16% = 3,984 | Total = 28,884
  assert.equal(res.lines[0].price_source, 'MANUAL');
  assert.equal(res.lines[0].subtotal, 22500);
  assert.equal(res.lines[1].subtotal, 2400);
  assert.equal(getSpecialUnitLabel('lot'), 'juego');
  assert.equal(getSpecialUnitLabel('piece'), 'pza');
  assert.equal(getSpecialUnitLabel('thousand'), 'millar');
  assert.equal(getSpecialUnitLabel('m2'), 'm²');
  assert.equal(res.subtotal, 24900);
  assert.equal(res.tax_amount, 3984);
  assert.equal(res.total, 28884);
  assert.equal(getCompatibleFinishes(SPECIAL_PRODUCT, CATALOG_V4_SEED).length, 0);
});
