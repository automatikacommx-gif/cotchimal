import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from '../types';
import {
  COMMON_CLIENT_ID,
  COMMON_CLIENT_NAME,
  ensureCommonClientAndSort,
  isCommonClient,
  sortClientsAZ,
} from './clientUtils';

const makeClient = (id: string, business_name: string): Client => ({
  id,
  business_name,
  rfc: 'AAA010101AAA',
  contact_name: '',
  contact_role: '',
  email: '',
  phone: '',
  address: '',
  category: 'Corporativo',
  tags: [],
  notes: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
});

test('1. sortClientsAZ fija Cliente Común primero y ordena el resto A-Z respetando acentos', () => {
  const list = [
    makeClient('1', 'Zapatería León'),
    makeClient('2', 'área Gráfica'),
    makeClient('3', 'Norte Impresiones'),
    makeClient('4', 'Ñandú Editorial'),
    makeClient(COMMON_CLIENT_ID, COMMON_CLIENT_NAME),
    makeClient('5', 'Banco Central'),
  ];

  const sorted = sortClientsAZ(list).map((c) => c.business_name);
  assert.deepEqual(sorted, [
    COMMON_CLIENT_NAME,
    'área Gráfica',
    'Banco Central',
    'Norte Impresiones',
    'Ñandú Editorial',
    'Zapatería León',
  ]);
});

test('2. ensureCommonClientAndSort agrega Cliente Común si falta y evita duplicarlo', () => {
  const withoutCommon = [makeClient('1', 'Beta'), makeClient('2', 'Alfa')];
  const res1 = ensureCommonClientAndSort(withoutCommon);
  assert.equal(res1.length, 3);
  assert.equal(res1[0].business_name, COMMON_CLIENT_NAME);
  assert.equal(res1[1].business_name, 'Alfa');
  assert.equal(res1[2].business_name, 'Beta');

  const res2 = ensureCommonClientAndSort(res1);
  assert.equal(res2.length, 3);
  assert.equal(isCommonClient(res2[0]), true);
  assert.equal(isCommonClient({ id: 'x', business_name: 'Cliente común rápido' }), true);
  assert.equal(isCommonClient({ id: 'y', business_name: 'Distribuidora Automotriz' }), false);
});
