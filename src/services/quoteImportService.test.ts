import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG_V4_SEED } from '../data/catalogV4Seed';
import {
  AI_OVERLOADED_USER_MESSAGE,
  buildCatalogSummary,
  buildCleanImportedNotes,
  isAiOverloadedError,
  mapImportedItemsToPreloadedLines,
  normalizeImportedItemsForPreview,
  resolveAiFunctionError,
  SPECIAL_FALLBACK_WARNING,
} from './quoteImportService';

test('1. buildCatalogSummary genera arreglo compacto con code, name, billing_unit y category', () => {
  const summary = buildCatalogSummary(CATALOG_V4_SEED);
  assert.equal(summary.length, CATALOG_V4_SEED.length);
  const first = summary.find((s) => s.code === 'ECO-001');
  assert.deepEqual(first, {
    code: 'ECO-001',
    name: 'Lona gran formato',
    billing_unit: 'm2',
    category: 'ecosolvente',
  });

  // Offset incluye tamaño y papel base explícito (1/4 vs 1/2 carta vs Oficio)
  const volanteHalf = summary.find((s) => s.code === 'OFF-014');
  assert.deepEqual(volanteHalf, {
    code: 'OFF-014',
    name: 'Volante 4x1 · 1/2 carta · Couché 150g',
    billing_unit: 'thousand',
    category: 'offset',
  });

  // Digital Láser, Acabados y Metales/Vial están incluidos en el resumen enviado al Importador IA
  assert.ok(summary.some((s) => s.code === 'DIG-009' && s.category === 'digital_laser'));
  assert.ok(summary.some((s) => s.code === 'ACA-004' && s.category === 'acabados'));
  assert.ok(summary.some((s) => s.code === 'OFF-020' && s.name.includes('Tríptico')));
  assert.ok(summary.some((s) => s.code === 'MET-001' && s.category === 'metales_vial'));
  assert.ok(summary.some((s) => s.code === 'MET-002' && s.category === 'metales_vial'));
});

test('2. mapImportedItemsToPreloadedLines convierte nesting (m->cm), m², ml y omite matched_code null', () => {
  const lines = mapImportedItemsToPreloadedLines(
    [
      {
        matched_code: 'ECO-013',
        raw_description: '1000 etiquetas de 5x10 cm laminadas',
        quantity: 1000,
        width_m: 0.05,
        height_m: 0.1,
        use_nesting: true,
        notes: 'Con corte a registro',
        confidence: 'HIGH',
      },
      {
        matched_code: 'ECO-001',
        raw_description: '4 lonas 2x1 m',
        quantity: 4,
        width_m: 2,
        height_m: 1,
        use_nesting: false,
        notes: 'Con ojillos',
        confidence: 'HIGH',
      },
      {
        matched_code: 'DTF-001',
        raw_description: 'DTF textil 2.5 m',
        quantity: 1,
        width_m: 2.5,
        height_m: null,
        use_nesting: false,
        notes: '',
        confidence: 'MEDIUM',
      },
      {
        matched_code: null,
        raw_description: 'Artículo desconocido',
        quantity: 3,
        width_m: null,
        height_m: null,
        use_nesting: false,
        notes: '',
        confidence: 'LOW',
      },
    ],
    CATALOG_V4_SEED
  );

  assert.equal(lines.length, 3);

  // Etiquetas -> modo acomodo en cm
  assert.equal(lines[0].productCode, 'ECO-013');
  assert.equal(lines[0].useNesting, true);
  assert.equal(lines[0].nestingPieceWidth, 5);
  assert.equal(lines[0].nestingPieceHeight, 10);
  assert.equal(lines[0].nestingUnit, 'cm');
  assert.equal(lines[0].nestingQuantity, 1000);

  // Lonas -> área directa en m
  assert.equal(lines[1].productCode, 'ECO-001');
  assert.equal(lines[1].quantity, 4);
  assert.equal(lines[1].width, 2);
  assert.equal(lines[1].height, 1);
  assert.equal(lines[1].dimensionUnit, 'm');

  // DTF -> metros lineales
  assert.equal(lines[2].productCode, 'DTF-001');
  assert.equal(lines[2].linearLength, 2.5);
  assert.equal(lines[2].linearMode, 'FRACTIONAL');
});

