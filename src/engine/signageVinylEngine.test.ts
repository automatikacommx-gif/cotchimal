import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG_V4_SEED } from '../data/catalogV4Seed';
import { roundHalfUp } from './commercialPricingEngine';
import { calculateSignageVinyl, compareCutVinylVsPrinted } from './signageVinylEngine';

const byCode = (code: string) => {
  const found = CATALOG_V4_SEED.find((p) => p.code === code);
  if (!found) throw new Error(`Producto no encontrado en seed v4: ${code}`);
  return found;
};

test('1. Señal de precaución (20 pzas 30×40 cm, rollo 0.61 m, fondo amarillo + negro 35% + 10% merma)', () => {
  const eco10 = byCode('ECO-010');
  const res = calculateSignageVinyl({
    widthM: 0.3,
    heightM: 0.4,
    quantity: 20,
    rollWidthM: 0.61,
    gapM: 0.005,
    weedingWastePct: 10,
    vinylUnitPrice: eco10.base_price,
    layers: [
      { id: 'yellow', name: 'Amarillo Tráfico', hex: '#FACC15', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { id: 'black', name: 'Negro', hex: '#111827', mode: 'COVERAGE_PCT', coveragePct: 35, enabled: true },
    ],
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  const yellow = res.layers[0];
  const black = res.layers[1];

  // Fondo amarillo en rollo 0.61 m:
  // Normal: 2 cols (0.30) × 10 filas (0.40) -> L = 10*0.40 + 9*0.005 = 4.045 m
  // Girado: 1 col (0.40) × 20 filas (0.30) -> L = 20*0.30 + 19*0.005 = 6.095 m
  // Gana normal: L = 4.045 m * 1.10 = 4.4495 -> 4.45 ml | Área = 0.61 * 4.045 * 1.10 = 2.714195 -> 2.71 m²
  assert.equal(yellow.nestingColumns, 2);
  assert.equal(yellow.nestingRows, 10);
  assert.equal(yellow.nestingRotated, false);
  assert.equal(yellow.netAreaM2, 2.4);
  assert.equal(yellow.linearMeters, 4.45);
  assert.equal(yellow.consumedAreaM2, 2.71);
  assert.equal(yellow.estimatedSubtotal, roundHalfUp(4.45 * 450, 2));

  // Negro 35% cobertura:
  // net = 20 * 0.30 * 0.40 * 0.35 = 0.84 m²
  // consumed = 0.84 * 1.10 = 0.924 -> 0.92 m²
  // linear = 0.924 / 0.61 = 1.514754 -> 1.51 ml
  assert.equal(black.netAreaM2, 0.84);
  assert.equal(black.consumedAreaM2, 0.92);
  assert.equal(black.linearMeters, 1.51);
  assert.equal(black.estimatedSubtotal, roundHalfUp(1.51 * 450, 2));
});

test('2. Cálculo consolidado de metros lineales, áreas y subtotal por color', () => {
  const res = calculateSignageVinyl({
    widthM: 0.3,
    heightM: 0.4,
    quantity: 20,
    rollWidthM: 0.61,
    gapM: 0.005,
    weedingWastePct: 10,
    vinylUnitPrice: 450,
    layers: [
      { id: 'y', name: 'Amarillo', hex: '#FACC15', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
      { id: 'k', name: 'Negro', hex: '#111827', mode: 'COVERAGE_PCT', coveragePct: 35, enabled: true },
      { id: 'disabled', name: 'Rojo inactivo', hex: '#DC2626', mode: 'COVERAGE_PCT', coveragePct: 20, enabled: false },
    ],
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.totalVinylNetAreaM2, roundHalfUp(2.4 + 0.84, 2));
  assert.equal(res.totalVinylConsumedAreaM2, roundHalfUp(2.71 + 0.92, 2));
  assert.equal(res.totalVinylLinearMeters, roundHalfUp(4.45 + 1.51, 2));
  assert.equal(res.totalVinylSubtotal, roundHalfUp(4.45 * 450 + 1.51 * 450, 2));
  assert.equal(res.layers[2].estimatedSubtotal, 0);
});

test('3. Integración con sustrato rígido (20 piezas de 30×40 cm en PVC 3 mm RIG-002)', () => {
  const pvc = byCode('RIG-002');
  const res = calculateSignageVinyl({
    widthM: 0.3,
    heightM: 0.4,
    quantity: 20,
    rollWidthM: 0.61,
    gapM: 0.005,
    weedingWastePct: 10,
    vinylUnitPrice: 450,
    layers: [
      { id: 'w', name: 'Blanco', hex: '#FFFFFF', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
    ],
    rigid: {
      productCode: pvc.code,
      name: pvc.name,
      sheetWidthM: pvc.nominal_width_m || 1.22,
      sheetHeightM: pvc.nominal_height_m || 2.44,
      unitPrice: pvc.base_price,
    },
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.ok(res.rigid);
  assert.equal(res.rigid.piecesPerSheet, 24);
  assert.equal(res.rigid.netSheets, 1);
  assert.equal(res.rigid.purchaseSheets, 1);
  assert.equal(res.rigid.estimatedSubtotal, 840);
  assert.equal(res.grandTotalSubtotal, roundHalfUp(res.totalVinylSubtotal + 840, 2));
});

test('4. Comparativa automática recorte vs impreso (ECO-012) con 3+ colores activos', () => {
  const eco12 = byCode('ECO-012'); // $290/m²
  assert.equal(
    compareCutVinylVsPrinted({
      activeColorsCount: 2,
      vinylSubtotal: 2000,
      widthM: 0.3,
      heightM: 0.4,
      quantity: 20,
      rollWidthM: 0.61,
      printedUnitPrice: eco12.base_price,
    }),
    null
  );

  const comp = compareCutVinylVsPrinted({
    activeColorsCount: 3,
    vinylSubtotal: 3000,
    widthM: 0.3,
    heightM: 0.4,
    quantity: 20,
    rollWidthM: 0.61,
    gapM: 0.005,
    printedUnitPrice: eco12.base_price,
  });
  assert.ok(comp);
  // 2 cols × 10 filas -> L = 4.045 m -> A = 0.61 * 4.045 = 2.46745 -> 2.47 m²
  assert.equal(comp.printedAreaM2, 2.47);
  assert.equal(comp.printedSubtotal, roundHalfUp(2.47 * 290, 2));
  assert.equal(comp.printedIsCheaper, true);
  assert.equal(comp.difference, roundHalfUp(3000 - comp.printedSubtotal, 2));
});

test('5. Reserva +20% (Lámina / Dobleces viales) redondea hojas hacia arriba', () => {
  const met1 = byCode('MET-001'); // Lámina galvanizada 1.22×2.44 m ($1,509)
  const res = calculateSignageVinyl({
    widthM: 0.6,
    heightM: 0.6,
    quantity: 40, // 8 pzas/hoja -> 5 hojas netas * 1.20 = 6 hojas
    rollWidthM: 1.22,
    gapM: 0.005,
    weedingWastePct: 10,
    vinylUnitPrice: 450,
    layers: [
      { id: 'w', name: 'Blanco', hex: '#FFFFFF', mode: 'FULL_BACKGROUND', coveragePct: 100, enabled: true },
    ],
    rigid: {
      productCode: met1.code,
      name: met1.name,
      sheetWidthM: met1.nominal_width_m || 1.22,
      sheetHeightM: met1.nominal_height_m || 2.44,
      unitPrice: met1.base_price,
    },
    rigidWasteReservePct: 20,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.rigid);
  assert.equal(res.rigid.piecesPerSheet, 8);
  assert.equal(res.rigid.netSheets, 5);
  assert.equal(res.rigid.purchaseSheets, 6);
  assert.equal(res.rigid.estimatedSubtotal, roundHalfUp(6 * 1509, 2));
});
