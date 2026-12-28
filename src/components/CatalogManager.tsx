import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Database,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Tag,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_LABELS, PRICE_LIST_V4 } from '../data/catalogV4Seed';
import { getBillingUnitLabel, roundHalfUp } from '../engine/commercialPricingEngine';
import { catalogService } from '../services/catalogService';
import {
  BillingUnit,
  CatalogCategory,
  CatalogProduct,
  CatalogProductMetadata,
  CatalogStatus,
  PriceList,
} from '../types/catalog';

interface CatalogManagerProps {
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const BILLING_UNIT_OPTIONS: Array<{ value: BillingUnit; label: string }> = [
  { value: 'm2', label: 'm² (Metro cuadrado)' },
  { value: 'ml', label: 'ml (Metro lineal)' },
  { value: 'sheet', label: 'sheet (Hoja)' },
  { value: 'piece', label: 'piece (Pieza)' },
  { value: 'thousand', label: 'thousand (Millar)' },
  { value: 'lot', label: 'lot (Lote)' },
];

const STATUS_OPTIONS: CatalogStatus[] = ['TARIFARIO', 'PROPUESTO', 'HISTORICO', 'PENDIENTE'];

const STATUS_BADGE_STYLES: Record<CatalogStatus, string> = {
  TARIFARIO: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PROPUESTO: 'bg-amber-100 text-amber-900 border-amber-300',
  HISTORICO: 'bg-slate-100 text-slate-600 border-slate-200',
  PENDIENTE: 'bg-orange-50 text-orange-800 border-orange-200',
};

const CATEGORY_KEYS = Object.keys(CATEGORY_LABELS) as CatalogCategory[];

interface EditorFormState {
  code: string;
  name: string;
  category: CatalogCategory;
  billing_unit: BillingUnit;
  base_price: string;
  status: CatalogStatus;
  nominal_width_m: string;
  nominal_height_m: string;
  base_cost: string;
  autoCalcOffset: boolean;
}

const parseOptionalPositiveNumber = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : NaN;
};

const formatMeasure = (w?: number | null, h?: number | null): string => {
  if (!w && !h) return '—';
  if (w && h) return `${w} × ${h} m`;
  if (w) return `Ancho ${w} m`;
  return `Alto ${h} m`;
};

const buildEditForm = (product: CatalogProduct): EditorFormState => {
  const hasBaseCost =
    product.metadata?.base_cost !== undefined && product.metadata?.base_cost !== null;
  const baseCostNum = hasBaseCost ? Number(product.metadata!.base_cost) : NaN;
  const matches30Pct =
    hasBaseCost &&
    Number.isFinite(baseCostNum) &&
    roundHalfUp(baseCostNum * 1.3, 2) === roundHalfUp(product.base_price, 2);

  return {
    code: product.code,
    name: product.name,
    category: product.category,
    billing_unit: product.billing_unit,
    base_price: String(product.base_price),
    status: product.status,
    nominal_width_m:
      product.nominal_width_m !== null && product.nominal_width_m !== undefined
        ? String(product.nominal_width_m)
        : '',
    nominal_height_m:
      product.nominal_height_m !== null && product.nominal_height_m !== undefined
        ? String(product.nominal_height_m)
        : '',
    base_cost: hasBaseCost ? String(product.metadata!.base_cost) : '',
    autoCalcOffset: hasBaseCost && matches30Pct,
  };
};

const buildCreateForm = (): EditorFormState => ({
  code: '',
  name: '',
  category: 'ecosolvente',
  billing_unit: 'm2',
  base_price: '',
  status: 'TARIFARIO',
  nominal_width_m: '',
  nominal_height_m: '',
  base_cost: '',
  autoCalcOffset: true,
});

