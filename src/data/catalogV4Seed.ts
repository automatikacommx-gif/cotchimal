import { CatalogProduct, PriceList } from '../types/catalog';

export const PRICE_LIST_V4: PriceList = {
  version: 4,
  name: 'Tarifario de Impresión v4',
  effective_date: '2026-11-04',
  is_active: true,
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const offsetItem = (
  code: string,
  name: string,
  baseCost: number,
  formatLabel: string,
  extraMeta?: Record<string, any>
): CatalogProduct => {
  const salePrice = round2(baseCost * 1.3);
  return {
    code,
    category: 'offset',
    name,
    billing_unit: 'thousand',
    base_price: salePrice,
    status: 'TARIFARIO',
    metadata: {
      base_cost: baseCost,
      markup_percent: 30,
      sale_price: salePrice,
      format_label: formatLabel,
      ...extraMeta,
    },
  };
};

export const CATALOG_V4_SEED: CatalogProduct[] = [
  // ---------------------------------------------------------------------------
  // ECOSOLVENTE (m² / ml)
  // ---------------------------------------------------------------------------
  { code: 'ECO-001', category: 'ecosolvente', name: 'Lona gran formato', billing_unit: 'm2', base_price: 70, status: 'TARIFARIO' },
  { code: 'ECO-002', category: 'ecosolvente', name: 'Lona alta resolución', billing_unit: 'm2', base_price: 95, status: 'TARIFARIO' },
  { code: 'ECO-003', category: 'ecosolvente', name: 'Vinil impreso alta res', billing_unit: 'm2', base_price: 160, status: 'TARIFARIO' },
  { code: 'ECO-004', category: 'ecosolvente', name: 'Vinil microperforado', billing_unit: 'm2', base_price: 260, status: 'TARIFARIO' },
  { code: 'ECO-005', category: 'ecosolvente', name: 'Vinil transparente', billing_unit: 'm2', base_price: 220, status: 'TARIFARIO' },
  { code: 'ECO-006', category: 'ecosolvente', name: 'Lona mesh', billing_unit: 'm2', base_price: 140, status: 'TARIFARIO' },
  { code: 'ECO-007', category: 'ecosolvente', name: 'Lona backlight 13 oz', billing_unit: 'm2', base_price: 140, status: 'TARIFARIO' },
  { code: 'ECO-008', category: 'ecosolvente', name: 'Lona backlight 18 oz', billing_unit: 'm2', base_price: 180, status: 'TARIFARIO' },
  { code: 'ECO-009', category: 'ecosolvente', name: 'Laminado', billing_unit: 'm2', base_price: 70, status: 'TARIFARIO', metadata: { finish_tag: 'laminado' } },
  {
    code: 'ECO-010',
    category: 'ecosolvente',
    name: 'Vinil Avery recorte + depilado + transfer',
    billing_unit: 'ml',
    base_price: 450,
    status: 'TARIFARIO',
    nominal_width_m: 1.22,
    metadata: { roll_width_m: 1.22, includes: ['corte', 'depilado', 'transfer'] },
  },
  { code: 'ECO-011', category: 'ecosolvente', name: 'Vinil Avery fondo gris', billing_unit: 'm2', base_price: 220, status: 'TARIFARIO' },
  {
    code: 'ECO-012',
    category: 'ecosolvente',
    name: 'Vinil Avery fondo gris laminado',
    billing_unit: 'm2',
    base_price: 290,
    status: 'TARIFARIO',
    metadata: { includes: ['laminado'] },
  },
  {
    code: 'ECO-013',
    category: 'ecosolvente',
    name: 'Vinil impreso + laminado + corte a registro + transfer',
    billing_unit: 'm2',
    base_price: 380,
    status: 'TARIFARIO',
    metadata: { includes: ['laminado', 'corte', 'transfer'] },
  },

  // ---------------------------------------------------------------------------
  // UV (m²)
  // ---------------------------------------------------------------------------
  { code: 'UV-001', category: 'uv', name: 'Lona UV', billing_unit: 'm2', base_price: 150, status: 'TARIFARIO' },
  { code: 'UV-002', category: 'uv', name: 'Vinil UV', billing_unit: 'm2', base_price: 220, status: 'TARIFARIO' },
  { code: 'UV-003', category: 'uv', name: 'Vinil transparente UV', billing_unit: 'm2', base_price: 260, status: 'TARIFARIO' },
  { code: 'UV-004', category: 'uv', name: 'Vinil textil UV', billing_unit: 'm2', base_price: 150, status: 'PROPUESTO' },
  { code: 'UV-005', category: 'uv', name: 'Avery fondo gris UV', billing_unit: 'm2', base_price: 240, status: 'TARIFARIO' },
  {
    code: 'UV-006',
    category: 'uv',
    name: 'Avery fondo gris UV laminado',
    billing_unit: 'm2',
    base_price: 310,
    status: 'TARIFARIO',
    metadata: { includes: ['laminado'] },
  },
  {
    code: 'UV-007',
    category: 'uv',
    name: 'Avery fondo gris UV laminado + corte + transfer',
    billing_unit: 'm2',
    base_price: 460,
    status: 'TARIFARIO',
    metadata: { includes: ['laminado', 'corte', 'transfer'] },
  },
  {
    code: 'UV-008',
    category: 'uv',
    name: 'Vinil UV laminado + corte + transfer',
    billing_unit: 'm2',
    base_price: 440,
    status: 'TARIFARIO',
    metadata: { includes: ['laminado', 'corte', 'transfer'] },
  },
  { code: 'UV-009', category: 'uv', name: 'Fondeo blanco transparente', billing_unit: 'm2', base_price: 210, status: 'TARIFARIO' },
  { code: 'UV-010', category: 'uv', name: 'Fondeo blanco plasta', billing_unit: 'm2', base_price: 300, status: 'TARIFARIO' },
  { code: 'UV-011', category: 'uv', name: 'Barniz registro', billing_unit: 'm2', base_price: 280, status: 'TARIFARIO', metadata: { finish_tag: 'barniz' } },
  { code: 'UV-012', category: 'uv', name: 'Barniz plasta', billing_unit: 'm2', base_price: 280, status: 'TARIFARIO', metadata: { finish_tag: 'barniz' } },

  // ---------------------------------------------------------------------------
  // DTF / TPU / ESPECIALES
  // ---------------------------------------------------------------------------
  {
    code: 'DTF-001',
    category: 'dtf_tpu_especiales',
    name: 'DTF textil',
    billing_unit: 'ml',
    base_price: 250,
    status: 'TARIFARIO',
    nominal_width_m: 0.58,
    metadata: { roll_width_m: 0.58 },
  },
  {
    code: 'DTF-002',
    category: 'dtf_tpu_especiales',
    name: 'DTF UV (hoja doble carta)',
    billing_unit: 'sheet',
    base_price: 175,
    status: 'TARIFARIO',
    nominal_width_m: 0.2794,
    nominal_height_m: 0.4318,
    metadata: { format_label: 'Doble carta' },
  },
  {
    code: 'TPU-001',
    category: 'dtf_tpu_especiales',
    name: 'TPU UV (hoja doble carta)',
    billing_unit: 'sheet',
    base_price: 260,
    status: 'TARIFARIO',
    nominal_width_m: 0.2794,
    nominal_height_m: 0.4318,
    metadata: { format_label: 'Doble carta' },
  },
  { code: 'ELEC-001', category: 'dtf_tpu_especiales', name: 'Electrostático', billing_unit: 'm2', base_price: 240, status: 'TARIFARIO' },
  {
    code: 'IMAN-001',
    category: 'dtf_tpu_especiales',
    name: 'Vinil imantado',
    billing_unit: 'ml',
    base_price: 80,
    status: 'TARIFARIO',
    nominal_width_m: 0.58,
    metadata: { roll_width_m: 0.58 },
  },

  // ---------------------------------------------------------------------------
  // RÍGIDOS POR HOJA
  // ---------------------------------------------------------------------------
  { code: 'RIG-001', category: 'rigidos', name: 'Coroplast 4mm UV', billing_unit: 'sheet', base_price: 650, status: 'TARIFARIO', nominal_width_m: 1.22, nominal_height_m: 2.44 },
  { code: 'RIG-002', category: 'rigidos', name: 'PVC 3mm UV', billing_unit: 'sheet', base_price: 840, status: 'TARIFARIO', nominal_width_m: 1.22, nominal_height_m: 2.44 },
  { code: 'RIG-003', category: 'rigidos', name: 'PVC 6mm UV', billing_unit: 'sheet', base_price: 950, status: 'TARIFARIO', nominal_width_m: 1.22, nominal_height_m: 2.44 },
  { code: 'RIG-004', category: 'rigidos', name: 'Estireno 20pt', billing_unit: 'sheet', base_price: 450, status: 'PROPUESTO', nominal_width_m: 1.2, nominal_height_m: 1.5 },
  { code: 'RIG-005', category: 'rigidos', name: 'Estireno 30pt', billing_unit: 'sheet', base_price: 550, status: 'PROPUESTO', nominal_width_m: 1.2, nominal_height_m: 1.5 },
  { code: 'RIG-006', category: 'rigidos', name: 'Estireno 40pt', billing_unit: 'sheet', base_price: 650, status: 'PROPUESTO', nominal_width_m: 1.2, nominal_height_m: 1.5 },
  {
    code: 'RIG-007',
    category: 'rigidos',
    name: 'Coroplast 4mm vinil laminado',
    billing_unit: 'sheet',
    base_price: 1250,
    status: 'TARIFARIO',
    nominal_width_m: 1.22,
    nominal_height_m: 2.44,
    metadata: { includes: ['vinil', 'laminado'] },
  },
  {
    code: 'RIG-008',
    category: 'rigidos',
    name: 'PVC 3mm vinil laminado',
    billing_unit: 'sheet',
    base_price: 1450,
    status: 'TARIFARIO',
    nominal_width_m: 1.22,
    nominal_height_m: 2.44,
    metadata: { includes: ['vinil', 'laminado'] },
  },
  {
    code: 'RIG-009',
    category: 'rigidos',
    name: 'PVC 6mm vinil laminado',
    billing_unit: 'sheet',
    base_price: 1600,
    status: 'TARIFARIO',
    nominal_width_m: 1.22,
    nominal_height_m: 2.44,
    metadata: { includes: ['vinil', 'laminado'] },
  },

  // ---------------------------------------------------------------------------
  // DIGITAL LÁSER (hoja)
  // ---------------------------------------------------------------------------
  { code: 'DIG-001', category: 'digital_laser', name: 'Bond Carta', billing_unit: 'sheet', base_price: 4, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-002', category: 'digital_laser', name: 'Couché 150g Carta', billing_unit: 'sheet', base_price: 5, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-003', category: 'digital_laser', name: 'Couché 200/300g Carta', billing_unit: 'sheet', base_price: 6, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-004', category: 'digital_laser', name: 'Adhesivo couché Carta', billing_unit: 'sheet', base_price: 6, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-005', category: 'digital_laser', name: 'Opalina 125g Carta', billing_unit: 'sheet', base_price: 5, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-006', category: 'digital_laser', name: 'Cartulina opalina 225g Carta', billing_unit: 'sheet', base_price: 6, status: 'TARIFARIO', metadata: { format_label: 'Carta' } },
  { code: 'DIG-007', category: 'digital_laser', name: 'Bond 90g 12x18', billing_unit: 'sheet', base_price: 9, status: 'TARIFARIO', metadata: { format_label: '12x18' } },
  { code: 'DIG-008', category: 'digital_laser', name: 'Couché 200g 12x18', billing_unit: 'sheet', base_price: 10, status: 'TARIFARIO', metadata: { format_label: '12x18' } },
  { code: 'DIG-009', category: 'digital_laser', name: 'Adhesivo couché 12x18', billing_unit: 'sheet', base_price: 10, status: 'TARIFARIO', metadata: { format_label: '12x18' } },
  { code: 'DIG-010', category: 'digital_laser', name: 'Couché 300g 12x18', billing_unit: 'sheet', base_price: 12, status: 'TARIFARIO', metadata: { format_label: '12x18' } },

  // ---------------------------------------------------------------------------
  // ACABADOS
  // ---------------------------------------------------------------------------
  { code: 'ACA-001', category: 'acabados', name: 'Plastificado carta', billing_unit: 'sheet', base_price: 3, status: 'TARIFARIO', metadata: { finish_tag: 'plastificado', format_label: 'Carta' } },
  { code: 'ACA-002', category: 'acabados', name: 'Plastificado 12x18', billing_unit: 'sheet', base_price: 6, status: 'TARIFARIO', metadata: { finish_tag: 'plastificado', format_label: '12x18' } },
  { code: 'ACA-003', category: 'acabados', name: 'Laminado 12x18', billing_unit: 'sheet', base_price: 9, status: 'TARIFARIO', metadata: { finish_tag: 'laminado', format_label: '12x18' } },
  { code: 'ACA-004', category: 'acabados', name: 'Corte a registro 12x18', billing_unit: 'sheet', base_price: 35, status: 'TARIFARIO', metadata: { finish_tag: 'corte', format_label: '12x18' } },
  { code: 'ACA-005', category: 'acabados', name: 'Suaje detalle 29x38', billing_unit: 'sheet', base_price: 40, status: 'TARIFARIO', metadata: { finish_tag: 'suaje', format_label: '29x38' } },
  { code: 'ACA-006', category: 'acabados', name: 'Laminado vinil', billing_unit: 'm2', base_price: 70, status: 'TARIFARIO', metadata: { finish_tag: 'laminado' } },
  { code: 'ACA-007', category: 'acabados', name: 'Corte a registro gran formato', billing_unit: 'm2', base_price: 150, status: 'TARIFARIO', metadata: { finish_tag: 'corte' } },

  // ---------------------------------------------------------------------------
  // OFFSET POR MILLAR (Tabla 3.9 - Tarifario v4 - 24 partidas, venta = base * 1.30)
  // ---------------------------------------------------------------------------
  offsetItem('OFF-001', 'Tarjeta sencilla 4x1', 130, 'Estándar'),
  offsetItem('OFF-002', 'Tarjeta doble 4x1', 260, 'Estándar'),
  offsetItem('OFF-003', 'Postal 4x1', 390, '8.8 x 15 cm'),
  offsetItem('OFF-004', 'Regla 4x1', 260, '15 cm'),
  offsetItem('OFF-005', 'Regla 4x1', 580, '30 cm'),
  offsetItem('OFF-006', 'Separador 4x1', 260, '5 x 16 cm'),
  offsetItem('OFF-007', 'Tarjeta 4x4 laminada', 200, 'Estándar'),
  offsetItem('OFF-008', 'Tarjeta doble 4x4 mate', 400, 'Estándar'),
  offsetItem('OFF-009', 'Tarjeta 4x4 barniz a registro', 350, 'Estándar'),
  offsetItem('OFF-010', 'Tarjeta 4x4 hot stamping', 950, 'Oro/tornasol'),
  offsetItem('OFF-011', 'Postal 4x4', 600, '5 x 18 cm'),
  offsetItem('OFF-012', 'Regla 4x4 laminada mate', 430, '17 x 5 cm'),
  offsetItem('OFF-013', 'Volante 4x1 · 1/4 de carta · Couché 150g', 200, '1/4 de carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x1 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-014', 'Volante 4x1 · 1/2 carta · Couché 150g', 300, '1/2 carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x1 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-015', 'Volante 4x1 · Carta · Couché 150g', 600, 'Carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x1 tamaño Carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-016', 'Volante 4x1 · Oficio · Couché 150g', 945, 'Oficio', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x1 tamaño Oficio impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-017', 'Volante 4x1 · Doble carta · Couché 150g', 1200, 'Doble carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x1 tamaño Doble carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-018', 'Volante 4x4 · 1/4 de carta · Couché 150g', 400, '1/4 de carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x4 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-019', 'Volante 4x4 · 1/2 carta · Couché 150g', 600, '1/2 carta', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x4 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-020', 'Tríptico 4x4', 900, 'Carta'),
  offsetItem('OFF-021', 'Volante 4x4 · Oficio · Couché 150g', 1800, 'Oficio', {
    paper_base: 'Couché 150g',
    description: 'Volante offset 4x4 tamaño Oficio impreso en Couché 150g (margen 30% incluido).',
  }),
  offsetItem('OFF-022', 'Póster 4x0', 2600, '60 x 42 cm'),
  offsetItem('OFF-023', 'Póster 4x0', 4900, '60 x 90 cm'),
  offsetItem('OFF-024', 'Póster 4x0', 5850, '70 x 95 cm'),

  // ---------------------------------------------------------------------------
  // ESTRUCTURAS Y EVENTOS (Fase 2B - status PROPUESTO)
  // ---------------------------------------------------------------------------
  {
    code: 'EST-001',
    category: 'estructuras',
    name: 'Banner Araña 60×160 cm (Estructura + Gráfica lona/vinil)',
    billing_unit: 'piece',
    base_price: 450,
    status: 'PROPUESTO',
    nominal_width_m: 0.6,
    nominal_height_m: 1.6,
    metadata: { package_type: 'COMPLETE', structure_only_price: 250, graphic_included: true },
  },
  {
    code: 'EST-002',
    category: 'estructuras',
    name: 'Banner Araña 80×180 cm (Estructura + Gráfica)',
    billing_unit: 'piece',
    base_price: 550,
    status: 'PROPUESTO',
    nominal_width_m: 0.8,
    nominal_height_m: 1.8,
    metadata: { package_type: 'COMPLETE', structure_only_price: 320, graphic_included: true },
  },
  {
    code: 'EST-003',
    category: 'estructuras',
    name: 'Roll Up Estándar 85×200 cm (Aluminio + Gráfica + Funda)',
    billing_unit: 'piece',
    base_price: 1150,
    status: 'PROPUESTO',
    nominal_width_m: 0.85,
    nominal_height_m: 2.0,
    metadata: { package_type: 'COMPLETE', structure_only_price: 750, graphic_included: true },
  },
  {
    code: 'EST-004',
    category: 'estructuras',
    name: 'Bandera Publicitaria / Pluma 3 m (Asta + Base + Impresión sublimada)',
    billing_unit: 'piece',
    base_price: 1850,
    status: 'PROPUESTO',
    nominal_height_m: 3.0,
    metadata: { package_type: 'COMPLETE', structure_only_price: 1100, graphic_included: true },
  },
  {
    code: 'EST-005',
    category: 'estructuras',
    name: 'Muro Publicitario / Backwall 2.40×2.40 m (Estructura + Gráfica)',
    billing_unit: 'piece',
    base_price: 4800,
    status: 'PROPUESTO',
    nominal_width_m: 2.4,
    nominal_height_m: 2.4,
    metadata: { package_type: 'COMPLETE', structure_only_price: 2800, graphic_included: true },
  },
  {
    code: 'EST-006',
    category: 'estructuras',
    name: 'Carpa Publicitaria 3×3 m (Estructura reforzada + Toldo impreso)',
    billing_unit: 'piece',
    base_price: 6500,
    status: 'PROPUESTO',
    nominal_width_m: 3.0,
    nominal_height_m: 3.0,
    metadata: { package_type: 'COMPLETE', structure_only_price: 3500, graphic_included: true },
  },

  // ---------------------------------------------------------------------------
  // PLAYERAS / UNIFORMES (Fase 2B - status PROPUESTO)
  // ---------------------------------------------------------------------------
  {
    code: 'PLA-001',
    category: 'playeras',
    name: 'Playera Algodón Cuello Redondo (Yazbek/similar)',
    billing_unit: 'piece',
    base_price: 135,
    status: 'PROPUESTO',
    metadata: { size_pricing: true, eeg_surcharge: 25, sizes: ['CH', 'M', 'G', 'EG', 'EEG'] },
  },
  {
    code: 'PLA-002',
    category: 'playeras',
    name: 'Playera Dry-Fit Deportiva',
    billing_unit: 'piece',
    base_price: 155,
    status: 'PROPUESTO',
    metadata: { size_pricing: true, eeg_surcharge: 30, sizes: ['CH', 'M', 'G', 'EG', 'EEG'] },
  },
  {
    code: 'PLA-003',
    category: 'playeras',
    name: 'Playera Tipo Polo Piqué',
    billing_unit: 'piece',
    base_price: 245,
    status: 'PROPUESTO',
    metadata: { size_pricing: true, eeg_surcharge: 35, sizes: ['CH', 'M', 'G', 'EG', 'EEG'] },
  },

  // ---------------------------------------------------------------------------
  // PROMOCIONALES (Fase 2B - status PROPUESTO)
  // ---------------------------------------------------------------------------
  { code: 'PRO-001', category: 'promocionales', name: 'Taza Blanca 11 oz Sublimada', billing_unit: 'piece', base_price: 65, status: 'PROPUESTO' },
  { code: 'PRO-002', category: 'promocionales', name: 'Termo Metálico 20 oz (Grabado láser o DTF UV)', billing_unit: 'piece', base_price: 220, status: 'PROPUESTO' },
  { code: 'PRO-003', category: 'promocionales', name: 'Gorra Trucker / Gabardina Personalizada', billing_unit: 'piece', base_price: 120, status: 'PROPUESTO' },
  { code: 'PRO-004', category: 'promocionales', name: 'Lanyard / Porta gafete Sublimado 2 cm', billing_unit: 'piece', base_price: 35, status: 'PROPUESTO' },
  { code: 'PRO-005', category: 'promocionales', name: 'Pulsera Tyvek / Tela Impresa', billing_unit: 'piece', base_price: 12, status: 'PROPUESTO' },
  { code: 'PRO-006', category: 'promocionales', name: 'Pluma Promocional Impresa', billing_unit: 'piece', base_price: 18, status: 'PROPUESTO' },

  // ---------------------------------------------------------------------------
  // METALES Y SEÑALÉTICA VIAL (Paso 3)
  // ---------------------------------------------------------------------------
  {
    code: 'MET-001',
    category: 'metales_vial',
    name: 'Lámina galvanizada calibre 18 (hoja 1.22×2.44 m)',
    billing_unit: 'sheet',
    base_price: 1509,
    status: 'TARIFARIO',
    nominal_width_m: 1.22,
    nominal_height_m: 2.44,
    metadata: { format_label: '1.22×2.44 m', vial: true },
  },
  {
    code: 'MET-002',
    category: 'metales_vial',
    name: 'Poste 3×3" calibre 14 (tramo 6 m)',
    billing_unit: 'piece',
    base_price: 852,
    status: 'TARIFARIO',
    nominal_height_m: 6.0,
    metadata: { format_label: 'Tramo 6 m', vial: true },
  },
  {
    code: 'MET-003',
    category: 'metales_vial',
    name: 'PTR zintro 2×2" (tramo 6 m)',
    billing_unit: 'piece',
    base_price: 450,
    status: 'TARIFARIO',
    nominal_height_m: 6.0,
    metadata: { format_label: 'Tramo 6 m', vial: true },
  },
  {
    code: 'MET-004',
    category: 'metales_vial',
    name: 'Tubular 1×1" (tramo 6 m)',
    billing_unit: 'piece',
    base_price: 220,
    status: 'TARIFARIO',
    nominal_height_m: 6.0,
    metadata: { format_label: 'Tramo 6 m', vial: true },
  },
];

export const CATEGORY_LABELS: Record<string, string> = {
  ecosolvente: 'Ecosolvente (m² / ml)',
  uv: 'Impresión UV (m²)',
  dtf_tpu_especiales: 'DTF / TPU / Especiales',
  rigidos: 'Rígidos (por hoja)',
  metales_vial: 'Metales / Señalética Vial',
  digital_laser: 'Digital Láser (hoja)',
  acabados: 'Acabados',
  offset: 'Offset (por millar)',
  estructuras: 'Estructuras y Eventos',
  playeras: 'Playeras / Uniformes',
  promocionales: 'Promocionales',
};
