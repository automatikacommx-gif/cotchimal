import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileUp,
  Layers,
  Lightbulb,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { CATALOG_V4_SEED } from '../data/catalogV4Seed';
import { catalogService } from '../services/catalogService';
import { ColorScanResult, scanSignageColors } from '../services/colorScannerService';
import {
  calculateSignageVinyl,
  compareCutVinylVsPrinted,
  NOM_PRESETS,
  NomPresetId,
  VINYL_SWATCH_PALETTE,
  VinylLayerInput,
  VinylLayerMode,
} from '../engine/signageVinylEngine';
import { normalizeToMeters } from '../engine/commercialPricingEngine';
import { BillingUnit, CatalogProduct, LengthUnit, LinearPricingMode, PriceSource } from '../types/catalog';

export interface PreloadedQuoteLine {
  productCode: string;
  quantity?: number;
  width?: number;
  height?: number;
  dimensionUnit?: LengthUnit;
  linearLength?: number;
  linearMode?: LinearPricingMode;
  rollWidthM?: number;
  useNesting?: boolean;
  nestingPieceWidth?: number;
  nestingPieceHeight?: number;
  nestingUnit?: LengthUnit;
  nestingQuantity?: number;
  useOverridePrice?: boolean;
  overrideUnitPrice?: number;
  priceSource?: PriceSource;
  specialBillingUnit?: BillingUnit;
  notes?: string;
  nesting?: Record<string, any> | null;
}

