import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG_V4_SEED } from '../data/catalogV4Seed';
import { CatalogProduct } from '../types/catalog';
import { calculateCommercialQuote } from './commercialPricingEngine';
import {
  applyWasteReserve,
  calculateRollNesting,
  calculateSheetNesting,
} from './nestingEngine';

const byCode = (code: string): CatalogProduct => {
  const found = CATALOG_V4_SEED.find((p) => p.code === code);
  if (!found) throw new Error(`Producto no encontrado en seed v4: ${code}`);
  return found;
};

test('1. Caso 6.10: 1,000 etiquetas 5×10 cm en rollo 1.50 m (ECO-013 a $380/m²)', () => {
  const nesting = calculateRollNesting({
    rollNominalWidthM: 1.5,
    shape: 'RECTANGULAR',
    pieceWidthM: 0.05,
    pieceHeightM: 0.1,
    gapM: 0.005,
    quantity: 1000,
    allowRotation: false,
  });

  assert.equal(nesting.ok, true);
  if (!nesting.ok) return;

  assert.equal(nesting.rotated, false);
  assert.equal(nesting.columns, 27);
  assert.equal(nesting.rows, 38);
  assert.equal(nesting.lengthM, 3.985);
  assert.equal(nesting.consumedAreaM2, 5.9775);
  assert.equal(nesting.netPiecesAreaM2, 5.0);
  assert.ok(Math.abs(nesting.efficiencyPct - (5 / 5.9775) * 100) < 0.01);
  assert.ok(Math.abs(nesting.wastePct - (100 - (5 / 5.9775) * 100)) < 0.01);

  const quote = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: byCode('ECO-013'),
        quantity: 1,
        direct_area_m2: nesting.consumedAreaM2,
        pricing_method: 'ROLL_CONSUMPTION',
        roll_width_m: nesting.rollNominalWidthM,
        nesting,
      },
    ],
  });

  assert.equal(quote.subtotal, 2271.45);
  assert.equal(quote.tax_amount, 363.43);
  assert.equal(quote.total, 2634.88);
  assert.equal(quote.lines[0].snapshot.nesting?.columns, 27);
  assert.equal(quote.lines[0].snapshot.nesting?.rows, 38);
});

test('2. Etiquetas circulares: diámetro 4 cm usa caja envolvente 0.04×0.04 m y área neta πr²', () => {
  const nesting = calculateRollNesting({
    rollNominalWidthM: 1.5,
    shape: 'CIRCULAR',
    diameterM: 0.04,
    gapM: 0.005,
    quantity: 100,
    allowRotation: true,
  });

  assert.equal(nesting.ok, true);
  if (!nesting.ok) return;

  assert.equal(nesting.pieceWidthM, 0.04);
  assert.equal(nesting.pieceHeightM, 0.04);
  assert.equal(nesting.rotated, false);
  const expectedNet = 100 * Math.PI * (0.04 / 2) ** 2;
  assert.ok(Math.abs(nesting.netPiecesAreaM2 - expectedNet) < 1e-5);
  assert.equal(nesting.columns, Math.floor((1.5 + 0.005) / (0.04 + 0.005)));
});

