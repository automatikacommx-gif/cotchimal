import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { LozanoPaper, paperCatalogService } from '../services/paperCatalogService';
import {
  AI_OVERLOADED_USER_MESSAGE,
  isAiOverloadedError,
} from '../services/quoteImportService';
import {
  calcPriceVariationPct,
  extractRelevantTextFromPdf,
  LozanoPriceUpdateCandidate,
  parseLozanoPricesFromPdfText,
  PdfExtractSummary,
} from '../services/paperPdfSyncService';

interface LozanoPdfUpdateModalProps {
  isOpen: boolean;
  currentPapers: LozanoPaper[];
  onClose: () => void;
  onApplied: () => Promise<void> | void;
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

interface EditableUpdateRow extends LozanoPriceUpdateCandidate {
  selected: boolean;
  editedPrice: string;
}

export const LozanoPdfUpdateModal: React.FC<LozanoPdfUpdateModalProps> = ({
  isOpen,
  currentPapers,
  onClose,
  onApplied,
  onShowNotification,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'upload' | 'preview'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [extractStats, setExtractStats] = useState<PdfExtractSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOverloaded, setIsOverloaded] = useState(false);
  const [rows, setRows] = useState<EditableUpdateRow[]>([]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (processing || applying) return;
    setErrorMsg(null);
    setIsOverloaded(false);
    onClose();
  };

  const handleProcessPdf = async (file: File) => {
    setErrorMsg(null);
    setIsOverloaded(false);
    setSelectedFile(file);
    setProcessing(true);
    try {
      const summary = await extractRelevantTextFromPdf(file);
      setExtractStats(summary);

      if (!summary.filteredText) {
        setErrorMsg(
          'El PDF no contiene texto seleccionable de precios (¿es una imagen escaneada?).'
        );
        return;
      }

      const updates = await parseLozanoPricesFromPdfText({
        pdfText: summary.filteredText,
        currentPapers,
      });

      const nextRows: EditableUpdateRow[] = updates.map((u) => ({
        ...u,
        selected: true,
        editedPrice: String(u.new_price),
      }));

      setRows(nextRows);
      setStep('preview');

      if (nextRows.length === 0) {
        setErrorMsg(
          'Gemini no encontró coincidencias claras entre las líneas del PDF y los papeles actuales.'
        );
      }
    } catch (err: any) {
      if (isAiOverloadedError(err)) {
        setIsOverloaded(true);
        setErrorMsg(AI_OVERLOADED_USER_MESSAGE);
      } else {
        setIsOverloaded(false);
        setErrorMsg(err?.message || 'Error procesando el PDF de Papelera Lozano.');
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleApply = async () => {
    const selected = rows.filter((r) => r.selected);
    if (selected.length === 0) {
      setErrorMsg('Selecciona al menos un papel para actualizar.');
      return;
    }

    setErrorMsg(null);
    setApplying(true);
    let updatedCount = 0;
    const errors: string[] = [];

    try {
      for (const row of selected) {
        const priceNum = Number(row.editedPrice);
        if (!Number.isFinite(priceNum) || priceNum <= 0) {
          errors.push(`${row.code}: precio inválido (${row.editedPrice}).`);
          continue;
        }
        // Solo actualiza price_per_millar y updated_at — conserva discount_pct intacto
        const { data, error } = await paperCatalogService.updatePaper(row.id, {
          price_per_millar: priceNum,
        });
        if (error || !data) {
          errors.push(`${row.code}: ${error || 'Error guardando.'}`);
        } else {
          updatedCount += 1;
        }
      }

      await onApplied();

      if (updatedCount > 0) {
        onShowNotification(
          `${updatedCount} precio(s) actualizado(s). Los descuentos comerciales se conservaron intactos.`,
          'success'
        );
      }
      if (errors.length > 0) {
        setErrorMsg(`Algunos registros no se pudieron actualizar: ${errors.join(' | ')}`);
      } else {
        setStep('upload');
        setSelectedFile(null);
        setRows([]);
        onClose();
      }
    } finally {
      setApplying(false);
    }
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white w-[95vw] sm:w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center shrink-0">
              <FileUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F5132] font-heading">
                Actualizar precios desde PDF (Papelera Lozano)
              </h3>
              <p className="text-xs text-slate-500">
                Extrae el texto localmente con pdfjs-dist y empata precios por millar con Gemini Flash sin alterar descuentos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={processing || applying}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 cursor-pointer"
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
                  onClick={() => selectedFile && handleProcessPdf(selectedFile)}
                  disabled={processing || !selectedFile}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? (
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

          {step === 'upload' ? (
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
                if (f) handleProcessPdf(f);
              }}
              onClick={() => !processing && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#166534] bg-[#E8F5E9]'
                  : 'border-[#C9DDD0] hover:border-[#166534] bg-[#F8FAF8]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleProcessPdf(f);
                  e.target.value = '';
                }}
              />

              {processing ? (
                <div className="flex flex-col items-center gap-2.5 text-[#166534]">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-sm font-bold">
                    Extrayendo texto y comparando precios con Gemini Flash...
                  </p>
                  {selectedFile && (
                    <span className="text-[11px] text-slate-500">{selectedFile.name}</span>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-14 h-14 rounded-2xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                    <Upload className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-bold text-slate-800">
                    Arrastra la lista de precios en PDF de Papelera Lozano
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-md">
                    Solo se envían las líneas relevantes con nombres de papel, medidas y precios para mantener la lectura rápida y ligera.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {extractStats && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-[#0F5132]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-[#166534]" />
                    {selectedFile?.name} · {extractStats.pageCount} pág. · {extractStats.keptLines} líneas analizadas de {extractStats.totalLines}
                  </span>
                  <span className="font-bold">
                    {rows.length} coincidencia(s) encontrada(s)
                  </span>
                </div>
              )}

              {rows.length > 0 && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                          <th className="py-2.5 px-3 text-center w-10">Sel.</th>
                          <th className="py-2.5 px-3">Papel</th>
                          <th className="py-2.5 px-2 text-right">Actual</th>
                          <th className="py-2.5 px-2 text-right w-28">Nuevo ($/Millar)</th>
                          <th className="py-2.5 px-2 text-center w-20">Var. %</th>
                          <th className="py-2.5 px-3">Línea del PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((row) => {
                          const editedNum = Number(row.editedPrice);
                          const variation = calcPriceVariationPct(
                            row.current_price,
                            Number.isFinite(editedNum) ? editedNum : row.new_price
                          );
                          return (
                            <tr
                              key={row.code}
                              className={!row.selected ? 'opacity-45 bg-slate-50' : ''}
                            >
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={row.selected}
                                  onChange={(e) =>
                                    setRows((prev) =>
                                      prev.map((r) =>
                                        r.code === row.code
                                          ? { ...r, selected: e.target.checked }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-4 h-4 accent-[#166534] cursor-pointer"
                                />
                              </td>

                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{row.name}</div>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                                  <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-[#E8F5E9] text-[#166534]">
                                    {row.code}
                                  </span>
                                  {row.confidence !== 'HIGH' && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                                      {row.confidence}
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-2.5 px-2 text-right font-mono text-slate-500 whitespace-nowrap">
                                ${row.current_price.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                              </td>

                              <td className="py-2.5 px-2 text-right">
                                <input
                                  type="number"
                                  min="1"
                                  step="0.01"
                                  value={row.editedPrice}
                                  onChange={(e) =>
                                    setRows((prev) =>
                                      prev.map((r) =>
                                        r.code === row.code
                                          ? { ...r, editedPrice: e.target.value }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-24 px-2 py-1 bg-white border border-slate-300 rounded-lg text-right font-mono font-bold text-xs focus:outline-none focus:border-[#166534]"
                                />
                              </td>

                              <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full font-mono font-bold text-[10px] ${
                                    variation > 0
                                      ? 'bg-amber-100 text-amber-900'
                                      : variation < 0
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {variation > 0 ? `+${variation}%` : `${variation}%`}
                                </span>
                              </td>

                              <td className="py-2.5 px-3 text-[11px] text-slate-500 font-mono max-w-[220px] truncate" title={row.source_line}>
                                {row.source_line || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#F8FAF8] border-t border-[#E4EAE5] flex flex-wrap items-center justify-between gap-2.5">
          {step === 'preview' ? (
            <button
              type="button"
              onClick={() => {
                setStep('upload');
                setErrorMsg(null);
                setIsOverloaded(false);
              }}
              disabled={applying}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Subir otro PDF</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              disabled={processing}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              Cancelar
            </button>
          )}

          {step === 'preview' && (
            <button
              type="button"
              disabled={applying || selectedCount === 0}
              onClick={handleApply}
              className="px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {applying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {applying
                  ? 'Actualizando precios...'
                  : `Aplicar precios seleccionados (${selectedCount})`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
