import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Layers,
  Lock,
  Maximize2,
  RotateCw,
  Ruler,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { CATALOG_V4_SEED } from '../../data/catalogV4Seed';
import {
  buildRollQuoteDescription,
  calculateRollImposition,
} from '../../engine/rollImpositionEngine';
import { catalogService } from '../../services/catalogService';
import { CatalogProduct } from '../../types/catalog';
import type { PreloadedQuoteLine } from '../SignageVinylCalculator';

interface RollImpositionCalculatorProps {
  onSendToQuote?: (lines: PreloadedQuoteLine[], suggestedTitle: string) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const ROLL_PRESETS = [
  { label: '61 cm', subtitle: 'Vinil de recorte', widthCm: 61 },
  { label: '122 cm', subtitle: 'Vinil ancho / GF', widthCm: 122 },
  { label: '152 cm', subtitle: 'Lona / Laminado', widthCm: 152 },
];

const GAP_PRESETS = [0.5, 1.0];

export const RollImpositionCalculator: React.FC<RollImpositionCalculatorProps> = ({
  onSendToQuote,
  onShowNotification,
}) => {
  const [rollWidthCm, setRollWidthCm] = useState<number>(61);
  const [rollerMarginCm, setRollerMarginCm] = useState<number>(2);
  const [pieceWidthCm, setPieceWidthCm] = useState<number>(10);
  const [pieceHeightCm, setPieceHeightCm] = useState<number>(15);
  const [quantity, setQuantity] = useState<number>(200);
  const [gapCm, setGapCm] = useState<number>(0.5);
  const [leadTrimCm, setLeadTrimCm] = useState<number>(10);
  const [wastePct, setWastePct] = useState<number>(0);
  const [allowRotation, setAllowRotation] = useState<boolean>(true);
  const [includeTransfer, setIncludeTransfer] = useState<boolean>(false);
  const [complexWeeding, setComplexWeeding] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);

  // Productos del catálogo compatibes (ml o m2) para enviar al Cotizador Comercial
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>(CATALOG_V4_SEED);
  const [selectedProductCode, setSelectedProductCode] = useState<string>('ECO-010');

  useEffect(() => {
    let active = true;
    catalogService
      .getActiveCatalog()
      .then((res) => {
        if (active && res.products.length > 0) {
          setCatalogProducts(res.products);
        }
      })
      .catch(() => {
        // Mantiene CATALOG_V4_SEED
      });
    return () => {
      active = false;
    };
  }, []);

  const rollCompatibleProducts = useMemo(
    () =>
      catalogProducts.filter(
        (p) => p.is_active && (p.billing_unit === 'ml' || p.billing_unit === 'm2')
      ),
    [catalogProducts]
  );

  const selectedProduct = useMemo(
    () =>
      rollCompatibleProducts.find((p) => p.code === selectedProductCode) ||
      rollCompatibleProducts[0] ||
      null,
    [rollCompatibleProducts, selectedProductCode]
  );

  const calc = useMemo(
    () =>
      calculateRollImposition({
        rollWidthCm,
        rollerMarginCm,
        pieceWidthCm,
        pieceHeightCm,
        quantity,
        gapCm,
        leadTrimCm,
        wastePct,
        allowRotation,
        includeTransfer,
        complexWeeding,
      }),
    [
      rollWidthCm,
      rollerMarginCm,
      pieceWidthCm,
      pieceHeightCm,
      quantity,
      gapCm,
      leadTrimCm,
      wastePct,
      allowRotation,
      includeTransfer,
      complexWeeding,
    ]
  );

  const quoteDescription = useMemo(() => {
    if (!calc.ok) return '';
    return buildRollQuoteDescription(calc, selectedProduct?.name || 'Recorte de vinil');
  }, [calc, selectedProduct]);

