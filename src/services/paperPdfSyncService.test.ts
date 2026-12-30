import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calcPriceVariationPct,
  filterRelevantLozanoLines,
} from './paperPdfSyncService';

test('1. filterRelevantLozanoLines conserva filas de papel/precio y elimina ruido sin relevancia', () => {
  const raw = [
    'Aviso de privacidad general',
    'Todos los derechos reservados',
    'Bond Blanco 75 g 57x87 $1,190.00',
    'Couché Brillante 150 g 70x95 3,050.00',
    'Visítanos en nuestra sucursal centro',
    'Bond Blanco 75 g 57x87 $1,190.00', // duplicado exacto
    'Cartulina Sulfatada 14 pts 70x95 $5,400.00',
  ].join('\n');

  const filtered = filterRelevantLozanoLines(raw);
  const lines = filtered.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /Bond Blanco 75 g/);
  assert.match(lines[1], /Couché Brillante 150 g/);
  assert.match(lines[2], /Cartulina Sulfatada 14 pts/);
});

test('2. calcPriceVariationPct calcula incrementos y descuentos con ROUND_HALF_UP', () => {
  assert.equal(calcPriceVariationPct(1000, 1100), 10);
  assert.equal(calcPriceVariationPct(1000, 925), -7.5);
  assert.equal(calcPriceVariationPct(1120, 1190), 6.3);
  assert.equal(calcPriceVariationPct(0, 100), 0);
});