test('3. resolveAiFunctionError detecta AI_OVERLOADED (HTTP 200) y oculta errores técnicos non-2xx', () => {
  const overloaded = resolveAiFunctionError(
    {
      ok: false,
      errorCode: 'AI_OVERLOADED',
      error: 'El servicio de IA está saturado en este momento. Por favor, intenta de nuevo en unos segundos.',
    },
    null
  );
  assert.ok(overloaded);
  assert.equal(isAiOverloadedError(overloaded), true);
  assert.equal(overloaded.message, AI_OVERLOADED_USER_MESSAGE);

  const non2xx = resolveAiFunctionError(null, {
    message: 'Edge Function returned a non-2xx status code',
  });
  assert.ok(non2xx);
  assert.equal(isAiOverloadedError(non2xx), true);
  assert.equal(non2xx.message, AI_OVERLOADED_USER_MESSAGE);

  const genericOk = resolveAiFunctionError({ items: [] }, null);
  assert.equal(genericOk, null);
});

test('4. buildCleanImportedNotes evita duplicados y aclara sustitución de gramaje (130g -> Couché 150g)', () => {
  const volante4x4 = CATALOG_V4_SEED.find((p) => p.code === 'OFF-019')!;
  const note = buildCleanImportedNotes(
    {
      notes: 'Frente y vuelta a color (4x4) · Frente y vuelta a color (4x4)',
      raw_description: 'Volante 4x4 130g · Corte recto',
    },
    volante4x4
  );
  assert.match(note, /Nota: Cotizado en estándar Couché 150g \(cliente solicitó 130g\)/);
  assert.doesNotMatch(note, /Frente y vuelta a color \(4x4\).*Frente y vuelta/i);
  assert.match(note, /Corte recto/);
  assert.doesNotMatch(note, /Volante 4x4 130g/);

  const exactMatch = buildCleanImportedNotes(
    {
      notes: 'Frente y vuelta a color (4x4)',
      raw_description: 'Volante 4x4 · 1/2 carta · Couché 150g',
    },
    volante4x4
  );
  assert.equal(exactMatch, '');
});

test('5. normalizeImportedItemsForPreview y mapeo convierten trabajos sin SKU en ESP-000 marcado', () => {
  const preview = normalizeImportedItemsForPreview(
    [
      {
        matched_code: null,
        raw_description: '500 catálogos engrapados a caballo 24 págs 14.5x21 cm',
        quantity: 500,
        width_m: 0.145,
        height_m: 0.21,
        use_nesting: false,
        notes: 'Portada couché 250g, interiores couché 135g',
        confidence: 'LOW',
      },
      {
        matched_code: 'ECO-001',
        raw_description: '2 lonas 2x1 m',
        quantity: 2,
        width_m: 2,
        height_m: 1,
        use_nesting: false,
        notes: 'Con ojillos',
        confidence: 'HIGH',
      },
    ],
    CATALOG_V4_SEED
  );

  assert.equal(preview[0].matched_code, 'ESP-000');
  assert.equal(preview[0].selected, true);
  assert.equal(preview[0].warning, SPECIAL_FALLBACK_WARNING);
  assert.equal(preview[1].matched_code, 'ECO-001');
  assert.equal(preview[1].selected, true);

  const mapped = mapImportedItemsToPreloadedLines(preview, CATALOG_V4_SEED);
  assert.equal(mapped.length, 2);
  assert.equal(mapped[0].productCode, 'ESP-000');
  assert.equal(mapped[0].quantity, 500);
  assert.equal(mapped[0].specialBillingUnit, 'piece');
  assert.equal(mapped[0].useOverridePrice, true);
  assert.equal(mapped[0].overrideUnitPrice, 0);
  assert.equal(mapped[0].priceSource, 'MANUAL');
  assert.equal(mapped[0].useNesting, false);
  assert.match(mapped[0].notes || '', /catálogos engrapados a caballo/i);
  assert.match(mapped[0].notes || '', /Portada couché 250g/i);
});
