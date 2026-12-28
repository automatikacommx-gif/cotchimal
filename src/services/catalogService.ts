import { supabase, isSupabaseConfigured, isTableMissingError } from '../lib/supabase';
import { CATALOG_V4_SEED, PRICE_LIST_V4 } from '../data/catalogV4Seed';
import {
  BillingUnit,
  CatalogCategory,
  CatalogProduct,
  CatalogProductMetadata,
  CatalogStatus,
  PriceList,
} from '../types/catalog';

const CATALOG_CACHE_KEY = 'chimal_catalog_v4_cache';

let cachedPriceList: PriceList = PRICE_LIST_V4;
let cachedProducts: CatalogProduct[] = CATALOG_V4_SEED;
let cachedSource: 'supabase' | 'seed' = 'seed';
let lastLoadedAt = 0;
const CACHE_TTL_MS = 60 * 1000;

export interface CatalogProductUpdateInput {
  name?: string;
  category?: CatalogCategory;
  base_price: number;
  billing_unit: BillingUnit;
  status: CatalogStatus;
  nominal_width_m: number | null;
  nominal_height_m: number | null;
  metadata?: CatalogProductMetadata;
}

export interface CatalogProductCreateInput {
  code: string;
  name: string;
  category: CatalogCategory;
  billing_unit: BillingUnit;
  base_price: number;
  status: CatalogStatus;
  nominal_width_m?: number | null;
  nominal_height_m?: number | null;
  metadata?: CatalogProductMetadata;
}

const mapProductRow = (p: any): CatalogProduct => ({
  id: p.id,
  price_list_id: p.price_list_id,
  code: p.code,
  category: p.category,
  name: p.name,
  billing_unit: p.billing_unit,
  base_price: Number(p.base_price),
  status: p.status,
  nominal_width_m:
    p.nominal_width_m !== null && p.nominal_width_m !== undefined
      ? Number(p.nominal_width_m)
      : null,
  nominal_height_m:
    p.nominal_height_m !== null && p.nominal_height_m !== undefined
      ? Number(p.nominal_height_m)
      : null,
  metadata: p.metadata || {},
});

const sortByCode = (list: CatalogProduct[]): CatalogProduct[] =>
  [...list].sort((a, b) => a.code.localeCompare(b.code, 'es-MX', { numeric: true }));

const formatSupabaseCatalogError = (err: any, fallback: string): string => {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Acceso denegado por Supabase RLS: solo los administradores pueden modificar el Tarifario v4.';
  }
  if (code === '23505' || /duplicate key|unique constraint/i.test(msg)) {
    return 'Ya existe un producto con ese código SKU en el catálogo.';
  }
  if (isTableMissingError(err)) {
    return 'La tabla catalog_products aún no existe en Supabase. Ejecuta la migración 002_catalog_and_profiles_fix.sql.';
  }
  return msg || fallback;
};

const validatePositivePrice = (price: number): string | null => {
  if (!Number.isFinite(price) || price <= 0) {
    return 'El precio de venta debe ser un número mayor a 0.';
  }
  return null;
};

const validateOptionalDimension = (val: number | null | undefined, label: string): string | null => {
  if (val === null || val === undefined) return null;
  if (!Number.isFinite(val) || val <= 0) {
    return `${label} debe ser mayor a 0 o dejarse vacío.`;
  }
  return null;
};

const loadLocalCache = (): { priceList: PriceList; products: CatalogProduct[] } | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
      return {
        priceList: parsed.priceList || PRICE_LIST_V4,
        products: parsed.products,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

const saveLocalCache = (priceList: PriceList, products: CatalogProduct[]) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ priceList, products }));
  } catch {
    // ignore storage errors
  }
};

const resolveActivePriceListId = async (): Promise<string | null> => {
  if (cachedPriceList.id) return cachedPriceList.id;
  if (!isSupabaseConfigured()) return null;

  const { data } = await supabase
    .from('price_lists')
    .select('id')
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.id || null;
};

