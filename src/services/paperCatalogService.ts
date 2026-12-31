import { roundHalfUp } from '../engine/commercialPricingEngine';

export type LozanoPaperCategory =
  | 'Bond'
  | 'Couché'
  | 'Sulfatada'
  | 'Opalina'
  | 'Adhesivo'
  | 'Cartón'
  | 'Especial';

export const LOZANO_PAPER_CATEGORIES: LozanoPaperCategory[] = [
  'Bond',
  'Couché',
  'Sulfatada',
  'Opalina',
  'Adhesivo',
  'Cartón',
  'Especial',
];

export interface LozanoPaper {
  id?: string;
  code: string;
  provider: string;
  source_url: string;
  category: LozanoPaperCategory;
  name: string;
  grammage: string;
  sheet_width_cm: number;
  sheet_height_cm: number;
  price_per_millar: number;
  discount_pct: number;
  includes_iva: boolean;
  updated_at?: string;
  is_active?: boolean;
}

export interface LozanoPaperCreateInput {
  code: string;
  category: LozanoPaperCategory;
  name: string;
  grammage: string;
  sheet_width_cm: number;
  sheet_height_cm: number;
  price_per_millar: number;
  discount_pct?: number;
  includes_iva?: boolean;
  provider?: string;
  source_url?: string;
}

export interface LozanoPaperUpdateInput {
  price_per_millar?: number;
  discount_pct?: number;
  includes_iva?: boolean;
  name?: string;
  grammage?: string;
  category?: LozanoPaperCategory;
  sheet_width_cm?: number;
  sheet_height_cm?: number;
}

export const LOZANO_LIST_LABEL = 'Lozano · Lista Nº 12 (21 Dic 2026)';

const TABLE_NAME = 'paper_catalog_lozano';
const CACHE_KEY = 'chimal_paper_catalog_lozano_v3_no12_dic2026';
const CACHE_TTL_MS = 60 * 1000;

/**
 * Catálogo base de Papelerías Lozano — Lista oficial Nº 12 (21 de diciembre de 2026).
 * Precios de lista regulares por millar (MXN) antes de descuento + IVA (sin precios de oferta).
 */
