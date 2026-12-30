import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRollQuoteDescription,
  calculateRollImposition,
} from './rollImpositionEngine';

test('1. Rollo 61 cm con margen de 2 cm por lado -> ancho útil 57 cm y cálculo de filas/ml/m²', () => {
  const res = calculateRollImposition({
    rollWidthCm: 61,
    rollerMarginCm: 2,
    pieceWidthCm: 10,
    pieceHeightCm: 15,
    quantity: 100,
    gapCm: 0.5,
    leadTrimCm: 10,
    wastePct: 0,
    allowRotation: true,
    includeTransfer: true,
    complexWeeding: true,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.usableWidthCm, 57);
  // Orientación normal: 10 cm en 57 cm => floor((57 + 0.5)/10.5) = 5 cols, 20 filas, largo = 20*15 + 19*0.5 = 309.5 cm = 3.095 m
  // Orientación rotada 90°: 15 cm en 57 cm => floor((57 + 0.5)/15.5) = 3 cols, 34 filas, largo = 34*10 + 33*0.5 = 356.5 cm
  assert.equal(res.rotated, false);
  assert.equal(res.piecesPerRow, 5);
  assert.equal(res.totalRows, 20);
  assert.equal(res.totalLengthExactM, 3.2); // 3.095 + 0.10 = 3.195 -> 3.20
  assert.equal(res.commercialHalfMl, 3.5);
  assert.equal(res.commercialFullMl, 4);
  assert.equal(res.totalAreaM2, 1.95); // 0.61 * 3.20 = 1.952 -> 1.95
  assert.equal(res.transferLengthM, 3.2);
  assert.equal(res.transferAreaM2, 1.95);

  const desc = buildRollQuoteDescription(res, 'Recorte de vinil');
  assert.match(desc, /Recorte de vinil \(100 pzas de 10×15 cm en rollo 61 cm — 3\.20 ml \/ 1\.95 m²\)/);
  assert.match(desc, /\+ Papel transfer/);
  assert.match(desc, /Depilado complejo/);
});

test('2. Rotación automática ahorra metros lineales vs rotación bloqueada', () => {
  const autoRot = calculateRollImposition({
    rollWidthCm: 61,
    rollerMarginCm: 2,
    pieceWidthCm: 50,
    pieceHeightCm: 10,
    quantity: 10,
    gapCm: 0.5,
    leadTrimCm: 0,
    allowRotation: true,
  });
  const locked = calculateRollImposition({
    rollWidthCm: 61,
    rollerMarginCm: 2,
    pieceWidthCm: 50,
    pieceHeightCm: 10,
    quantity: 10,
    gapCm: 0.5,
    leadTrimCm: 0,
    allowRotation: false,
  });

  assert.equal(autoRot.ok, true);
  assert.equal(locked.ok, true);
  if (!autoRot.ok || !locked.ok) return;

  // Normal (50x10): 1 pza/fila, 10 filas * 10 cm + 9*0.5 = 104.5 cm = 1.045 m
  // Rotada (10x50): 5 pzas/fila, 2 filas * 50 cm + 1*0.5 = 100.5 cm = 1.005 m -> ¡menor!
  assert.equal(autoRot.rotated, true);
  assert.equal(autoRot.piecesPerRow, 5);
  assert.equal(locked.rotated, false);
  assert.equal(locked.piecesPerRow, 1);
  assert.ok(autoRot.netLengthM < locked.netLengthM);
  assert.ok(autoRot.savedLengthM > 0);
});

test('3. Validación controlada cuando la pieza excede el ancho útil del rollo', () => {
  const res = calculateRollImposition({
    rollWidthCm: 61,
    rollerMarginCm: 2,
    pieceWidthCm: 60,
    pieceHeightCm: 70,
    quantity: 5,
    allowRotation: true,
  });
  assert.equal(res.ok, false);
});

test('4. % de merma adicional incrementa ml y m² cobrables', () => {
  const res = calculateRollImposition({
    rollWidthCm: 122,
    rollerMarginCm: 2,
    pieceWidthCm: 20,
    pieceHeightCm: 20,
    quantity: 10,
    gapCm: 1,
    leadTrimCm: 0,
    wastePct: 10,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  // Ancho útil = 118 cm -> floor(119/21) = 5 cols, 2 filas -> largo neto = 2*20 + 1 = 41 cm = 0.41 m
  // +10% merma = 0.451 -> 0.45 m
  assert.equal(res.piecesPerRow, 5);
  assert.equal(res.totalRows, 2);
  assert.equal(res.totalLengthExactM, 0.45);
});
