import assert from 'node:assert/strict';
import test from 'node:test';
import { CATALOG_V4_SEED } from './catalogV4Seed';
import {
  countProductsBySection,
  filterProductsBySectionAndSearch,
  getCommercialSection,
} from './commercialSections';

test('1. Todos los 99 productos v4 se agrupan en sus Secciones Comerciales exactas', () => {
  const counts = countProductsBySection(CATALOG_V4_SEED);
  assert.equal(counts.all, CATALOG_V4_SEED.length);
  assert.equal(counts.all, 99);
  assert.equal(counts.lonas, 6);
  assert.equal(counts.viniles, 19);
  assert.equal(counts.rigidos, 9);
  assert.equal(counts.metales_vial, 4);
  assert.equal(counts.dtf_textil, 4);
  assert.equal(counts.digital_laser, 10);
  assert.equal(counts.offset, 24);
  assert.equal(counts.estructuras, 6);
  assert.equal(counts.playeras, 3);
  assert.equal(counts.promocionales, 6);
  assert.equal(counts.acabados_otros, 8);

  const sum =
    counts.lonas +
    counts.viniles +
    counts.rigidos +
    counts.metales_vial +
    counts.dtf_textil +
    counts.digital_laser +
    counts.offset +
    counts.estructuras +
    counts.playeras +
    counts.promocionales +
    counts.acabados_otros;
  assert.equal(sum, counts.all);

  // Casos clave explícitos
  assert.equal(getCommercialSection({ code: 'ECO-001', name: 'Lona gran formato', category: 'ecosolvente' }), 'lonas');
  assert.equal(getCommercialSection({ code: 'UV-001', name: 'Lona UV', category: 'uv' }), 'lonas');
  assert.equal(getCommercialSection({ code: 'ECO-003', name: 'Vinil impreso alta res', category: 'ecosolvente' }), 'viniles');
  assert.equal(getCommercialSection({ code: 'ELEC-001', name: 'Electrostático', category: 'dtf_tpu_especiales' }), 'viniles');
  assert.equal(getCommercialSection({ code: 'IMAN-001', name: 'Vinil imantado', category: 'dtf_tpu_especiales' }), 'viniles');
  assert.equal(getCommercialSection({ code: 'UV-004', name: 'Vinil textil UV', category: 'uv' }), 'dtf_textil');
  assert.equal(getCommercialSection({ code: 'ECO-009', name: 'Laminado', category: 'ecosolvente' }), 'acabados_otros');
  assert.equal(getCommercialSection({ code: 'ACA-006', name: 'Laminado vinil', category: 'acabados' }), 'acabados_otros');
  assert.equal(getCommercialSection({ code: 'EST-003', name: 'Roll Up Estándar', category: 'estructuras' }), 'estructuras');
  assert.equal(getCommercialSection({ code: 'PLA-001', name: 'Playera Algodón', category: 'playeras' }), 'playeras');
  assert.equal(getCommercialSection({ code: 'PRO-002', name: 'Termo Metálico', category: 'promocionales' }), 'promocionales');
});

test('2. Productos nuevos se clasifican por nombre ("Lona" / rígido) o caen en Acabados / Otros', () => {
  assert.equal(
    getCommercialSection({ code: 'NEW-001', name: 'Lona reflectiva nocturna', category: 'ecosolvente' }),
    'lonas'
  );
  assert.equal(
    getCommercialSection({ code: 'NEW-002', name: 'Señalética acrílico 6mm', category: 'dtf_tpu_especiales' }),
    'rigidos'
  );
  assert.equal(
    getCommercialSection({ code: 'SRV-001', name: 'Servicio de instalación especial', category: 'dtf_tpu_especiales' }),
    'acabados_otros'
  );
});

test('3. Búsqueda rápida por texto dentro de todas o una sección específica', () => {
  const micro = filterProductsBySectionAndSearch(CATALOG_V4_SEED, 'all', 'micro');
  assert.deepEqual(
    micro.map((p) => p.code),
    ['ECO-004']
  );

  const volantes = filterProductsBySectionAndSearch(CATALOG_V4_SEED, 'offset', 'volante');
  assert.ok(volantes.length >= 8);
  assert.ok(volantes.every((p) => p.code.startsWith('OFF-')));

  const volantesInLonas = filterProductsBySectionAndSearch(CATALOG_V4_SEED, 'lonas', 'volante');
  assert.equal(volantesInLonas.length, 0);
});
