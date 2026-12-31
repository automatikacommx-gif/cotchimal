import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LozanoPdfUpdateModal } from './LozanoPdfUpdateModal';
import {
  getNetPricePerMillar,
  getPricePerSheet,
  LOZANO_LIST_LABEL,
  LOZANO_PAPER_CATEGORIES,
  LozanoPaper,
  LozanoPaperCategory,
  paperCatalogService,
} from '../services/paperCatalogService';

interface PaperCatalogManagerProps {
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

interface RowDraft {
  price_per_millar: string;
  discount_pct: string;
}

export const PaperCatalogManager: React.FC<PaperCatalogManagerProps> = ({ onShowNotification }) => {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [papers, setPapers] = useState<LozanoPaper[]>([]);
  const [source, setSource] = useState<'supabase' | 'seed'>('seed');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<LozanoPaperCategory | 'Todos'>('Todos');
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);

  // Modal "+ Nuevo Papel" y Modal "Actualizar desde PDF (Lozano)"
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newPaper, setNewPaper] = useState({
    code: '',
    category: 'Couché' as LozanoPaperCategory,
    name: '',
    grammage: '150 g',
    sheet_width_cm: '70',
    sheet_height_cm: '95',
    price_per_millar: '',
    discount_pct: '0',
    includes_iva: false,
  });

  const loadPapers = async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await paperCatalogService.getPapers(forceRefresh);
      setPapers(res.papers);
      setSource(res.source);
      const nextDrafts: Record<string, RowDraft> = {};
      for (const p of res.papers) {
        const key = p.id || p.code;
        nextDrafts[key] = {
          price_per_millar: String(p.price_per_millar),
          discount_pct: String(p.discount_pct || 0),
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadPapers(true);
  }, []);

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return papers.filter((p) => {
      if (categoryFilter !== 'Todos' && p.category !== categoryFilter) return false;
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.grammage.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [papers, categoryFilter, search]);

  const handleSaveRow = async (paper: LozanoPaper) => {
    if (!isAdmin) return;
    const key = paper.id || paper.code;
    const draft = drafts[key];
    if (!draft) return;

    const priceNum = Number(draft.price_per_millar);
    const discNum = Number(draft.discount_pct);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      onShowNotification('El precio por millar debe ser mayor a 0.', 'error');
      return;
    }
    if (!Number.isFinite(discNum) || discNum < 0 || discNum > 100) {
      onShowNotification('El descuento debe estar entre 0% y 100%.', 'error');
      return;
    }

    setSavingRowKey(key);
    try {
      const { data, error } = await paperCatalogService.updatePaper(paper.id || '', {
        price_per_millar: priceNum,
        discount_pct: discNum,
      });
      if (error || !data) {
        onShowNotification(error || 'No se pudo actualizar el papel.', 'error');
        return;
      }
      setPapers((prev) => prev.map((p) => (p.code === data.code ? data : p)));
      setDrafts((prev) => ({
        ...prev,
        [data.id || data.code]: {
          price_per_millar: String(data.price_per_millar),
          discount_pct: String(data.discount_pct),
        },
      }));
      onShowNotification(`${data.name} (${data.sheet_width_cm}×${data.sheet_height_cm} cm) actualizado.`, 'success');
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const { data, error } = await paperCatalogService.createPaper({
        code: newPaper.code.trim().toUpperCase(),
        category: newPaper.category,
        name: newPaper.name.trim(),
        grammage: newPaper.grammage.trim(),
        sheet_width_cm: Number(newPaper.sheet_width_cm),
        sheet_height_cm: Number(newPaper.sheet_height_cm),
        price_per_millar: Number(newPaper.price_per_millar),
        discount_pct: Number(newPaper.discount_pct) || 0,
        includes_iva: newPaper.includes_iva,
      });
      if (error || !data) {
        setCreateError(error || 'No se pudo guardar el nuevo papel.');
        return;
      }
      setPapers((prev) => [...prev.filter((p) => p.code !== data.code), data]);
      setDrafts((prev) => ({
        ...prev,
        [data.id || data.code]: {
          price_per_millar: String(data.price_per_millar),
          discount_pct: String(data.discount_pct),
        },
      }));
      onShowNotification(`Papel ${data.code} agregado al catálogo Lozano.`, 'success');
      setIsCreateOpen(false);
      setNewPaper({
        code: '',
        category: 'Couché',
        name: '',
        grammage: '150 g',
        sheet_width_cm: '70',
        sheet_height_cm: '95',
        price_per_millar: '',
        discount_pct: '0',
        includes_iva: false,
      });
    } finally {
      setCreating(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center flex flex-col items-center gap-3">
        <ShieldAlert className="w-8 h-8 text-red-600" />
        <h2 className="text-base font-bold text-slate-900">Acceso restringido a Administradores</h2>
        <p className="text-xs text-slate-500 max-w-md">
          Solo usuarios con rol administrador pueden editar los precios de Papelera Lozano.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full pb-16 gap-5">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#E4EAE5] flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center shadow-sm shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-2 h-5 rounded-full bg-[#166534] inline-block" />
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F5132] font-heading tracking-tight">
                  Papeles (Papelera Lozano)
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border bg-blue-50 text-blue-800 border-blue-200">
                  {LOZANO_LIST_LABEL}
                </span>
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
                Precios de referencia por millar de pliegos (MXN), descuento comercial y costo neto por pliego.
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 italic">
                Precios base antes de descuento + IVA. Algunos sustratos pueden variar ligeramente en sucursal Toluca.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://lozano.com.mx/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ver lista en lozano.com.mx</span>
            </a>

            <button
              type="button"
              onClick={() => setIsPdfModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#166534] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              <span>Actualizar desde PDF (Lozano)</span>
            </button>

            <button
              type="button"
              onClick={() => loadPapers(true)}
              disabled={refreshing}
              className="px-3.5 py-2.5 rounded-xl bg-[#EFF5F0] hover:bg-[#DEE4DF] text-[#0F5132] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Recargar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setIsCreateOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Papel</span>
            </button>
          </div>
        </div>

        {source === 'seed' && !loading && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Mostrando datos locales de referencia. Ejecuta <code>20261230_paper_catalog_lozano.sql</code> en el SQL Editor de Supabase y pulsa <strong>Recargar</strong> para persistir ediciones.
            </span>
          </div>
        )}

        {/* Category Pills + Search */}
        <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            {(['Todos', ...LOZANO_PAPER_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#166534] text-white border-[#166534]'
                      : 'bg-[#F8FAF8] hover:bg-[#EFF5F0] text-slate-700 border-[#DEE4DF]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, gramaje o código (ej. 150 g, Couché)..."
              className="w-full pl-10 pr-9 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-[#166534]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Editable Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#E4EAE5] overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#166534]" />
            <span>Cargando papeles Lozano...</span>
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <FileSpreadsheet className="w-9 h-9 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">Sin papeles para este filtro</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAF8] border-b border-[#E4EAE5] text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  <th className="py-3 px-4">Papel / Código</th>
                  <th className="py-3 px-3 text-center">Categoría</th>
                  <th className="py-3 px-3 text-center">Pliego (cm)</th>
                  <th className="py-3 px-3 text-right">Precio / Millar</th>
                  <th className="py-3 px-3 text-center">Desc. %</th>
                  <th className="py-3 px-3 text-right">Neto / Millar</th>
                  <th className="py-3 px-3 text-right">Costo / Pliego</th>
                  <th className="py-3 px-4 text-right">Guardar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPapers.map((paper) => {
                  const key = paper.id || paper.code;
                  const draft = drafts[key] || {
                    price_per_millar: String(paper.price_per_millar),
                    discount_pct: String(paper.discount_pct || 0),
                  };
                  const draftPrice = Number(draft.price_per_millar);
                  const draftDisc = Number(draft.discount_pct);
                  const previewNet = getNetPricePerMillar({
                    price_per_millar: Number.isFinite(draftPrice) ? draftPrice : paper.price_per_millar,
                    discount_pct: Number.isFinite(draftDisc) ? draftDisc : paper.discount_pct,
                  });
                  const previewSheet = getPricePerSheet({
                    price_per_millar: Number.isFinite(draftPrice) ? draftPrice : paper.price_per_millar,
                    discount_pct: Number.isFinite(draftDisc) ? draftDisc : paper.discount_pct,
                  });
                  const dirty =
                    draftPrice !== paper.price_per_millar ||
                    draftDisc !== (paper.discount_pct || 0);
                  const isSaving = savingRowKey === key;

                  return (
                    <tr key={key} className={dirty ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 leading-snug">
                          {paper.name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                          <span className="font-mono font-bold text-[#166534] bg-[#E8F5E9] px-1.5 py-0.5 rounded">
                            {paper.code}
                          </span>
                          <span className="text-slate-500">{paper.grammage}</span>
                          {!paper.includes_iva && (
                            <span className="text-slate-400">+ IVA</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {paper.category}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {paper.sheet_width_cm} × {paper.sheet_height_cm}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={draft.price_per_millar}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [key]: { ...draft, price_per_millar: e.target.value },
                            }))
                          }
                          className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono font-bold text-xs focus:outline-none focus:bg-white focus:border-[#166534]"
                        />
                      </td>

                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={draft.discount_pct}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [key]: { ...draft, discount_pct: e.target.value },
                            }))
                          }
                          className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-center font-mono font-bold text-xs focus:outline-none focus:bg-white focus:border-[#166534]"
                        />
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-black text-[#0F5132] whitespace-nowrap">
                        ${previewNet.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                        ${previewSheet.toFixed(4)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!dirty || isSaving}
                          onClick={() => handleSaveRow(paper)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Guardar</span>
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

      {/* Modal "+ Nuevo Papel" */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white w-[95vw] sm:w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-slate-100">
            <div className="px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F5132] font-heading">
                  Nuevo Papel · Papelera Lozano
                </h3>
                <p className="text-xs text-slate-500">Agrega un papel o medida nueva al catálogo.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePaper} className="p-6 flex flex-col gap-3.5 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Código *</label>
                  <input
                    type="text"
                    required
                    value={newPaper.code}
                    onChange={(e) => setNewPaper((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="Ej. LOZ-COU-115-7095"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Categoría *</label>
                  <select
                    value={newPaper.category}
                    onChange={(e) =>
                      setNewPaper((p) => ({ ...p, category: e.target.value as LozanoPaperCategory }))
                    }
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {LOZANO_PAPER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Nombre *</label>
                  <input
                    type="text"
                    required
                    value={newPaper.name}
                    onChange={(e) => setNewPaper((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ej. Couché Brillante 115 g"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Gramaje *</label>
                  <input
                    type="text"
                    required
                    value={newPaper.grammage}
                    onChange={(e) => setNewPaper((p) => ({ ...p, grammage: e.target.value }))}
                    placeholder="115 g"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho (cm)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.1"
                    value={newPaper.sheet_width_cm}
                    onChange={(e) => setNewPaper((p) => ({ ...p, sheet_width_cm: e.target.value }))}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Alto (cm)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.1"
                    value={newPaper.sheet_height_cm}
                    onChange={(e) => setNewPaper((p) => ({ ...p, sheet_height_cm: e.target.value }))}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">$/Millar</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={newPaper.price_per_millar}
                    onChange={(e) => setNewPaper((p) => ({ ...p, price_per_millar: e.target.value }))}
                    placeholder="2500"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Desc. %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={newPaper.discount_pct}
                    onChange={(e) => setNewPaper((p) => ({ ...p, discount_pct: e.target.value }))}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPaper.includes_iva}
                  onChange={(e) => setNewPaper((p) => ({ ...p, includes_iva: e.target.checked }))}
                  className="w-4 h-4 accent-[#166534]"
                />
                <span>El precio ya incluye IVA</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Guardar Papel</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <LozanoPdfUpdateModal
        isOpen={isPdfModalOpen}
        currentPapers={papers}
        onClose={() => setIsPdfModalOpen(false)}
        onApplied={() => loadPapers(true)}
        onShowNotification={onShowNotification}
      />
    </div>
  );
};