  const handleCopySummary = async () => {
    if (!calc.ok) return;
    const text = [
      '📐 IMPOSICIÓN EN ROLLO · GRUPO CHIMAL',
      `Rollo: ${calc.rollWidthCm} cm (útil ${calc.usableWidthCm} cm · margen ${calc.rollerMarginCm} cm/lado)`,
      `Pieza: ${calc.pieceWidthCm} × ${calc.pieceHeightCm} cm · Cantidad: ${calc.quantity} pzas`,
      `Separación: ${calc.gapCm} cm | Avance: ${calc.leadTrimCm} cm | Merma: ${calc.wastePct}%`,
      `Acomodo: ${calc.piecesPerRow} pzas/fila × ${calc.totalRows} filas (${calc.rotated ? 'Rotada 90°' : 'Normal'})`,
      `Metros lineales exactos: ${calc.totalLengthExactM.toFixed(2)} ml (Ref. comercial: ${calc.commercialHalfMl.toFixed(1)} ml / ${calc.commercialFullMl.toFixed(0)} ml)`,
      `Metros cuadrados cobrables: ${calc.totalAreaM2.toFixed(2)} m²`,
      `Aprovechamiento ancho útil: ${calc.usableEfficiencyPct}%`,
      calc.includeTransfer
        ? `Papel transfer: ${calc.transferLengthM.toFixed(2)} ml / ${calc.transferAreaM2.toFixed(2)} m²`
        : '',
      calc.complexWeeding ? 'Nota: Depilado complejo' : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onShowNotification?.('Resumen de rollo copiado al portapapeles.', 'info');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onShowNotification?.('No se pudo copiar al portapapeles.', 'warning');
    }
  };

  const handleSendToQuote = () => {
    if (!calc.ok || !selectedProduct || !onSendToQuote) return;

    const line: PreloadedQuoteLine =
      selectedProduct.billing_unit === 'ml'
        ? {
            productCode: selectedProduct.code,
            quantity: 1,
            linearLength: calc.totalLengthExactM,
            linearMode: 'FRACTIONAL',
            notes: quoteDescription,
          }
        : {
            productCode: selectedProduct.code,
            quantity: 1,
            width: calc.rollWidthM,
            height: calc.totalLengthExactM,
            dimensionUnit: 'm',
            notes: quoteDescription,
          };

    onSendToQuote(
      [line],
      `${selectedProduct.name} · ${calc.quantity} pzas (${calc.pieceWidthCm}×${calc.pieceHeightCm} cm)`
    );
  };