export const catalogService = {
  getCachedCatalog(): { priceList: PriceList; products: CatalogProduct[]; source: 'supabase' | 'seed' } {
    const local = loadLocalCache();
    if (local) {
      cachedPriceList = local.priceList;
      cachedProducts = local.products;
    }
    return { priceList: cachedPriceList, products: cachedProducts, source: cachedSource };
  },

  invalidateCatalogCache(): void {
    lastLoadedAt = 0;
  },

  async getActiveCatalog(
    forceRefresh = false
  ): Promise<{ priceList: PriceList; products: CatalogProduct[]; source: 'supabase' | 'seed' }> {
    if (!forceRefresh && lastLoadedAt > 0 && Date.now() - lastLoadedAt < CACHE_TTL_MS) {
      return { priceList: cachedPriceList, products: cachedProducts, source: cachedSource };
    }

    if (!isSupabaseConfigured()) {
      cachedSource = 'seed';
      return { priceList: PRICE_LIST_V4, products: CATALOG_V4_SEED, source: 'seed' };
    }

    try {
      const [listRes, prodRes] = await Promise.all([
        supabase
          .from('price_lists')
          .select('*')
          .eq('is_active', true)
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('catalog_products')
          .select('*')
          .eq('is_active', true)
          .order('code', { ascending: true }),
      ]);

      if (listRes.error || prodRes.error) {
        const err = listRes.error || prodRes.error;
        if (isTableMissingError(err)) {
          console.warn('Catálogo v4 aún no migrado en Supabase; usando seed local.');
        } else {
          console.warn('Error cargando catálogo v4 de Supabase; usando fallback local:', err?.message);
        }
        cachedSource = 'seed';
        return { priceList: cachedPriceList, products: cachedProducts, source: 'seed' };
      }

      const activeList: PriceList = listRes.data
        ? {
            id: listRes.data.id,
            version: Number(listRes.data.version),
            name: listRes.data.name,
            effective_date: listRes.data.effective_date,
            is_active: Boolean(listRes.data.is_active),
          }
        : PRICE_LIST_V4;

      const products: CatalogProduct[] =
        prodRes.data && prodRes.data.length > 0
          ? prodRes.data.map(mapProductRow)
          : CATALOG_V4_SEED;

      const source: 'supabase' | 'seed' =
        prodRes.data && prodRes.data.length > 0 ? 'supabase' : 'seed';

      cachedPriceList = activeList;
      cachedProducts = products;
      cachedSource = source;
      lastLoadedAt = Date.now();
      saveLocalCache(activeList, products);

      return { priceList: activeList, products, source };
    } catch (err) {
      console.warn('Excepción consultando catálogo v4; usando fallback:', err);
      cachedSource = 'seed';
      return { priceList: cachedPriceList, products: cachedProducts, source: 'seed' };
    }
  },

  async updateCatalogProduct(
    id: string,
    payload: CatalogProductUpdateInput
  ): Promise<{ data: CatalogProduct | null; error: string | null }> {
    const priceError = validatePositivePrice(payload.base_price);
    if (priceError) return { data: null, error: priceError };

    const widthError = validateOptionalDimension(payload.nominal_width_m, 'El ancho nominal');
    if (widthError) return { data: null, error: widthError };

    const heightError = validateOptionalDimension(payload.nominal_height_m, 'El alto nominal');
    if (heightError) return { data: null, error: heightError };

    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: 'Supabase no está configurado. Conecta tu proyecto para editar el Tarifario v4.',
      };
    }

    if (!id) {
      return {
        data: null,
        error:
          'Este producto proviene del seed local sin ID de Supabase. Ejecuta 002_catalog_and_profiles_fix.sql y recarga.',
      };
    }

    const dbPayload: Record<string, any> = {
      base_price: payload.base_price,
      billing_unit: payload.billing_unit,
      status: payload.status,
      nominal_width_m: payload.nominal_width_m,
      nominal_height_m: payload.nominal_height_m,
      updated_at: new Date().toISOString(),
    };
    if (payload.name !== undefined) {
      dbPayload.name = payload.name.trim();
    }
    if (payload.category !== undefined) {
      dbPayload.category = payload.category;
    }
    if (payload.metadata !== undefined) {
      dbPayload.metadata = payload.metadata;
    }

    try {
      const { data, error } = await supabase
        .from('catalog_products')
        .update(dbPayload)
        .eq('id', id)
        .select('*')
        .single();

      if (error || !data) {
        return {
          data: null,
          error: formatSupabaseCatalogError(error, 'No se pudo actualizar el producto en Supabase.'),
        };
      }

      const updated = mapProductRow(data);
      const exists = cachedProducts.some((p) => p.id === updated.id || p.code === updated.code);
      cachedProducts = sortByCode(
        exists
          ? cachedProducts.map((p) => (p.id === updated.id || p.code === updated.code ? updated : p))
          : [...cachedProducts, updated]
      );
      cachedSource = 'supabase';
      lastLoadedAt = Date.now();
      saveLocalCache(cachedPriceList, cachedProducts);

      return { data: updated, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: formatSupabaseCatalogError(err, 'Error inesperado al actualizar el producto.'),
      };
    }
  },

  async createCatalogProduct(
    payload: CatalogProductCreateInput
  ): Promise<{ data: CatalogProduct | null; error: string | null }> {
    const code = (payload.code || '').trim().toUpperCase();
    const name = (payload.name || '').trim();

    if (!code) {
      return { data: null, error: 'El código SKU es obligatorio (ej. UV-013).' };
    }
    if (!name) {
      return { data: null, error: 'El nombre del producto es obligatorio.' };
    }

    const priceError = validatePositivePrice(payload.base_price);
    if (priceError) return { data: null, error: priceError };

    const widthError = validateOptionalDimension(payload.nominal_width_m, 'El ancho nominal');
    if (widthError) return { data: null, error: widthError };

    const heightError = validateOptionalDimension(payload.nominal_height_m, 'El alto nominal');
    if (heightError) return { data: null, error: heightError };

    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: 'Supabase no está configurado. Conecta tu proyecto para dar de alta productos.',
      };
    }

    try {
      const priceListId = await resolveActivePriceListId();

      const { data, error } = await supabase
        .from('catalog_products')
        .insert([
          {
            price_list_id: priceListId,
            code,
            category: payload.category,
            name,
            billing_unit: payload.billing_unit,
            base_price: payload.base_price,
            status: payload.status,
            nominal_width_m: payload.nominal_width_m ?? null,
            nominal_height_m: payload.nominal_height_m ?? null,
            metadata: payload.metadata || {},
            is_active: true,
          },
        ])
        .select('*')
        .single();

      if (error || !data) {
        return {
          data: null,
          error: formatSupabaseCatalogError(error, 'No se pudo crear el producto en Supabase.'),
        };
      }

      const created = mapProductRow(data);
      cachedProducts = sortByCode([
        ...cachedProducts.filter((p) => p.code !== created.code),
        created,
      ]);
      cachedSource = 'supabase';
      lastLoadedAt = Date.now();
      saveLocalCache(cachedPriceList, cachedProducts);

      return { data: created, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: formatSupabaseCatalogError(err, 'Error inesperado al crear el producto.'),
      };
    }
  },
};