export const CatalogManager: React.FC<CatalogManagerProps> = ({ onShowNotification }) => {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [priceList, setPriceList] = useState<PriceList>(PRICE_LIST_V4);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [source, setSource] = useState<'supabase' | 'seed'>('seed');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CatalogCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<CatalogStatus | 'all'>('all');

  const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [form, setForm] = useState<EditorFormState>(buildCreateForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadCatalog = async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await catalogService.getActiveCatalog(forceRefresh);
      setPriceList(res.priceList);
      setProducts(res.products);
      setSource(res.source);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadCatalog(true);
    }
  }, [isAdmin]);

  const proposedCount = useMemo(
    () => products.filter((p) => p.status === 'PROPUESTO').length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const matchesCode = p.code.toLowerCase().includes(q);
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesFormat = String(p.metadata?.format_label || '').toLowerCase().includes(q);
        if (!matchesCode && !matchesName && !matchesFormat) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center flex flex-col items-center gap-3">
        <ShieldAlert className="w-8 h-8 text-red-600" />
        <h2 className="text-base font-bold text-slate-900">Acceso restringido a Administradores</h2>
        <p className="text-xs text-slate-500 max-w-md">
          Solo los usuarios con rol administrador pueden consultar o editar el Tarifario v4.
        </p>
      </div>
    );
  }

  const openEditModal = (product: CatalogProduct) => {
    setIsCreating(false);
    setEditingProduct(product);
    setForm(buildEditForm(product));
    setFormError(null);
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setIsCreating(true);
    setForm(buildCreateForm());
    setFormError(null);
  };

  const closeModal = () => {
    if (saving) return;
    setEditingProduct(null);
    setIsCreating(false);
    setFormError(null);
  };

  const handleBaseCostChange = (value: string) => {
    const num = Number(value);
    setForm((prev) => {
      const next: EditorFormState = { ...prev, base_cost: value };
      if (prev.autoCalcOffset && value.trim() !== '' && Number.isFinite(num) && num > 0) {
        next.base_price = String(roundHalfUp(num * 1.3, 2));
      }
      return next;
    });
  };

  const handleToggleAutoCalc = (checked: boolean) => {
    setForm((prev) => {
      const next: EditorFormState = { ...prev, autoCalcOffset: checked };
      const num = Number(prev.base_cost);
      if (checked && prev.base_cost.trim() !== '' && Number.isFinite(num) && num > 0) {
        next.base_price = String(roundHalfUp(num * 1.3, 2));
      }
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const priceNum = Number(form.base_price);
    if (!form.base_price.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError('El precio de venta debe ser mayor a 0.');
      return;
    }

    const widthNum = parseOptionalPositiveNumber(form.nominal_width_m);
    if (Number.isNaN(widthNum) || (widthNum !== null && widthNum <= 0)) {
      setFormError('El ancho nominal (m) debe ser mayor a 0 o dejarse vacío.');
      return;
    }

    const heightNum = parseOptionalPositiveNumber(form.nominal_height_m);
    if (Number.isNaN(heightNum) || (heightNum !== null && heightNum <= 0)) {
      setFormError('El alto nominal (m) debe ser mayor a 0 o dejarse vacío.');
      return;
    }

    const isOffset = form.category === 'offset';
    const hasBaseCostInput = form.base_cost.trim() !== '';
    const baseCostNum = hasBaseCostInput ? Number(form.base_cost) : null;
    if (hasBaseCostInput && (!Number.isFinite(baseCostNum!) || baseCostNum! <= 0)) {
      setFormError('El costo base de Offset debe ser mayor a 0.');
      return;
    }

    const buildMetadata = (existing?: CatalogProductMetadata): CatalogProductMetadata => {
      const nextMeta: CatalogProductMetadata = { ...(existing || {}) };
      if (isOffset && baseCostNum !== null) {
        nextMeta.base_cost = roundHalfUp(baseCostNum, 2);
        nextMeta.markup_percent = 30;
        nextMeta.sale_price = roundHalfUp(priceNum, 2);
      } else if (existing?.base_cost !== undefined && hasBaseCostInput && baseCostNum !== null) {
        nextMeta.base_cost = roundHalfUp(baseCostNum, 2);
        nextMeta.sale_price = roundHalfUp(priceNum, 2);
      }
      return nextMeta;
    };

    setSaving(true);
    try {
      if (editingProduct) {
        const res = await catalogService.updateCatalogProduct(editingProduct.id || '', {
          name: form.name.trim() || editingProduct.name,
          base_price: roundHalfUp(priceNum, 2),
          billing_unit: form.billing_unit,
          status: form.status,
          nominal_width_m: widthNum,
          nominal_height_m: heightNum,
          metadata: buildMetadata(editingProduct.metadata),
        });

        if (res.error || !res.data) {
          setFormError(res.error || 'No se pudo actualizar el producto.');
          onShowNotification(res.error || 'Error actualizando el producto.', 'error');
          return;
        }

        const refreshed = catalogService.getCachedCatalog();
        setProducts(refreshed.products);
        setSource('supabase');
        onShowNotification(
          `${res.data.code} actualizado ($${res.data.base_price.toFixed(2)}/${getBillingUnitLabel(res.data.billing_unit)}).`,
          'success'
        );
        closeModal();
      } else {
        const res = await catalogService.createCatalogProduct({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          category: form.category,
          billing_unit: form.billing_unit,
          base_price: roundHalfUp(priceNum, 2),
          status: form.status,
          nominal_width_m: widthNum,
          nominal_height_m: heightNum,
          metadata: buildMetadata(),
        });

        if (res.error || !res.data) {
          setFormError(res.error || 'No se pudo crear el producto.');
          onShowNotification(res.error || 'Error creando el producto.', 'error');
          return;
        }

        const refreshed = catalogService.getCachedCatalog();
        setProducts(refreshed.products);
        setSource('supabase');
        onShowNotification(`Producto ${res.data.code} agregado al Tarifario v${priceList.version}.`, 'success');
        closeModal();
      }
    } finally {
      setSaving(false);
    }
  };

  const isEditingOffsetWithCost =
    form.category === 'offset' ||
    (editingProduct?.metadata?.base_cost !== undefined && editingProduct?.metadata?.base_cost !== null);

  return (
    <div className="flex flex-col w-full pb-16 gap-5">
      {/* Header & Filters */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#E4EAE5] flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] text-[#0F5132] flex items-center justify-center shadow-sm shrink-0">
              <Tag className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-2 h-5 rounded-full bg-[#166534] inline-block" />
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F5132] font-heading tracking-tight">
                  Tarifario v{priceList.version} · Editor de Precios
                </h1>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                    source === 'supabase'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  <Database className="w-3 h-3" />
                  {source === 'supabase' ? 'Supabase en vivo' : 'Seed local'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {priceList.name} · Vigencia {priceList.effective_date} · Los cambios solo aplican a nuevas cotizaciones
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadCatalog(true)}
              disabled={refreshing}
              className="px-3.5 py-2.5 rounded-xl bg-[#EFF5F0] hover:bg-[#DEE4DF] text-[#0F5132] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Recargar</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo producto</span>
            </button>
          </div>
        </div>

        {source === 'seed' && !loading && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Mostrando datos locales (seed). Para persistir cambios en <code>public.catalog_products</code>, ejecuta la migración <code>002_catalog_and_profiles_fix.sql</code> en Supabase y pulsa <strong>Recargar</strong>.
            </span>
          </div>
        )}

        {/* Quick stats + Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código o nombre (ej. ECO-001, Estireno)..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-[#166534]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CatalogCategory | 'all')}
              className="w-full px-3 py-2.5 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-[#166534]"
            >
              <option value="all">Todas las categorías ({products.length})</option>
              {CATEGORY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CatalogStatus | 'all')}
              className="w-full px-3 py-2.5 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-[#166534]"
            >
              <option value="all">Todos los estados</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'PROPUESTO' ? 'all' : 'PROPUESTO'))}
            className={`md:col-span-2 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              statusFilter === 'PROPUESTO'
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{proposedCount} propuestos</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#E4EAE5] overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-[#166534]" />
            <span>Cargando catálogo desde Supabase...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <Tag className="w-9 h-9 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">Sin productos para este filtro</p>
            <p className="text-xs mt-1">Ajusta la búsqueda, categoría o estado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAF8] border-b border-[#E4EAE5] text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Producto / Categoría</th>
                  <th className="py-3 px-3 text-center">Unidad</th>
                  <th className="py-3 px-3 text-center">Medidas nominales</th>
                  <th className="py-3 px-3 text-right">Costo base</th>
                  <th className="py-3 px-4 text-right">Precio venta</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((prod) => {
                  const isProposed = prod.status === 'PROPUESTO';
                  const hasBaseCost =
                    prod.metadata?.base_cost !== undefined && prod.metadata?.base_cost !== null;
                  return (
                    <tr
                      key={prod.id || prod.code}
                      className={`transition-colors ${
                        isProposed
                          ? 'bg-amber-50/60 hover:bg-amber-50'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                            isProposed
                              ? 'bg-amber-200/70 text-amber-950'
                              : 'bg-[#E8F5E9] text-[#0F5132]'
                          }`}
                        >
                          {prod.code}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 leading-snug">
                          {prod.name}
                          {prod.metadata?.format_label && (
                            <span className="ml-1.5 text-[10px] font-semibold text-slate-500">
                              ({prod.metadata.format_label})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {CATEGORY_LABELS[prod.category] || prod.category}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {getBillingUnitLabel(prod.billing_unit)}
                        </span>
                        <span className="block text-[9px] text-slate-400 font-mono mt-0.5">
                          {prod.billing_unit}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap text-slate-600 font-mono text-[11px]">
                        {formatMeasure(prod.nominal_width_m, prod.nominal_height_m)}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap font-mono text-slate-500">
                        {hasBaseCost
                          ? `$${Number(prod.metadata!.base_cost).toLocaleString('es-MX', {
                              minimumFractionDigits: 2,
                            })}`
                          : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="font-mono font-black text-sm text-[#0F5132]">
                          ${prod.base_price.toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1">MXN</span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            STATUS_BADGE_STYLES[prod.status]
                          }`}
                        >
                          {isProposed && <AlertTriangle className="w-3 h-3" />}
                          {prod.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(prod)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF5F0] hover:bg-[#166534] text-[#0F5132] hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Edición / Creación */}
      {(editingProduct || isCreating) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F5132] font-heading">
                  {editingProduct ? `Editar ${editingProduct.code}` : 'Nuevo producto en Tarifario v4'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingProduct
                    ? 'Actualiza precio, unidad, medidas o estado en Supabase.'
                    : 'Da de alta un SKU nuevo sin tocar SQL.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto flex flex-col gap-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {isCreating ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">Código SKU *</label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="Ej. UV-013"
                      className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-[#166534]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">Categoría *</label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, category: e.target.value as CatalogCategory }))
                      }
                      className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                    >
                      {CATEGORY_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {CATEGORY_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0F5132]">
                    {editingProduct!.code}
                  </span>
                  <span>·</span>
                  <span>{CATEGORY_LABELS[editingProduct!.category] || editingProduct!.category}</span>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Nombre del producto *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ej. Vinil textil UV"
                  className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:border-[#166534]"
                />
              </div>

              {/* Offset Base Cost Calculator */}
              {isEditingOffsetWithCost && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col gap-2.5">
                  <div className="flex items-center gap-1.5 text-[#0F5132] font-bold text-[11px] uppercase">
                    <Calculator className="w-4 h-4" />
                    <span>Costo base Offset (+30% margen)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-600 uppercase">
                        Costo base (MXN)
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={form.base_cost}
                        onChange={(e) => handleBaseCostChange(e.target.value)}
                        placeholder="Ej. 300"
                        className="px-3 py-2 bg-white border border-emerald-300 rounded-lg font-mono font-bold text-slate-900 focus:outline-none focus:border-[#166534]"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer pt-3 sm:pt-4">
                      <input
                        type="checkbox"
                        checked={form.autoCalcOffset}
                        onChange={(e) => handleToggleAutoCalc(e.target.checked)}
                      />
                      <span>Recalcular precio = costo × 1.30</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Precio de venta (MXN) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={form.base_price}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        base_price: e.target.value,
                        autoCalcOffset: false,
                      }))
                    }
                    placeholder="0.00"
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-black text-sm text-[#0F5132] focus:outline-none focus:border-[#166534]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Unidad de cobro *
                  </label>
                  <select
                    value={form.billing_unit}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, billing_unit: e.target.value as BillingUnit }))
                    }
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                  >
                    {BILLING_UNIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">Estado *</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as CatalogStatus }))
                    }
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:border-[#166534]"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Ancho nominal (m)
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.0001"
                    value={form.nominal_width_m}
                    onChange={(e) => setForm((p) => ({ ...p, nominal_width_m: e.target.value }))}
                    placeholder="Opcional"
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Alto nominal (m)
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.0001"
                    value={form.nominal_height_m}
                    onChange={(e) => setForm((p) => ({ ...p, nominal_height_m: e.target.value }))}
                    placeholder="Opcional"
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                <span>
                  Los precios nuevos se reflejan de inmediato en <strong>Nueva Cotización</strong> sin alterar cotizaciones ya guardadas (conservan su snapshot).
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{saving ? 'Guardando...' : editingProduct ? 'Guardar cambios' : 'Crear producto'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