export const PAPER_CATALOG_LOZANO_SEED: LozanoPaper[] = [
  // Bond (4) — Pág. 1 del tarifario (BB36E, BB50E, BB44E, BB60E)
  { code: 'LOZ-BOND-75-5787', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Bond', name: 'Bond Blanco 75 g (BB36E)', grammage: '75 g', sheet_width_cm: 57, sheet_height_cm: 87, price_per_millar: 1113, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-BOND-75-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Bond', name: 'Bond Blanco 75 g (BB50E)', grammage: '75 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 1499, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-BOND-90-5787', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Bond', name: 'Bond Blanco 90 g (BB44E)', grammage: '90 g', sheet_width_cm: 57, sheet_height_cm: 87, price_per_millar: 1350, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-BOND-90-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Bond', name: 'Bond Blanco 90 g (BB60E)', grammage: '90 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 1798, discount_pct: 0, includes_iva: false, is_active: true },

  // Couché Tentazione 2C Brillante (6) — Pág. 6 (Q2C7461, Q2C8261, Q2C10070, Q2C13970, Q2C16970, Q2C19970)
  { code: 'LOZ-COU-135-6190', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 130/135 g (Q2C7461)', grammage: '130 g', sheet_width_cm: 61, sheet_height_cm: 90, price_per_millar: 1903, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-COU-150-6190', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 150 g (Q2C8261)', grammage: '150 g', sheet_width_cm: 61, sheet_height_cm: 90, price_per_millar: 2199, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-COU-150-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 150 g (Q2C10070)', grammage: '150 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 2665, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-COU-200-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 200 g (Q2C13970)', grammage: '200 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 3545, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-COU-250-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 250 g (Q2C16970)', grammage: '250 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 4517, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-COU-300-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Couché', name: 'Couché Brillante 300 g (Q2C19970)', grammage: '300 g', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 5317, discount_pct: 0, includes_iva: false, is_active: true },

  // Sulfatada 1C Multicapa Zenith (3) — Pág. 8 (SBS1C 11.80, 13.70, 15.70 pts · con hojeado)
  { code: 'LOZ-SUL-12P-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Sulfatada', name: 'Cartulina Sulfatada 1C 12 pts (SBS1C)', grammage: '12 pts', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 5594, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-SUL-14P-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Sulfatada', name: 'Cartulina Sulfatada 1C 14 pts (SBS1C)', grammage: '14 pts', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 5320, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-SUL-16P-7095', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Sulfatada', name: 'Cartulina Sulfatada 1C 16 pts (SBS1C)', grammage: '16 pts', sheet_width_cm: 70, sheet_height_cm: 95, price_per_millar: 5760, discount_pct: 0, includes_iva: false, is_active: true },

  // Opalina Ultra Blanca VanGogh (2) — Pág. 15 (POPA57, COPA56)
  { code: 'LOZ-OPA-125-5787', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Opalina', name: 'Opalina Blanca 125 g (POPA57)', grammage: '125 g', sheet_width_cm: 57, sheet_height_cm: 87, price_per_millar: 3631, discount_pct: 0, includes_iva: false, is_active: true },
  { code: 'LOZ-OPA-225-5787', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Opalina', name: 'Cartulina Opalina 225 g (COPA56)', grammage: '225 g', sheet_width_cm: 57, sheet_height_cm: 87, price_per_millar: 6582, discount_pct: 0, includes_iva: false, is_active: true },

  // Adhesivo Fedrigoni sin suaje (1) — Pág. 7 (FADHFB)
  { code: 'LOZ-ADH-COU-5166', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Adhesivo', name: 'Papel Adhesivo Couché 80 g (FADHFB)', grammage: '80 g', sheet_width_cm: 51, sheet_height_cm: 66, price_per_millar: 5037, discount_pct: 0, includes_iva: false, is_active: true },

  // Cartón Eska Board (1) — Pág. 10 (CGEB2 · formato oficial 93×130 cm)
  { code: 'LOZ-CAR-ESKA-70100', provider: 'Papelera Lozano', source_url: 'https://lozano.com.mx/', category: 'Cartón', name: 'Cartón Eska Board 2 mm (CGEB2)', grammage: '2 mm', sheet_width_cm: 93, sheet_height_cm: 130, price_per_millar: 44801, discount_pct: 0, includes_iva: false, is_active: true },
];

/** Costo neto por millar aplicando el descuento comercial. */
export function getNetPricePerMillar(
  paper: Pick<LozanoPaper, 'price_per_millar' | 'discount_pct'>
): number {
  const listPrice = Math.max(0, Number(paper.price_per_millar) || 0);
  const disc = Math.min(100, Math.max(0, Number(paper.discount_pct) || 0));
  return roundHalfUp(listPrice * (1 - disc / 100), 2);
}

/** Costo por pliego individual (`neto / 1000`). */
export function getPricePerSheet(
  paper: Pick<LozanoPaper, 'price_per_millar' | 'discount_pct'>
): number {
  return roundHalfUp(getNetPricePerMillar(paper) / 1000, 4);
}

/** Costo total de papel = `(pliegos_totales_con_merma / 1000) × precio_neto_millar`. */
export function calculateSheetPaperCost(
  totalSheetsWithWaste: number,
  paper: Pick<LozanoPaper, 'price_per_millar' | 'discount_pct'>
): number {
  const sheets = Math.max(0, Number(totalSheetsWithWaste) || 0);
  const netMillar = getNetPricePerMillar(paper);
  return roundHalfUp((sheets / 1000) * netMillar, 2);
}

let cachedPapers: LozanoPaper[] = PAPER_CATALOG_LOZANO_SEED;
let cachedSource: 'supabase' | 'seed' = 'seed';
let lastLoadedAt = 0;

const mapPaperRow = (row: any): LozanoPaper => ({
  id: row.id,
  code: row.code,
  provider: row.provider || 'Papelera Lozano',
  source_url: row.source_url || 'https://lozano.com.mx/',
  category: row.category,
  name: row.name,
  grammage: row.grammage,
  sheet_width_cm: Number(row.sheet_width_cm),
  sheet_height_cm: Number(row.sheet_height_cm),
  price_per_millar: Number(row.price_per_millar),
  discount_pct: Number(row.discount_pct || 0),
  includes_iva: Boolean(row.includes_iva),
  updated_at: row.updated_at,
  is_active: row.is_active !== false,
});

const sortPapers = (list: LozanoPaper[]) =>
  [...list].sort((a, b) => a.code.localeCompare(b.code, 'es-MX', { numeric: true }));

const saveLocalCache = (papers: LozanoPaper[]) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(papers));
  } catch {
    // ignore storage errors
  }
};

const loadLocalCache = (): LozanoPaper[] | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
};

const formatError = (err: any, fallback: string, isTableMissingError: (e: any) => boolean): string => {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Acceso denegado por Supabase RLS: solo administradores pueden editar el catálogo de papeles.';
  }
  if (code === '23505' || /duplicate key|unique constraint/i.test(msg)) {
    return 'Ya existe un papel con ese código SKU en el catálogo.';
  }
  if (isTableMissingError(err)) {
    return 'La tabla paper_catalog_lozano aún no existe en Supabase. Ejecuta 20261230_paper_catalog_lozano.sql.';
  }
  return msg || fallback;
};

