import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Grid2x2,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  getBillingUnitLabel,
  SPECIAL_PRODUCT_CODE,
} from '../engine/commercialPricingEngine';
import {
  AI_OVERLOADED_USER_MESSAGE,
  ImportedClientHint,
  ImportedQuoteItem,
  isAiOverloadedError,
  mapImportedItemsToPreloadedLines,
  normalizeImportedItemsForPreview,
  parseQuoteRequest,
  SPECIAL_FALLBACK_WARNING,
} from '../services/quoteImportService';
import { CatalogProduct } from '../types/catalog';
import type { PreloadedQuoteLine } from './SignageVinylCalculator';

interface ImportQuoteModalProps {
  isOpen: boolean;
  catalog: CatalogProduct[];
  onClose: () => void;
  onLoadLines: (lines: PreloadedQuoteLine[], suggestedTitle: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info') => void;
}

interface PreviewRow extends ImportedQuoteItem {
  rowId: string;
  selected: boolean;
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ImportQuoteModal: React.FC<ImportQuoteModalProps> = ({
  isOpen,
  catalog,
  onClose,
  onLoadLines,
  onShowNotification,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [whatsappText, setWhatsappText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOverloaded, setIsOverloaded] = useState(false);

  const [projectTitle, setProjectTitle] = useState('');
  const [clientHint, setClientHint] = useState<ImportedClientHint | undefined>(undefined);
  const [rows, setRows] = useState<PreviewRow[]>([]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (analyzing) return;
    setErrorMsg(null);
    setIsOverloaded(false);
    onClose();
  };

  const handleAnalyze = async () => {
    setErrorMsg(null);
    setIsOverloaded(false);
    if (!whatsappText.trim() && !selectedFile) {
      setErrorMsg('Pega un mensaje de WhatsApp o sube un PDF/imagen para analizar.');
      return;
    }

    setAnalyzing(true);
    try {
      const parsed = await parseQuoteRequest({
        text: whatsappText,
        file: selectedFile,
        catalog,
      });

      const normalized = normalizeImportedItemsForPreview(parsed.items, catalog);
      const nextRows: PreviewRow[] = normalized.map((item, idx) => ({
        ...item,
        rowId: `imp-${Date.now()}-${idx}`,
      }));

      setProjectTitle(parsed.project_title || '');
      setClientHint(parsed.client_hint);
      setRows(nextRows);
      setStep('preview');

      if (nextRows.length === 0) {
        setErrorMsg('No se detectaron partidas claras en el texto o archivo. Intenta añadir más detalle.');
      } else {
        onShowNotification(
          `${nextRows.length} partida(s) detectada(s). Revisa y confirma antes de cargar.`,
          'info'
        );
      }
    } catch (err: any) {
      if (isAiOverloadedError(err)) {
        setIsOverloaded(true);
        setErrorMsg(AI_OVERLOADED_USER_MESSAGE);
      } else {
        setIsOverloaded(false);
        setErrorMsg(err?.message || 'Error analizando la solicitud con IA.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const updateRow = (rowId: string, patch: Partial<PreviewRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const handleLoadToBuilder = () => {
    const chosen = rows.filter((r) => r.selected && r.matched_code);
    if (chosen.length === 0) {
      setErrorMsg('Selecciona al menos una partida con producto asignado del Tarifario v4.');
      return;
    }

    const preloaded = mapImportedItemsToPreloadedLines(chosen, catalog);
    if (preloaded.length === 0) {
      setErrorMsg('Ninguna de las partidas seleccionadas coincide con un código activo del catálogo.');
      return;
    }

    onLoadLines(preloaded, projectTitle.trim());
    setStep('input');
    setWhatsappText('');
    setSelectedFile(null);
    setRows([]);
    setErrorMsg(null);
    setIsOverloaded(false);
    onClose();
  };

  const selectedValidCount = rows.filter((r) => r.selected && r.matched_code).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white w-[95vw] sm:w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F5132] font-heading">
                Importar PDF / WhatsApp con IA
              </h3>
              <p className="text-xs text-slate-500">
                Extrae partidas y medidas automáticamente con Gemini 2.5 Flash (vía Supabase Edge Function)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            disabled={analyzing}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-4 text-xs">
          {errorMsg &&
            (isOverloaded ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-semibold flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing || (!whatsappText.trim() && !selectedFile)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {analyzing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Reintentar ahora</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            ))}

          {step === 'input' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Subir PDF / Imagen */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5 text-[#166534]" />
                  PDF o imagen (máx. 10 MB)
                </label>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      setErrorMsg(null);
                      setIsOverloaded(false);
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex-1 min-h-[190px] border-2 border-dashed rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-[#166534] bg-[#E8F5E9]'
                      : 'border-[#C9DDD0] hover:border-[#166534] bg-[#F8FAF8]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setSelectedFile(f);
                        setErrorMsg(null);
                        setIsOverloaded(false);
                      }
                      e.target.value = '';
                    }}
                  />

                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <p className="font-bold text-slate-900 break-all max-w-xs">
                        {selectedFile.name}
                      </p>
                      <span className="text-[11px] text-slate-500">
                        {formatFileSize(selectedFile.size)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                        className="mt-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Quitar archivo
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="font-bold text-slate-800">
                        Arrastra un PDF, captura de WhatsApp o plano
                      </p>
                      <p className="text-[11px] text-slate-500">
                        PDF, PNG, JPG o WEBP · Hasta 10 MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Texto de WhatsApp */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1.5">
                  <MessageSquareText className="w-3.5 h-3.5 text-[#166534]" />
                  Texto de WhatsApp / correo (opcional)
                </label>
                <textarea
                  rows={9}
                  value={whatsappText}
                  onChange={(e) => {
                    setWhatsappText(e.target.value);
                    setErrorMsg(null);
                    setIsOverloaded(false);
                  }}
                  placeholder={
                    'Ejemplo:\nHola, me cotizas:\n- 4 lonas de 2x1 m con ojillos\n- 1000 etiquetas de 5x10 cm laminadas con corte a registro\n- 12 letreros de 30x40 cm en PVC 3mm'
                  }
                  className="flex-1 min-h-[190px] w-full p-3.5 bg-[#F8FAF8] border border-slate-200 rounded-2xl text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-[#166534] resize-none leading-relaxed"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Título sugerido + pista de cliente */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="md:col-span-2 flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Título sugerido del proyecto
                  </label>
                  <input
                    type="text"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-[#166534]"
                  />
                </div>

                {clientHint && (clientHint.name || clientHint.phone || clientHint.email || clientHint.rfc) && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-[#0F5132] flex items-start gap-2">
                    <User className="w-4 h-4 shrink-0 mt-0.5 text-[#166534]" />
                    <div className="min-w-0">
                      <span className="font-bold block truncate">
                        {clientHint.name || 'Datos de cliente detectados'}
                      </span>
                      <span className="text-[10px] opacity-80 block truncate">
                        {[clientHint.phone, clientHint.email, clientHint.rfc]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Tabla editable de partidas detectadas */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                        <th className="py-2.5 px-3 w-8 text-center">Sel.</th>
                        <th className="py-2.5 px-3">Descripción / Notas</th>
                        <th className="py-2.5 px-2 w-56">Producto Tarifario v4</th>
                        <th className="py-2.5 px-2 w-16 text-center">Cant.</th>
                        <th className="py-2.5 px-2 w-16 text-center">Ancho (m)</th>
                        <th className="py-2.5 px-2 w-16 text-center">Alto (m)</th>
                        <th className="py-2.5 px-2 w-20 text-center">Acomodo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row) => {
                        const isSpecial = row.matched_code === SPECIAL_PRODUCT_CODE;
                        const needsReview =
                          row.confidence !== 'HIGH' ||
                          !row.matched_code ||
                          isSpecial ||
                          Boolean(row.warning);
                        return (
                          <tr
                            key={row.rowId}
                            className={`${
                              !row.selected
                                ? 'opacity-45 bg-slate-50'
                                : needsReview
                                ? 'bg-amber-50/50'
                                : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={(e) =>
                                  updateRow(row.rowId, { selected: e.target.checked })
                                }
                                className="w-4 h-4 accent-[#166534] cursor-pointer"
                              />
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 leading-snug">
                                {row.raw_description}
                              </div>
                              {row.notes && (
                                <div className="text-[11px] text-slate-500 mt-0.5">{row.notes}</div>
                              )}
                              {needsReview && (
                                <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>
                                    {row.warning || `Confianza ${row.confidence}: revisar`}
                                  </span>
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-2">
                              <select
                                value={row.matched_code || ''}
                                onChange={(e) => {
                                  const nextCode = e.target.value || null;
                                  const switchedToSpecial = nextCode === SPECIAL_PRODUCT_CODE;
                                  updateRow(row.rowId, {
                                    matched_code: nextCode,
                                    selected: Boolean(nextCode),
                                    confidence: nextCode ? row.confidence : 'LOW',
                                    use_nesting: switchedToSpecial ? false : row.use_nesting,
                                    warning: switchedToSpecial
                                      ? SPECIAL_FALLBACK_WARNING
                                      : row.warning === SPECIAL_FALLBACK_WARNING
                                      ? null
                                      : row.warning,
                                  });
                                }}
                                className={`w-full px-2 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                  !row.matched_code || isSpecial
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : 'bg-white border-slate-200 text-slate-800'
                                }`}
                              >
                                <option value="">-- Seleccionar producto --</option>
                                <option value={SPECIAL_PRODUCT_CODE}>
                                  ESP-000 · Trabajo Especial / A la medida (Precio manual)
                                </option>
                                {catalog.map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.code} · {p.name} (${p.base_price.toFixed(0)}/
                                    {getBillingUnitLabel(p.billing_unit)})
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={row.quantity}
                                onChange={(e) =>
                                  updateRow(row.rowId, { quantity: Number(e.target.value) || 1 })
                                }
                                className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-center text-[11px]"
                              />
                            </td>

                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="—"
                                value={row.width_m ?? ''}
                                onChange={(e) =>
                                  updateRow(row.rowId, {
                                    width_m: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-center text-[11px]"
                              />
                            </td>

                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="—"
                                value={row.height_m ?? ''}
                                onChange={(e) =>
                                  updateRow(row.rowId, {
                                    height_m: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded-lg font-mono font-bold text-center text-[11px]"
                              />
                            </td>

                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                disabled={isSpecial}
                                onClick={() =>
                                  updateRow(row.rowId, { use_nesting: !row.use_nesting })
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold ${
                                  isSpecial
                                    ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                                    : row.use_nesting
                                    ? 'bg-[#166534] text-white border-[#166534] cursor-pointer'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 cursor-pointer'
                                }`}
                              >
                                <Grid2x2 className="w-3 h-3" />
                                <span>{!isSpecial && row.use_nesting ? 'Sí' : 'No'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#F8FAF8] border-t border-[#E4EAE5] flex flex-wrap items-center justify-between gap-2.5">
          {step === 'preview' ? (
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setErrorMsg(null);
                setIsOverloaded(false);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Analizar otro</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetAndClose}
              disabled={analyzing}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              Cancelar
            </button>
          )}

          {step === 'input' ? (
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || (!whatsappText.trim() && !selectedFile)}
              className="px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {analyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{analyzing ? 'Analizando con Gemini Flash...' : 'Analizar con IA'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLoadToBuilder}
              disabled={selectedValidCount === 0}
              className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Cargar al Cotizador ({selectedValidCount})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