  // Parámetros para vista previa SVG (tramo inicial del rollo)
  const preview = useMemo(() => {
    if (!calc.ok) return null;
    const svgWidth = 520;
    const padX = 28;
    const padTop = 36;
    const padBottom = 28;
    const drawableWidth = svgWidth - padX * 2;
    const scale = drawableWidth / calc.rollWidthCm;

    const maxVisibleRows = Math.min(calc.totalRows, 6);
    const visibleLengthCm =
      maxVisibleRows * calc.orientedHeightCm + Math.max(0, maxVisibleRows - 1) * calc.gapCm;
    const rawDrawableHeight = Math.max(110, Math.min(340, visibleLengthCm * scale));
    const heightScale = rawDrawableHeight / Math.max(visibleLengthCm, 1);
    const effectiveScaleY = Math.min(scale, heightScale);

    const rollPixelH = Math.max(90, visibleLengthCm * effectiveScaleY + 16);
    const marginPx = calc.rollerMarginCm * scale;
    const pieceWpx = calc.orientedWidthCm * scale;
    const pieceHpx = Math.max(10, calc.orientedHeightCm * effectiveScaleY);
    const gapXpx = calc.gapCm * scale;
    const gapYpx = calc.gapCm * effectiveScaleY;

    const usedRowWidthCm =
      calc.piecesPerRow * calc.orientedWidthCm + (calc.piecesPerRow - 1) * calc.gapCm;
    const extraOffsetPx = ((calc.usableWidthCm - usedRowWidthCm) / 2) * scale;

    const cells: Array<{ x: number; y: number; index: number }> = [];
    let counter = 1;
    for (let r = 0; r < maxVisibleRows; r++) {
      for (let c = 0; c < calc.piecesPerRow; c++) {
        if (counter > calc.quantity) break;
        cells.push({
          x: padX + marginPx + extraOffsetPx + c * (pieceWpx + gapXpx),
          y: padTop + 8 + r * (pieceHpx + gapYpx),
          index: counter,
        });
        counter++;
      }
    }

    return {
      svgWidth,
      svgHeight: padTop + rollPixelH + padBottom,
      padX,
      padTop,
      drawableWidth,
      rollPixelH,
      marginPx,
      pieceWpx,
      pieceHpx,
      maxVisibleRows,
      cells,
      hiddenRows: Math.max(0, calc.totalRows - maxVisibleRows),
    };
  }, [calc]);

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EBF4EE] border border-[#CDE5D5] text-[#0F5132] text-xs font-bold uppercase tracking-wider mb-2">
            <Scissors className="w-3.5 h-3.5 text-[#198754]" />
            Modo Rollo Continuo
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#1E2922] tracking-tight font-heading">
            Imposición en Rollo (Vinil / Gran Formato)
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#475569] leading-relaxed">
            Calcula metros lineales (`ml`), metros cuadrados (`m²`) cobrables y aprovechamiento real descontando márgenes de rodillos, calle para depilar y avance de arrastre.
          </p>
        </div>

        {calc.ok && (
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#DEE4DF] hover:border-[#166534] text-slate-700 text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer shrink-0"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4 text-[#166534]" />
            )}
            <span>{copied ? 'Copiado' : 'Copiar resumen'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel izquierdo: Parámetros */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-[#E4EAE5] shadow-sm flex flex-col gap-5">
          {/* Ancho de rollo + presets */}
          <div className="flex flex-col gap-2">
            <label className="text-[11px] font-bold uppercase text-slate-600 tracking-wider flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-[#166534]" />
              Ancho de rollo (cm)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ROLL_PRESETS.map((preset) => {
                const active = Math.abs(rollWidthCm - preset.widthCm) < 0.01;
                return (
                  <button
                    key={preset.widthCm}
                    type="button"
                    onClick={() => setRollWidthCm(preset.widthCm)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#E8F5E9] border-[#166534] text-[#0F5132] shadow-xs'
                        : 'bg-[#F8FAF8] border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-black font-mono leading-tight">
                      {preset.label}
                    </div>
                    <div className="text-[10px] opacity-80 truncate">{preset.subtitle}</div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-1">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Ancho personalizado (cm)
                </span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={rollWidthCm}
                  onChange={(e) => setRollWidthCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Margen rodillos c/lado (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={rollerMarginCm}
                  onChange={(e) => setRollerMarginCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
            </div>
            <p className="text-[11px] font-semibold text-[#0F5132] bg-[#EFF5F0] px-3 py-1.5 rounded-lg">
              Ancho útil disponible:{' '}
              <span className="font-mono font-black">
                {Math.max(0, rollWidthCm - rollerMarginCm * 2).toFixed(1)} cm
              </span>{' '}
              <span className="text-slate-500 font-normal">
                (−{(rollerMarginCm * 2).toFixed(1)} cm por rodillos/pinzas)
              </span>
            </p>
          </div>

          {/* Medida de la pieza y cantidad */}
          <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
            <label className="text-[11px] font-bold uppercase text-slate-600 tracking-wider flex items-center gap-1.5">
              <Maximize2 className="w-3.5 h-3.5 text-[#166534]" />
              Pieza y tiraje
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Ancho (cm)</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={pieceWidthCm}
                  onChange={(e) => setPieceWidthCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Alto (cm)</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={pieceHeightCm}
                  onChange={(e) => setPieceHeightCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Cantidad</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
            </div>
          </div>

          {/* Calle / separación, avance y merma */}
          <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Calle depilar (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={gapCm}
                  onChange={(e) => setGapCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Avance (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={leadTrimCm}
                  onChange={(e) => setLeadTrimCm(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Merma (%)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={wastePct}
                  onChange={(e) => setWastePct(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:bg-white focus:border-[#166534]"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-semibold">Calle rápida:</span>
              {GAP_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGapCm(g)}
                  className={`px-2 py-0.5 rounded-md font-mono font-bold border cursor-pointer ${
                    Math.abs(gapCm - g) < 0.01
                      ? 'bg-[#166534] text-white border-[#166534]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {g.toFixed(1)} cm
                </button>
              ))}
            </div>
          </div>

          {/* Rotación y Extras de recorte */}
          <div className="flex flex-col gap-2.5 pt-3 border-t border-slate-100 text-xs">
            <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8FAF8] border border-slate-200 cursor-pointer">
              <span className="flex items-center gap-2 font-bold text-slate-800">
                {allowRotation ? (
                  <RotateCw className="w-4 h-4 text-[#166534]" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-600" />
                )}
                <span>Bloquear rotación (veta / dirección fija)</span>
              </span>
              <input
                type="checkbox"
                checked={!allowRotation}
                onChange={(e) => setAllowRotation(!e.target.checked)}
                className="w-4 h-4 accent-[#166534] cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAF8] border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTransfer}
                  onChange={(e) => setIncludeTransfer(e.target.checked)}
                  className="w-4 h-4 accent-[#166534] cursor-pointer"
                />
                <span className="font-bold text-slate-700 leading-tight">
                  Incluir Papel Transfer
                </span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAF8] border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={complexWeeding}
                  onChange={(e) => setComplexWeeding(e.target.checked)}
                  className="w-4 h-4 accent-[#166534] cursor-pointer"
                />
                <span className="font-bold text-slate-700 leading-tight">
                  Depilado complejo
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Panel derecho: Resultados + SVG + Enviar al Cotizador */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {calc.ok === false ? (
            <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">No cabe en el ancho útil del rollo</p>
                <p className="text-xs mt-1">{'error' in calc ? calc.error : ''}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Tarjetas KPI */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-[#E4EAE5] shadow-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Acomodo
                  </span>
                  <div className="text-xl font-black font-mono text-[#0F5132] mt-1">
                    {calc.piecesPerRow} × {calc.totalRows}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    pzas/fila · filas
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E4EAE5] shadow-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Metros lineales
                  </span>
                  <div className="text-xl font-black font-mono text-[#0F5132] mt-1">
                    {calc.totalLengthExactM.toFixed(2)} ml
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Ref.: {calc.commercialHalfMl.toFixed(1)} / {calc.commercialFullMl.toFixed(0)} ml
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E4EAE5] shadow-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Área cobrable
                  </span>
                  <div className="text-xl font-black font-mono text-[#0F5132] mt-1">
                    {calc.totalAreaM2.toFixed(2)} m²
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {calc.rollWidthM.toFixed(2)} m × {calc.totalLengthExactM.toFixed(2)} m
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-[#E4EAE5] shadow-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Aprovechamiento
                  </span>
                  <div className="text-xl font-black font-mono text-[#166534] mt-1">
                    {calc.usableEfficiencyPct}%
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    del ancho útil
                  </p>
                </div>
              </div>

              {/* Etiquetas de orientación y extras */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF5F0] text-[#0F5132] border border-[#CDE5D5] font-bold">
                  <RotateCw className="w-3.5 h-3.5" />
                  {calc.rotated
                    ? `Rotada 90° (${calc.orientedWidthCm}×${calc.orientedHeightCm} cm)`
                    : `Orientación normal (${calc.orientedWidthCm}×${calc.orientedHeightCm} cm)`}
                  {calc.savedLengthM > 0 && ` · ahorra ${calc.savedLengthM.toFixed(2)} ml`}
                </span>
                {calc.includeTransfer && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold">
                    <Layers className="w-3.5 h-3.5" />
                    Papel Transfer: {calc.transferLengthM.toFixed(2)} ml / {calc.transferAreaM2.toFixed(2)} m²
                  </span>
                )}
                {calc.complexWeeding && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Depilado complejo
                  </span>
                )}
              </div>

              {/* Vista previa gráfica SVG */}
              {preview && (
                <div className="bg-white rounded-2xl border border-[#E4EAE5] shadow-sm p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Vista previa del tramo inicial del rollo
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Mostrando {preview.maxVisibleRows} de {calc.totalRows} fila(s)
                    </span>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${preview.svgWidth} ${preview.svgHeight}`}
                      className="w-full h-auto max-w-full max-h-[380px] select-none"
                      role="img"
                      aria-label="Diagrama de acomodo en rollo"
                    >
                      {/* Cota ancho total del rollo */}
                      <line
                        x1={preview.padX}
                        y1={14}
                        x2={preview.padX + preview.drawableWidth}
                        y2={14}
                        stroke="#475569"
                        strokeWidth={1.2}
                      />
                      <text
                        x={preview.padX + preview.drawableWidth / 2}
                        y={10}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#334155"
                      >
                        Rollo {calc.rollWidthCm} cm (útil: {calc.usableWidthCm} cm)
                      </text>

                      {/* Fondo del rollo */}
                      <rect
                        x={preview.padX}
                        y={preview.padTop}
                        width={preview.drawableWidth}
                        height={preview.rollPixelH}
                        rx={4}
                        fill="#FFFFFF"
                        stroke="#94A3B8"
                        strokeWidth={1.5}
                      />

                      {/* Franjas laterales de rodillos / pinzas */}
                      {preview.marginPx > 0 && (
                        <>
                          <rect
                            x={preview.padX}
                            y={preview.padTop}
                            width={preview.marginPx}
                            height={preview.rollPixelH}
                            fill="#E2E8F0"
                          />
                          <rect
                            x={preview.padX + preview.drawableWidth - preview.marginPx}
                            y={preview.padTop}
                            width={preview.marginPx}
                            height={preview.rollPixelH}
                            fill="#E2E8F0"
                          />
                        </>
                      )}

                      {/* Líneas divisorias de ancho útil */}
                      <line
                        x1={preview.padX + preview.marginPx}
                        y1={preview.padTop}
                        x2={preview.padX + preview.marginPx}
                        y2={preview.padTop + preview.rollPixelH}
                        stroke="#64748B"
                        strokeWidth={1}
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={preview.padX + preview.drawableWidth - preview.marginPx}
                        y1={preview.padTop}
                        x2={preview.padX + preview.drawableWidth - preview.marginPx}
                        y2={preview.padTop + preview.rollPixelH}
                        stroke="#64748B"
                        strokeWidth={1}
                        strokeDasharray="4 3"
                      />

                      {/* Piezas acomodadas */}
                      {preview.cells.map((cell) => (
                        <g key={cell.index}>
                          <rect
                            x={cell.x}
                            y={cell.y}
                            width={Math.max(4, preview.pieceWpx)}
                            height={Math.max(4, preview.pieceHpx)}
                            rx={2}
                            fill="#D1E7DD"
                            stroke="#166534"
                            strokeWidth={1}
                          />
                          {preview.pieceWpx >= 34 && preview.pieceHpx >= 16 && (
                            <text
                              x={cell.x + preview.pieceWpx / 2}
                              y={cell.y + preview.pieceHpx / 2 + 3.5}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="700"
                              fill="#0F5132"
                            >
                              {calc.orientedWidthCm}×{calc.orientedHeightCm}
                            </text>
                          )}
                        </g>
                      ))}

                      {/* Nota inferior si hay más filas */}
                      <text
                        x={preview.padX + preview.drawableWidth / 2}
                        y={preview.svgHeight - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#64748B"
                      >
                        {preview.hiddenRows > 0
                          ? `... + ${preview.hiddenRows} fila(s) más · Largo total: ${calc.totalLengthExactM.toFixed(2)} ml (incl. ${calc.leadTrimCm} cm avance)`
                          : `Largo total: ${calc.totalLengthExactM.toFixed(2)} ml (incl. ${calc.leadTrimCm} cm avance)`}
                      </text>
                    </svg>
                  </div>
                </div>
              )}

              {/* Enviar al Cotizador Comercial */}
              <div className="bg-white rounded-2xl border border-[#CDE5D5] shadow-sm p-5 flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F5132]">
                  Enviar cálculo al Cotizador Comercial
                </h3>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1 flex flex-col gap-1">
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Producto del catálogo (unidad ml o m²)
                    </label>
                    <select
                      value={selectedProduct?.code || ''}
                      onChange={(e) => setSelectedProductCode(e.target.value)}
                      className="px-3 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                    >
                      {rollCompatibleProducts.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.code} · {p.name} (${p.base_price.toFixed(0)}/{p.billing_unit === 'ml' ? 'ml' : 'm²'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendToQuote}
                    disabled={!onSendToQuote || !selectedProduct}
                    className="px-5 py-2.5 rounded-xl bg-[#D9531E] hover:bg-[#C84B15] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <span>Enviar al Cotizador</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-600 bg-[#F8FAF8] border border-slate-100 rounded-xl px-3 py-2 leading-relaxed">
                  <span className="font-bold text-slate-800">Descripción automática:</span>{' '}
                  {quoteDescription}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
