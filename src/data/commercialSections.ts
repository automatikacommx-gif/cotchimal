import { CatalogProduct } from '../types/catalog';

export type CommercialSectionKey =
  | 'lonas'
  | 'viniles'
  | 'rigidos'
  | 'metales_vial'
  | 'dtf_textil'
  | 'digital_laser'
  | 'offset'
  | 'estructuras'
  | 'playeras'
  | 'promocionales'
  | 'acabados_otros';

export type CommercialSectionId = 'all' | CommercialSectionKey;

export interface CommercialSectionMeta {
  id: CommercialSectionId;
  label: string;
}

export const COMMERCIAL_SECTIONS: CommercialSectionMeta[] = [
  { id: 'all', label: 'Todas' },
  { id: 'lonas', label: 'Lonas' },
  { id: 'viniles', label: 'Viniles' },
  { id: 'rigidos', label: 'Rígidos y Señalización' },
  { id: 'metales_vial', label: 'Metales / Vial' },
  { id: 'dtf_textil', label: 'DTF y Textil' },
  { id: 'digital_laser', label: 'Digital Láser' },
  { id: 'offset', label: 'Offset (Millar)' },
  { id: 'estructuras', label: 'Estructuras y Eventos' },
  { id: 'playeras', label: 'Playeras / Uniformes' },
  { id: 'promocionales', label: 'Promocionales' },
  { id: 'acabados_otros', label: 'Acabados / Otros' },
];

const LONAS_CODES = new Set([
  'ECO-001',
  'ECO-002',
  'ECO-006',
  'ECO-007',
  'ECO-008',
  'UV-001',
]);

const VINILES_CODES = new Set([
  'ECO-003',
  'ECO-004',
  'ECO-005',
  'ECO-010',
  'ECO-011',
  'ECO-012',
  'ECO-013',
  'UV-002',
  'UV-003',
  'UV-005',
  'UV-006',
  'UV-007',
  'UV-008',
  'UV-009',
  'UV-010',
  'UV-011',
  'UV-012',
  'ELEC-001',
  'IMAN-001',
]);

const DTF_TEXTIL_CODES = new Set([
  'DTF-001',
  'DTF-002',
  'TPU-001',
  'UV-004',
]);

const ACABADOS_OTROS_CODES = new Set([
  'ECO-009',
  'ACA-001',
  'ACA-002',
  'ACA-003',
  'ACA-004',
  'ACA-005',
  'ACA-006',
  'ACA-007',
]);

/**
 * Mapeo comercial en frontend (sin alterar códigos ni categorías en Supabase).
 * Cualquier SKU nuevo que no encaje en las familias explícitas cae en 'acabados_otros',
 * salvo que su nombre contenga "Lona", "Rígido/Señal" o su prefijo/categoría corresponda a una familia.
 */
export function getCommercialSection(
  product: Pick<CatalogProduct, 'code' | 'name' | 'category'>
): CommercialSectionKey {
  const code = (product.code || '').trim().toUpperCase();
  const name = (product.name || '').toLowerCase();

  // 1. Códigos explícitos
  if (ACABADOS_OTROS_CODES.has(code)) return 'acabados_otros';
  if (DTF_TEXTIL_CODES.has(code)) return 'dtf_textil';
  if (VINILES_CODES.has(code)) return 'viniles';
  if (LONAS_CODES.has(code)) return 'lonas';

  // 2. Familias por categoría o prefijo de código (antes de heurísticas por nombre)
  if (product.category === 'metales_vial' || code.startsWith('MET-')) {
    return 'metales_vial';
  }
  if (product.category === 'estructuras' || code.startsWith('EST-')) {
    return 'estructuras';
  }
  if (product.category === 'playeras' || code.startsWith('PLA-')) {
    return 'playeras';
  }
  if (product.category === 'promocionales' || code.startsWith('PRO-')) {
    return 'promocionales';
  }
  if (product.category === 'digital_laser' || code.startsWith('DIG-')) {
    return 'digital_laser';
  }
  if (product.category === 'offset' || code.startsWith('OFF-')) {
    return 'offset';
  }
  if (product.category === 'acabados' || code.startsWith('ACA-')) {
    return 'acabados_otros';
  }
  if (
    product.category === 'rigidos' ||
    code.startsWith('RIG-') ||
    /señal|senal|r[ií]gido/.test(name)
  ) {
    return 'rigidos';
  }

  // 3. Regla por nombre para futuras lonas
  if (name.includes('lona')) return 'lonas';

  // 4. Fallback para cualquier producto nuevo creado desde el editor
  return 'acabados_otros';
}

export function countProductsBySection(
  products: CatalogProduct[]
): Record<CommercialSectionId, number> {
  const counts: Record<CommercialSectionId, number> = {
    all: products.length,
    lonas: 0,
    viniles: 0,
    rigidos: 0,
    metales_vial: 0,
    dtf_textil: 0,
    digital_laser: 0,
    offset: 0,
    estructuras: 0,
    playeras: 0,
    promocionales: 0,
    acabados_otros: 0,
  };
  for (const product of products) {
    counts[getCommercialSection(product)] += 1;
  }
  return counts;
}

export function filterProductsBySectionAndSearch(
  products: CatalogProduct[],
  section: CommercialSectionId,
  searchQuery = ''
): CatalogProduct[] {
  const q = searchQuery.trim().toLowerCase();
  return products.filter((p) => {
    if (section !== 'all' && getCommercialSection(p) !== section) {
      return false;
    }
    if (q) {
      const code = (p.code || '').toLowerCase();
      const name = (p.name || '').toLowerCase();
      const format = String(p.metadata?.format_label || '').toLowerCase();
      const category = (p.category || '').toLowerCase();
      if (
        !code.includes(q) &&
        !name.includes(q) &&
        !format.includes(q) &&
        !category.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });
}