interface SignageVinylCalculatorProps {
  onSendToQuote?: (lines: PreloadedQuoteLine[], suggestedTitle: string) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const RIGID_CODES = ['RIG-001', 'RIG-002', 'RIG-003', 'RIG-004', 'MET-001'] as const;

const makeLayerId = () => `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const buildLayersFromPreset = (presetId: NomPresetId): VinylLayerInput[] => {
  const preset = NOM_PRESETS.find((p) => p.id === presetId) || NOM_PRESETS[0];
  return preset.layers.map((l) => ({ ...l, id: makeLayerId() }));
};

const isLightHex = (hex: string): boolean => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 186;
};

export const SignageVinylCalculator: React.FC<SignageVinylCalculatorProps> = ({
  onSendToQuote,
  onShowNotification,
}) => {
  const [catalog, setCatalog] = useState<CatalogProduct[]>(CATALOG_V4_SEED);
  const [activePreset, setActivePreset] = useState<NomPresetId>('precaucion');

  // Parámetros del trabajo
  const [width, setWidth] = useState<number>(30);
  const [height, setHeight] = useState<number>(40);
  const [unit, setUnit] = useState<'cm' | 'm'>('cm');
  const [quantity, setQuantity] = useState<number>(20);
  const [rollWidthM, setRollWidthM] = useState<number>(0.61);
  const [gapMm, setGapMm] = useState<number>(5);
  const [weedingWastePct, setWeedingWastePct] = useState<number>(10);

  // Sustrato rígido opcional
  const [includeRigid, setIncludeRigid] = useState<boolean>(true);
  const [rigidCode, setRigidCode] = useState<string>('RIG-002');
  const [vialReserve20, setVialReserve20] = useState<boolean>(false);

  // Capas de color
  const [layers, setLayers] = useState<VinylLayerInput[]>(() => buildLayersFromPreset('precaucion'));

  // Popover "+ Agregar color"
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [showCustomAdd, setShowCustomAdd] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('Color especial');
  const [customHex, setCustomHex] = useState<string>('#7C3AED');
  const addMenuRef = useRef<HTMLDivElement>(null);

  // Popover de color por fila existente
  const [editingSwatchLayerId, setEditingSwatchLayerId] = useState<string | null>(null);
  const swatchPopoverRef = useRef<HTMLDivElement>(null);

  // Escáner local PDF / Imagen
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanResult, setScanResult] = useState<ColorScanResult | null>(null);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    catalogService.getActiveCatalog().then((res) => {
      if (active && res.products.length > 0) {
        setCatalog(res.products);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (addMenuRef.current && !addMenuRef.current.contains(target)) {
        setAddMenuOpen(false);
        setShowCustomAdd(false);
      }
      if (swatchPopoverRef.current && !swatchPopoverRef.current.contains(target)) {
        setEditingSwatchLayerId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const vinylProduct = useMemo(
    () =>
      catalog.find((p) => p.code === 'ECO-010') ||
      CATALOG_V4_SEED.find((p) => p.code === 'ECO-010')!,
    [catalog]
  );

  const printedLaminatedProduct = useMemo(
    () =>
      catalog.find((p) => p.code === 'ECO-012') ||
      CATALOG_V4_SEED.find((p) => p.code === 'ECO-012')!,
    [catalog]
  );

  const rigidOptions = useMemo(
    () =>
      RIGID_CODES.map(
        (code) =>
          catalog.find((p) => p.code === code) || CATALOG_V4_SEED.find((p) => p.code === code)
      ).filter((p): p is CatalogProduct => Boolean(p)),
    [catalog]
  );

  const selectedRigid = useMemo(
    () => rigidOptions.find((p) => p.code === rigidCode) || rigidOptions[0],
    [rigidOptions, rigidCode]
  );

  const dimensionsM = useMemo(
    () => ({
      widthM: normalizeToMeters(Math.max(0, Number(width) || 0), unit),
      heightM: normalizeToMeters(Math.max(0, Number(height) || 0), unit),
    }),
    [width, height, unit]
  );

  const calculation = useMemo(
    () =>
      calculateSignageVinyl({
        widthM: dimensionsM.widthM,
        heightM: dimensionsM.heightM,
        quantity: Number(quantity) || 0,
        rollWidthM: Number(rollWidthM) || 0,
        gapM: Math.max(0, Number(gapMm) || 0) / 1000,
        weedingWastePct: Math.max(0, Number(weedingWastePct) || 0),
        vinylUnitPrice: vinylProduct.base_price,
        layers,
        rigid:
          includeRigid && selectedRigid
            ? {
                productCode: selectedRigid.code,
                name: selectedRigid.name,
                sheetWidthM: selectedRigid.nominal_width_m || 1.22,
                sheetHeightM: selectedRigid.nominal_height_m || 2.44,
                unitPrice: selectedRigid.base_price,
              }
            : null,
        rigidWasteReservePct: vialReserve20 ? 20 : 0,
      }),
    [
      dimensionsM,
      quantity,
      rollWidthM,
      gapMm,
      weedingWastePct,
      vinylProduct.base_price,
      layers,
      includeRigid,
      selectedRigid,
      vialReserve20,
    ]
  );

  const activeLayerCount = layers.filter((l) => l.enabled).length;

  const printedComparison = useMemo(() => {
    if (!calculation.ok || activeLayerCount < 3) return null;
    return compareCutVinylVsPrinted({
      activeColorsCount: activeLayerCount,
      vinylSubtotal: calculation.totalVinylSubtotal,
      widthM: dimensionsM.widthM,
      heightM: dimensionsM.heightM,
      quantity: Number(quantity) || 0,
      rollWidthM: Number(rollWidthM) || 0,
      gapM: Math.max(0, Number(gapMm) || 0) / 1000,
      printedUnitPrice: printedLaminatedProduct.base_price,
    });
  }, [
    calculation,
    activeLayerCount,
    dimensionsM,
    quantity,
    rollWidthM,
    gapMm,
    printedLaminatedProduct.base_price,
  ]);

  const applyPreset = (presetId: NomPresetId) => {
    setActivePreset(presetId);
    if (presetId !== 'personalizado') {
      setLayers(buildLayersFromPreset(presetId));
    }
  };

  const handleScanFile = async (file: File, pageNumber = 1) => {
    setScanning(true);
    setScanError(null);
    setScanFile(file);
    try {
      const result = await scanSignageColors(file, pageNumber);
      setScanResult(result);
      if (result.colors.length === 0) {
        setScanError('No se detectaron colores visibles por encima de 1.5% en el diseño.');
        return;
      }

      const detectedLayers: VinylLayerInput[] = result.colors.map((c, idx) => ({
        id: makeLayerId(),
        name: c.name,
        hex: c.hex,
        mode: idx === 0 ? 'FULL_BACKGROUND' : 'COVERAGE_PCT',
        coveragePct: idx === 0 ? 100 : c.percentage,
        enabled: true,
      }));
      setLayers(detectedLayers);
      setActivePreset('personalizado');
      onShowNotification?.(
        `${result.colors.length} color(es) detectado(s) localmente en "${file.name}".`,
        'success'
      );
    } catch (err: any) {
      setScanError(err?.message || 'Error analizando el archivo.');
    } finally {
      setScanning(false);
    }
  };

  const updateLayer = (id: string, patch: Partial<VinylLayerInput>) => {
    setActivePreset('personalizado');
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLayerWithColor = (name: string, hex: string) => {
    setActivePreset('personalizado');
    const cleanName = name.trim() || 'Color personalizado';
    setLayers((prev) => [
      ...prev,
      {
        id: makeLayerId(),
        name: cleanName,
        hex,
        mode: 'COVERAGE_PCT',
        coveragePct: 25,
        enabled: true,
      },
    ]);
    setAddMenuOpen(false);
    setShowCustomAdd(false);
  };

  const removeLayer = (id: string) => {
    setActivePreset('personalizado');
    setEditingSwatchLayerId((prev) => (prev === id ? null : prev));
    setLayers((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const handleSendToQuote = () => {
    if (!calculation.ok || !onSendToQuote) return;
    const sizeLabel = `${width}×${height} ${unit}`;
    const linesToSend: PreloadedQuoteLine[] = [];

    if (calculation.rigid) {
      linesToSend.push({
        productCode: calculation.rigid.productCode,
        quantity: calculation.rigid.purchaseSheets,
        notes: `Base rígida para ${quantity} letreros ${sizeLabel} (${calculation.rigid.piecesPerSheet} pzas/hoja)`,
        nesting: calculation.rigid.nesting,
      });
    }

    for (const layer of calculation.layers) {
      if (!layer.enabled || layer.linearMeters <= 0) continue;
      const modeDesc =
        layer.mode === 'FULL_BACKGROUND'
          ? 'Fondo completo'
          : `Cobertura ${layer.coveragePct}%`;
      linesToSend.push({
        productCode: 'ECO-010',
        quantity: 1,
        linearLength: layer.linearMeters,
        linearMode: 'FRACTIONAL',
        rollWidthM,
        notes: `Color: ${layer.name} (${modeDesc}) · ${quantity} letreros ${sizeLabel} · Rollo ${rollWidthM} m`,
      });
    }

    if (linesToSend.length === 0) {
      onShowNotification?.(
        'Activa al menos una capa de color o placa rígida para enviar al cotizador.',
        'warning'
      );
      return;
    }

    onSendToQuote(linesToSend, `Señalización ${quantity} letreros ${sizeLabel}`);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EBF4EE] border border-[#CDE5D5] text-[#0F5132] text-xs font-bold uppercase tracking-wider mb-2">
            <Palette className="w-3.5 h-3.5 text-[#166534]" />
            Señalización &amp; Vinil de Recorte
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#1E2922] tracking-tight font-heading">
            Vinil por colores
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#475569] leading-relaxed">
            Calcula el consumo real por cada color de vinil (
            <span className="font-mono font-bold text-[#166534]">ECO-010</span> · $
            {vinylProduct.base_price.toFixed(2)}/ml) y opcionalmente las hojas de sustrato rígido.
            Sube tu PDF o imagen para medir porcentajes localmente.
          </p>
        </div>
      </div>

      {/* Presets NOM */}
      <div className="bg-white rounded-2xl border border-[#E4EAE5] p-4 shadow-xs flex flex-col gap-2.5">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Presets rápidos NOM
        </span>
        <div className="flex flex-wrap gap-2">
          {NOM_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer flex flex-col items-start ${
                  isActive
                    ? 'bg-[#166534] text-white border-[#166534] shadow-sm'
                    : 'bg-[#F8FAF8] hover:bg-[#EFF5F0] text-slate-700 border-[#DEE4DF]'
                }`}
              >
                <span>{preset.label}</span>
                <span
                  className={`text-[10px] font-normal ${
                    isActive ? 'text-emerald-100' : 'text-slate-500'
                  }`}
                >
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: Escáner + Parámetros + Rígido */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Escáner PDF / Imagen */}
          <div className="bg-white rounded-2xl border border-[#E4EAE5] p-5 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#0F5132] font-bold text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-[#166534]" />
                <span>Escáner local PDF / Imagen</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                100% en tu navegador
              </span>
            </div>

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
                if (f) handleScanFile(f, 1);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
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
                  if (f) handleScanFile(f, 1);
                  e.target.value = '';
                }}
              />
              {scanning ? (
                <div className="flex flex-col items-center gap-2 py-3 text-[#166534]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs font-bold">Analizando colores del archivo...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-2">
                  <div className="w-10 h-10 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                    {scanFile ? <FileUp className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
                  </div>
                  <span className="text-xs font-bold text-slate-800">
                    Subir PDF o imagen del letrero para medir colores
                  </span>
                  <span className="text-[11px] text-slate-500">
                    PDF (multipágina), PNG o JPG · No se envía a servidores externos
                  </span>
                </div>
              )}
            </div>

            {scanError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}

            {scanResult && (
              <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-start gap-3">
                  <img
                    src={scanResult.previewDataUrl}
                    alt="Vista previa analizada"
                    className="w-24 h-24 object-contain rounded-xl border border-slate-200 bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <div className="text-xs font-bold text-slate-800 truncate">
                      {scanFile?.name}
                    </div>
                    {scanResult.pageCount > 1 && scanFile && (
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="text-slate-500 font-semibold">Página:</span>
                        <select
                          value={scanResult.pageNumber}
                          onChange={(e) => handleScanFile(scanFile, Number(e.target.value))}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-xs"
                        >
                          {Array.from({ length: scanResult.pageCount }, (_, i) => i + 1).map(
                            (p) => (
                              <option key={p} value={p}>
                                {p} de {scanResult.pageCount}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {scanResult.colors.map((c) => (
                        <span
                          key={c.name}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.name}: {c.percentage}%{c.isDominant ? ' (fondo)' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Parámetros del trabajo */}
          <div className="bg-white rounded-2xl border border-[#E4EAE5] p-5 shadow-xs flex flex-col gap-4">
            <h2 className="text-xs font-bold text-[#0F5132] uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#166534]" />
              Parámetros del trabajo
            </h2>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Ancho</label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Alto</label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Unidad</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'cm' | 'm')}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-bold"
                >
                  <option value="cm">cm</option>
                  <option value="m">m</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Cantidad</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Sep. (mm)</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={gapMm}
                  onChange={(e) => setGapMm(Number(e.target.value))}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Merma %</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={weedingWastePct}
                  onChange={(e) => setWeedingWastePct(Number(e.target.value))}
                  className="px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Ancho de rollo de vinil (m)
              </label>
              <div className="flex items-center gap-2">
                {[0.61, 1.22].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setRollWidthM(w)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      Math.abs(rollWidthM - w) < 0.001
                        ? 'bg-[#166534] text-white border-[#166534]'
                        : 'bg-[#F8FAF8] text-slate-700 border-slate-200 hover:bg-[#EFF5F0]'
                    }`}
                  >
                    {w.toFixed(2)} m
                  </button>
                ))}
                <input
                  type="number"
                  min="0.1"
                  step="0.01"
                  value={rollWidthM}
                  onChange={(e) => setRollWidthM(Number(e.target.value))}
                  className="flex-1 px-3 py-2 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  placeholder="Personalizado"
                />
              </div>
            </div>

            {/* Sustrato rígido opcional (un solo checkbox limpio) */}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer select-none w-fit">
                <input
                  type="checkbox"
                  checked={includeRigid}
                  onChange={(e) => setIncludeRigid(e.target.checked)}
                  className="w-4 h-4 accent-[#166534] rounded cursor-pointer"
                />
                <span>Incluir placa rígida</span>
              </label>

              {includeRigid && (
                <>
                  <select
                    value={rigidCode}
                    onChange={(e) => setRigidCode(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#EFF5F0] border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#166534]"
                  >
                    {rigidOptions.map((rig) => (
                      <option key={rig.code} value={rig.code}>
                        {rig.code} · {rig.name} ({rig.nominal_width_m || 1.22}×
                        {rig.nominal_height_m || 2.44} m) — ${rig.base_price.toFixed(2)}/Hoja
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer select-none w-fit">
                    <input
                      type="checkbox"
                      checked={vialReserve20}
                      onChange={(e) => setVialReserve20(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#166534] rounded cursor-pointer"
                    />
                    <span>Reserva +20% (Lámina / Dobleces viales)</span>
                  </label>
                </>
              )}

              {includeRigid && calculation.ok && calculation.rigid && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-[#166534] font-semibold flex flex-wrap justify-between gap-1">
                  <span>
                    {calculation.rigid.piecesPerSheet} pzas/hoja ·{' '}
                    <strong>{calculation.rigid.purchaseSheets} hoja(s)</strong>
                    {vialReserve20 && calculation.rigid.purchaseSheets !== calculation.rigid.netSheets
                      ? ` (${calculation.rigid.netSheets} netas + 20% vial)`
                      : ''}{' '}
                    (eficiencia {calculation.rigid.efficiencyPct.toFixed(1)}%)
                  </span>
                  <span className="font-mono font-bold">
                    $
                    {calculation.rigid.estimatedSubtotal.toLocaleString('es-MX', {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Columna derecha: Tabla compacta sin scroll horizontal y comparativa */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="bg-white rounded-2xl border border-[#E4EAE5] shadow-xs overflow-visible">
            <div className="px-4 sm:px-5 py-3.5 bg-[#F8FAF8] border-b border-[#E4EAE5] rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0F5132]">Desglose por color de vinil</h2>
                <p className="text-[11px] text-slate-500">
                  {activeLayerCount} capa(s) activa(s) · Merma depilado/corte: {weedingWastePct}%
                </p>
              </div>

              {/* Popover selector directo de color en 1 clic */}
              <div className="relative" ref={addMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen((prev) => !prev);
                    setShowCustomAdd(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar color</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                </button>

                {addMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-30 flex flex-col gap-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Elige un color de vinil
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {VINYL_SWATCH_PALETTE.map((swatch) => (
                        <button
                          key={swatch.name}
                          type="button"
                          onClick={() => addLayerWithColor(swatch.name, swatch.hex)}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-xl border border-slate-100 hover:border-[#166534] hover:bg-[#F0FDF4] text-left transition-colors cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-full shrink-0 border ${
                              isLightHex(swatch.hex) ? 'border-slate-300' : 'border-black/15'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="text-[11px] font-semibold text-slate-700 truncate">
                            {swatch.name}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      {!showCustomAdd ? (
                        <button
                          type="button"
                          onClick={() => setShowCustomAdd(true)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 text-[11px] font-bold text-[#166534] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Color personalizado</span>
                        </button>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={customHex}
                              onChange={(e) => setCustomHex(e.target.value)}
                              className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5 shrink-0"
                            />
                            <input
                              type="text"
                              value={customName}
                              onChange={(e) => setCustomName(e.target.value)}
                              placeholder="Nombre del color"
                              className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-[#166534]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => addLayerWithColor(customName, customHex)}
                            className="w-full py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold cursor-pointer"
                          >
                            Agregar color personalizado
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {!calculation.ok && (
              <div className="m-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{calculation.error}</span>
              </div>
            )}

            {/* Tabla compacta que cabe completa sin scroll horizontal */}
            <div className="w-full overflow-x-auto sm:overflow-visible">
              <table className="w-full table-fixed text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                    <th className="py-2 pl-3 pr-1.5 w-[35%]">Color</th>
                    <th className="py-2 px-1 text-center w-[17%]">Modo</th>
                    <th className="py-2 px-1 text-center w-[11%]">%</th>
                    <th className="py-2 px-1.5 text-right w-[17%]">Consumo</th>
                    <th className="py-2 px-1.5 text-right w-[14%]">Subtotal</th>
                    <th className="py-2 pl-1 pr-2.5 text-center w-[6%]" aria-label="Eliminar" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {layers.map((layer, idx) => {
                    const resultLayer = calculation.ok ? calculation.layers[idx] : null;
                    const isEditingThis = editingSwatchLayerId === layer.id;

                    return (
                      <tr key={layer.id} className={layer.enabled ? '' : 'opacity-45 bg-slate-50'}>
                        <td className="py-2 pl-3 pr-1.5">
                          <div className="flex items-center gap-1.5 min-w-0 relative">
                            <input
                              type="checkbox"
                              checked={layer.enabled}
                              onChange={(e) => updateLayer(layer.id, { enabled: e.target.checked })}
                              className="w-3.5 h-3.5 accent-[#166534] shrink-0 cursor-pointer"
                            />
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingSwatchLayerId(isEditingThis ? null : layer.id)
                                }
                                title="Cambiar color"
                                className={`w-5 h-5 rounded-md border shadow-2xs cursor-pointer block transition-transform hover:scale-105 ${
                                  isLightHex(layer.hex) ? 'border-slate-300' : 'border-black/20'
                                }`}
                                style={{ backgroundColor: layer.hex }}
                              />
                              {isEditingThis && (
                                <div
                                  ref={swatchPopoverRef}
                                  className="absolute left-0 top-7 w-52 bg-white rounded-xl border border-slate-200 shadow-xl p-2.5 z-30 flex flex-col gap-2"
                                >
                                  <div className="grid grid-cols-5 gap-1.5">
                                    {VINYL_SWATCH_PALETTE.map((sw) => (
                                      <button
                                        key={sw.name}
                                        type="button"
                                        title={sw.name}
                                        onClick={() => {
                                          updateLayer(layer.id, { name: sw.name, hex: sw.hex });
                                          setEditingSwatchLayerId(null);
                                        }}
                                        className={`w-7 h-7 rounded-lg border cursor-pointer hover:scale-105 transition-transform ${
                                          isLightHex(sw.hex) ? 'border-slate-300' : 'border-black/20'
                                        }`}
                                        style={{ backgroundColor: sw.hex }}
                                      />
                                    ))}
                                  </div>
                                  <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[10px] font-bold text-slate-600">
                                    <span>Personalizado:</span>
                                    <input
                                      type="color"
                                      value={layer.hex}
                                      onChange={(e) =>
                                        updateLayer(layer.id, { hex: e.target.value })
                                      }
                                      className="w-7 h-6 rounded border border-slate-200 cursor-pointer p-0"
                                    />
                                  </label>
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={layer.name}
                                onChange={(e) => updateLayer(layer.id, { name: e.target.value })}
                                className="w-full min-w-0 px-1 py-0.5 bg-transparent border-b border-dashed border-slate-300 focus:border-[#166534] focus:outline-none text-[11px] font-bold text-slate-800 truncate"
                              />
                              {resultLayer?.nestingColumns && resultLayer?.nestingRows && (
                                <span className="block text-[9px] text-slate-400 font-mono leading-tight">
                                  {resultLayer.nestingColumns}×{resultLayer.nestingRows} rollo
                                  {resultLayer.nestingRotated ? ' (90°)' : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-2 px-1 text-center">
                          <select
                            value={layer.mode}
                            onChange={(e) => {
                              const mode = e.target.value as VinylLayerMode;
                              updateLayer(layer.id, {
                                mode,
                                coveragePct:
                                  mode === 'FULL_BACKGROUND'
                                    ? 100
                                    : layer.coveragePct === 100
                                    ? 35
                                    : layer.coveragePct,
                              });
                            }}
                            className="w-full px-1 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-semibold"
                          >
                            <option value="FULL_BACKGROUND">Fondo</option>
                            <option value="COVERAGE_PCT">% Cob.</option>
                          </select>
                        </td>

                        <td className="py-2 px-1 text-center">
                          <input
                            type="number"
                            min="1"
                            max="100"
                            step="0.5"
                            disabled={layer.mode === 'FULL_BACKGROUND'}
                            value={layer.mode === 'FULL_BACKGROUND' ? 100 : layer.coveragePct}
                            onChange={(e) =>
                              updateLayer(layer.id, { coveragePct: Number(e.target.value) })
                            }
                            className="w-full px-1 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono font-bold text-center disabled:opacity-50"
                          />
                        </td>

                        <td className="py-2 px-1.5 text-right font-mono leading-tight whitespace-nowrap">
                          {resultLayer ? (
                            <>
                              <span className="block text-[10px] text-slate-500">
                                {resultLayer.consumedAreaM2.toFixed(2)} m²
                              </span>
                              <span className="block text-[11px] font-bold text-[#166534]">
                                {resultLayer.linearMeters.toFixed(2)} ml
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="py-2 px-1.5 text-right font-mono font-black text-[11px] text-slate-900 whitespace-nowrap">
                          {resultLayer
                            ? `$${resultLayer.estimatedSubtotal.toLocaleString('es-MX', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}`
                            : '—'}
                        </td>

                        <td className="py-2 pl-1 pr-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeLayer(layer.id)}
                            disabled={layers.length === 1}
                            className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer inline-flex items-center justify-center"
                            title="Quitar color"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tarjeta resumen consolidado */}
          <div className="bg-[#0F2418] text-white rounded-3xl p-5 sm:p-6 shadow-md flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] uppercase text-emerald-200/80 font-bold block">
                  Vinil consumido
                </span>
                <span className="text-base sm:text-lg font-mono font-black mt-0.5 block">
                  {calculation.ok ? `${calculation.totalVinylConsumedAreaM2.toFixed(2)} m²` : '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] uppercase text-emerald-200/80 font-bold block">
                  Metros lineales
                </span>
                <span className="text-base sm:text-lg font-mono font-black mt-0.5 block">
                  {calculation.ok ? `${calculation.totalVinylLinearMeters.toFixed(2)} ml` : '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] uppercase text-emerald-200/80 font-bold block">
                  Subtotal vinil
                </span>
                <span className="text-base sm:text-lg font-mono font-black mt-0.5 block">
                  {calculation.ok
                    ? `$${calculation.totalVinylSubtotal.toLocaleString('es-MX', {
                        minimumFractionDigits: 2,
                      })}`
                    : '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#166534]/50 border border-emerald-400/30">
                <span className="text-[10px] uppercase text-emerald-100 font-bold block">
                  Total estimado
                </span>
                <span className="text-base sm:text-lg font-mono font-black text-[#6EE7B7] mt-0.5 block">
                  {calculation.ok
                    ? `$${calculation.grandTotalSubtotal.toLocaleString('es-MX', {
                        minimumFractionDigits: 2,
                      })}`
                    : '—'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs text-emerald-100/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#20C997] shrink-0" />
                Precios base antes de IVA (
                {includeRigid && calculation.ok && calculation.rigid
                  ? `incluye ${calculation.rigid.purchaseSheets} hoja(s) ${calculation.rigid.productCode}`
                  : 'solo vinil de recorte'}
                ).
              </span>

              {onSendToQuote && (
                <button
                  type="button"
                  onClick={handleSendToQuote}
                  disabled={!calculation.ok}
                  className="px-5 py-2.5 rounded-2xl bg-[#20C997] hover:bg-[#1BB486] text-[#0D1F15] text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Enviar al Cotizador v4</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Comparativa automática Recorte vs. Impreso (3+ colores activos) */}
          {printedComparison && (
            <div
              className={`rounded-2xl border p-4 flex items-start gap-3 text-xs leading-relaxed ${
                printedComparison.printedIsCheaper
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  printedComparison.printedIsCheaper
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-[#166534]'
                }`}
              >
                <Lightbulb className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">
                  Tip: con <strong>{printedComparison.activeColorsCount} colores</strong> en vinil de
                  recorte (ECO-010) son{' '}
                  <strong className="font-mono">
                    $
                    {printedComparison.vinylSubtotal.toLocaleString('es-MX', {
                      minimumFractionDigits: 2,
                    })}
                  </strong>
                  ; en <strong>Vinil Impreso Laminado (ECO-012)</strong> ({printedComparison.printedAreaM2.toFixed(2)}{' '}
                  m² × ${printedComparison.printedUnitPrice.toFixed(2)}/m²) serían{' '}
                  <strong className="font-mono">
                    $
                    {printedComparison.printedSubtotal.toLocaleString('es-MX', {
                      minimumFractionDigits: 2,
                    })}
                  </strong>
                  .
                </p>
                <p className="mt-1 text-[11px] opacity-85">
                  {printedComparison.printedIsCheaper
                    ? `Impreso laminado ahorra $${Math.abs(printedComparison.difference).toLocaleString('es-MX', { minimumFractionDigits: 2 })} antes de IVA en este tiraje (sin contar tiempo de depilado).`
                    : `Vinil de recorte resulta $${Math.abs(printedComparison.difference).toLocaleString('es-MX', { minimumFractionDigits: 2 })} más económico antes de IVA en este tiraje.`}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
