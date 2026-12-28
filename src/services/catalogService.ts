import { supabase, isSupabaseConfigured, isTableMissingError } from '../lib/supabase';
import { CATALOG_V4_SEED, PRICE_LIST_V4 } from '../data/catalogV4Seed';
import { CatalogProduct, PriceList } from '../types/catalog';

const CATALOG_CACHE_KEY = 'chimal_catalog_v4_cache';

let cachedPriceList: PriceList = PRICE_LIST_V4;
let cachedProducts: CatalogProduct[] = CATALOG_V4_SEED;
let lastLoadedAt = 0;
const CACHE_TTL_MS = 60 * 1000;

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

export const catalogService = {
  getCachedCatalog(): { priceList: PriceList; products: CatalogProduct[] } {
    const local = loadLocalCache();
    if (local) {
      cachedPriceList = local.priceList;
      cachedProducts = local.products;
    }
    return { priceList: cachedPriceList, products: cachedProducts };
  },

  async getActiveCatalog(
    forceRefresh = false
  ): Promise<{ priceList: PriceList; products: CatalogProduct[]; source: 'supabase' | 'seed' }> {
    if (!forceRefresh && lastLoadedAt > 0 && Date.now() - lastLoadedAt < CACHE_TTL_MS) {
      return { priceList: cachedPriceList, products: cachedProducts, source: 'supabase' };
    }

    if (!isSupabaseConfigured()) {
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
          ? prodRes.data.map((p: any) => ({
              id: p.id,
              price_list_id: p.price_list_id,
              code: p.code,
              category: p.category,
              name: p.name,
              billing_unit: p.billing_unit,
              base_price: Number(p.base_price),
              status: p.status,
              nominal_width_m: p.nominal_width_m !== null && p.nominal_width_m !== undefined ? Number(p.nominal_width_m) : null,
              nominal_height_m: p.nominal_height_m !== null && p.nominal_height_m !== undefined ? Number(p.nominal_height_m) : null,
              metadata: p.metadata || {},
            }))
          : CATALOG_V4_SEED;

      cachedPriceList = activeList;
      cachedProducts = products;
      lastLoadedAt = Date.now();
      saveLocalCache(activeList, products);

      return { priceList: activeList, products, source: 'supabase' };
    } catch (err) {
      console.warn('Excepción consultando catálogo v4; usando fallback:', err);
      return { priceList: cachedPriceList, products: cachedProducts, source: 'seed' };
    }
  },
};
