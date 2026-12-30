import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateSheetPaperCost,
  getNetPricePerMillar,
  getPricePerSheet,
  PAPER_CATALOG_LOZANO_SEED,
} from './paperCatalogService';

test('1. Seed de Papelera Lozano cubre Bond, Couché, Sulfatada, Opalina, Adhesivo y Cartón con códigos únicos', () => {
  const codes = new Set(PAPER_CATALOG_LOZANO_SEED.map((p) => p.code));
  assert.equal(codes.size, PAPER_CATALOG_LOZANO_SEED.length);
  assert.equal(PAPER_CATALOG_LOZANO_SEED.length, 17);

  for (const cat of ['Bond', 'Couché', 'Sulfatada', 'Opalina', 'Adhesivo', 'Cartón']) {
    assert.ok(
      PAPER_CATALOG_LOZANO_SEED.some((p) => p.category === cat),
      `Falta categoría ${cat}`
    );
  }
});

test('2. Cálculo de costo neto por millar, costo por pliego y costo total con descuento', () => {
  const paper = { price_per_millar: 2890, discount_pct: 10 };
  assert.equal(getNetPricePerMillar(paper), 2601);
  assert.equal(getPricePerSheet(paper), 2.601);
  // 525 pliegos con merma = 0.525 millares × $2,601 = $1,365.525 -> ROUND_HALF_UP $1,365.53
  assert.equal(calculateSheetPaperCost(525, paper), 1365.53);
});