export const paperCatalogService = {
  getCachedPapers(): { papers: LozanoPaper[]; source: 'supabase' | 'seed' } {
    const local = loadLocalCache();
    if (local) cachedPapers = local;
    return { papers: cachedPapers, source: cachedSource };
  },

  async getPapers(
    forceRefresh = false
  ): Promise<{ papers: LozanoPaper[]; source: 'supabase' | 'seed' }> {
    if (!forceRefresh && lastLoadedAt > 0 && Date.now() - lastLoadedAt < CACHE_TTL_MS) {
      return { papers: cachedPapers, source: cachedSource };
    }

    const { supabase, isSupabaseConfigured, isTableMissingError } = await import('../lib/supabase');
    if (!isSupabaseConfigured()) {
      cachedSource = 'seed';
      return { papers: PAPER_CATALOG_LOZANO_SEED, source: 'seed' };
    }

    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .select('*')
        .eq('is_active', true)
        .order('code', { ascending: true });

      if (error || !data || data.length === 0) {
        if (error && !isTableMissingError(error)) {
          console.warn('Error cargando paper_catalog_lozano:', error.message);
        }
        cachedSource = 'seed';
        return { papers: cachedPapers, source: 'seed' };
      }

      const mapped = data.map(mapPaperRow);
      cachedPapers = mapped;
      cachedSource = 'supabase';
      lastLoadedAt = Date.now();
      saveLocalCache(mapped);
      return { papers: mapped, source: 'supabase' };
    } catch (err) {
      console.warn('Excepción consultando paper_catalog_lozano:', err);
      cachedSource = 'seed';
      return { papers: cachedPapers, source: 'seed' };
    }
  },

  async updatePaper(
    id: string,
    patch: LozanoPaperUpdateInput
  ): Promise<{ data: LozanoPaper | null; error: string | null }> {
    if (patch.price_per_millar !== undefined && (!Number.isFinite(patch.price_per_millar) || patch.price_per_millar <= 0)) {
      return { data: null, error: 'El precio por millar debe ser mayor a 0.' };
    }
    if (patch.discount_pct !== undefined && (!Number.isFinite(patch.discount_pct) || patch.discount_pct < 0 || patch.discount_pct > 100)) {
      return { data: null, error: 'El descuento debe estar entre 0% y 100%.' };
    }

    const { supabase, isSupabaseConfigured, isTableMissingError } = await import('../lib/supabase');
    if (!isSupabaseConfigured()) {
      return { data: null, error: 'Supabase no está configurado.' };
    }
    if (!id) {
      return {
        data: null,
        error: 'Registro local sin ID de Supabase. Ejecuta 20261230_paper_catalog_lozano.sql y recarga.',
      };
    }

    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .update({
          ...patch,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !data) {
        return {
          data: null,
          error: formatError(error, 'No se pudo actualizar el papel.', isTableMissingError),
        };
      }

      const updated = mapPaperRow(data);
      cachedPapers = sortPapers(
        cachedPapers.map((p) => (p.id === updated.id || p.code === updated.code ? updated : p))
      );
      cachedSource = 'supabase';
      lastLoadedAt = Date.now();
      saveLocalCache(cachedPapers);
      return { data: updated, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: formatError(err, 'Error inesperado al actualizar el papel.', isTableMissingError),
      };
    }
  },

  async createPaper(
    payload: LozanoPaperCreateInput
  ): Promise<{ data: LozanoPaper | null; error: string | null }> {
    const code = payload.code.trim().toUpperCase();
    const name = payload.name.trim();
    const grammage = payload.grammage.trim();

    if (!code) return { data: null, error: 'El código SKU es obligatorio.' };
    if (!name) return { data: null, error: 'El nombre del papel es obligatorio.' };
    if (!grammage) return { data: null, error: 'El gramaje o calibre es obligatorio.' };
    if (!Number.isFinite(payload.sheet_width_cm) || payload.sheet_width_cm <= 0 || !Number.isFinite(payload.sheet_height_cm) || payload.sheet_height_cm <= 0) {
      return { data: null, error: 'Las medidas del pliego deben ser mayores a 0 cm.' };
    }
    if (!Number.isFinite(payload.price_per_millar) || payload.price_per_millar <= 0) {
      return { data: null, error: 'El precio por millar debe ser mayor a 0.' };
    }

    const { supabase, isSupabaseConfigured, isTableMissingError } = await import('../lib/supabase');
    if (!isSupabaseConfigured()) {
      return { data: null, error: 'Supabase no está configurado.' };
    }

    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .insert([
          {
            code,
            provider: payload.provider?.trim() || 'Papelera Lozano',
            source_url: payload.source_url?.trim() || 'https://lozano.com.mx/',
            category: payload.category,
            name,
            grammage,
            sheet_width_cm: payload.sheet_width_cm,
            sheet_height_cm: payload.sheet_height_cm,
            price_per_millar: payload.price_per_millar,
            discount_pct: payload.discount_pct ?? 0,
            includes_iva: Boolean(payload.includes_iva),
            is_active: true,
          },
        ])
        .select('*')
        .single();

      if (error || !data) {
        return {
          data: null,
          error: formatError(error, 'No se pudo dar de alta el papel.', isTableMissingError),
        };
      }

      const created = mapPaperRow(data);
      cachedPapers = sortPapers([
        ...cachedPapers.filter((p) => p.code !== created.code),
        created,
      ]);
      cachedSource = 'supabase';
      lastLoadedAt = Date.now();
      saveLocalCache(cachedPapers);
      return { data: created, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: formatError(err, 'Error inesperado al crear el papel.', isTableMissingError),
      };
    }
  },
};