test('3. Giro 90° en rollo elige la orientación con menor consumo de metros lineales', () => {
  const withoutRot = calculateRollNesting({
    rollNominalWidthM: 1.5,
    shape: 'RECTANGULAR',
    pieceWidthM: 0.2,
    pieceHeightM: 0.5,
    gapM: 0.005,
    quantity: 100,
    allowRotation: false,
  });
  const withRot = calculateRollNesting({
    rollNominalWidthM: 1.5,
    shape: 'RECTANGULAR',
    pieceWidthM: 0.2,
    pieceHeightM: 0.5,
    gapM: 0.005,
    quantity: 100,
    allowRotation: true,
  });

  assert.equal(withoutRot.ok, true);
  assert.equal(withRot.ok, true);
  if (!withoutRot.ok || !withRot.ok) return;

  // Normal: 7 cols × 15 filas -> 15 * 0.5 + 14 * 0.005 = 7.57 m
  // Girado: 2 cols × 50 filas -> 50 * 0.2 + 49 * 0.005 = 10.245 m -> normal gana
  assert.equal(withRot.rotated, false);
  assert.equal(withRot.lengthM, withoutRot.lengthM);

  // Ahora con un rollo de 1.05 m donde girar sí ahorra metros lineales:
  // Normal: 50×10 cm (0.50×0.10): 2 cols × 5 filas -> 0.52 m
  // Girado: 10×50 cm (0.10×0.50): 10 cols × 1 fila -> 0.50 m (GANA girado 90°!)
  const gainRot = calculateRollNesting({
    rollNominalWidthM: 1.05,
    shape: 'RECTANGULAR',
    pieceWidthM: 0.5,
    pieceHeightM: 0.1,
    gapM: 0.005,
    quantity: 10,
    allowRotation: true,
  });
  assert.equal(gainRot.ok, true);
  if (!gainRot.ok) return;
  assert.equal(gainRot.rotated, true);
  assert.equal(gainRot.columns, 10);
  assert.equal(gainRot.rows, 1);
  assert.equal(gainRot.lengthM, 0.5);
});

test('4. Caso 6.14: 12 piezas 30×40 cm en PVC 3 mm (1.22×2.44 m) a $840/hoja', () => {
  const pvc = byCode('RIG-002');
  const nesting = calculateSheetNesting({
    sheetWidthM: pvc.nominal_width_m || 1.22,
    sheetHeightM: pvc.nominal_height_m || 2.44,
    pieceWidthM: 0.3,
    pieceHeightM: 0.4,
    gapM: 0.005,
    quantity: 12,
    allowRotation: true,
  });

  assert.equal(nesting.ok, true);
  if (!nesting.ok) return;

  assert.equal(nesting.piecesPerSheet, 24);
  assert.equal(nesting.netSheets, 1);
  assert.equal(nesting.purchaseSheets, 1);

  const quote = calculateCommercialQuote({
    tax_mode: 'IVA_AGREGADO',
    tax_rate: 0.16,
    lines: [
      {
        product: pvc,
        quantity: nesting.purchaseSheets,
        nesting,
      },
    ],
  });

  assert.equal(quote.subtotal, 840.0);
  assert.equal(quote.tax_amount, 134.4);
  assert.equal(quote.total, 974.4);
  assert.equal(quote.lines[0].snapshot.nesting?.piecesPerSheet, 24);
});

test('5. Caso 6.15: Merma Método A (100 hojas netas + 20% = 120 hojas de compra)', () => {
  assert.equal(applyWasteReserve(100, 20), 120);

  const nesting = calculateSheetNesting({
    sheetWidthM: 1.0,
    sheetHeightM: 1.0,
    pieceWidthM: 1.0,
    pieceHeightM: 1.0,
    gapM: 0,
    quantity: 100,
    wasteReservePct: 20,
  });

  assert.equal(nesting.ok, true);
  if (!nesting.ok) return;
  assert.equal(nesting.netSheets, 100);
  assert.equal(nesting.purchaseSheets, 120);
});

test('6. Validación de exceso: pieza mayor que rollo o hoja devuelve error controlado', () => {
  const rollErr = calculateRollNesting({
    rollNominalWidthM: 0.58,
    shape: 'RECTANGULAR',
    pieceWidthM: 0.7,
    pieceHeightM: 0.8,
    gapM: 0.005,
    quantity: 5,
    allowRotation: true,
  });
  assert.equal(rollErr.ok, false);
  if (!rollErr.ok) {
    assert.match(rollErr.error, /ancho útil del rollo/i);
  }

  const sheetErr = calculateSheetNesting({
    sheetWidthM: 1.22,
    sheetHeightM: 2.44,
    pieceWidthM: 1.5,
    pieceHeightM: 2.6,
    gapM: 0.005,
    quantity: 1,
    allowRotation: true,
  });
  assert.equal(sheetErr.ok, false);
  if (!sheetErr.ok) {
    assert.match(sheetErr.error, /excede el tamaño/i);
  }
});
