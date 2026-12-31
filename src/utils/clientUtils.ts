import { Client } from '../types';

export const COMMON_CLIENT_ID = '00000000-0000-4000-8000-000000000099';
export const COMMON_CLIENT_NAME = 'Cliente Común (Cotización Rápida)';
export const COMMON_CLIENT_PDF_LABEL = 'Público en General';

export const COMMON_CLIENT_SEED: Client = {
  id: COMMON_CLIENT_ID,
  user_id: '00000000-0000-0000-0000-000000000001',
  business_name: COMMON_CLIENT_NAME,
  rfc: 'XAXX010101000',
  contact_name: '',
  contact_role: '',
  email: '',
  phone: '',
  address: '',
  category: 'Corporativo',
  tags: ['#Cotización Rápida', '#Público en General'],
  notes: 'Cliente genérico para cotizaciones rápidas sin datos fiscales específicos.',
  cfdi_use: 'S01 Sin efectos fiscales',
  tax_regime: '616 Sin obligaciones fiscales',
  total_billed: 0,
  quotes_count: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const normalizeName = (raw?: string | null): string =>
  (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function isCommonClient(
  client?: Pick<Client, 'id' | 'business_name'> | null
): boolean {
  if (!client) return false;
  if (client.id === COMMON_CLIENT_ID) return true;
  const norm = normalizeName(client.business_name);
  return norm.includes('cliente comun') || norm === 'publico en general';
}

/**
 * Ordena clientes manteniendo "Cliente Común (Cotización Rápida)" siempre primero
 * y ordenando el resto de la A a la Z respetando acentos y mayúsculas/minúsculas.
 */
export function sortClientsAZ(clients: Client[]): Client[] {
  return [...clients].sort((a, b) => {
    const aCommon = isCommonClient(a);
    const bCommon = isCommonClient(b);
    if (aCommon !== bCommon) return aCommon ? -1 : 1;

    const nameA = (a.business_name || a.contact_name || '').trim();
    const nameB = (b.business_name || b.contact_name || '').trim();
    return nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
  });
}

/**
 * Garantiza que "Cliente Común (Cotización Rápida)" exista en la lista
 * y devuelve el arreglo ordenado (Cliente Común primero + resto A–Z).
 */
export function ensureCommonClientAndSort(clients: Client[]): Client[] {
  const hasCommon = clients.some((c) => isCommonClient(c));
  const combined = hasCommon ? clients : [COMMON_CLIENT_SEED, ...clients];
  return sortClientsAZ(combined);
}
