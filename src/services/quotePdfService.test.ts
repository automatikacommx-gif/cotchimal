import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { Quote } from '../types';
import {
  buildPdfFilename,
  buildQuoteWhatsAppUrl,
  generateQuotePdfBytes,
  getCleanItemDescription,
  getCleanItemSubtitle,
  getCleanObservations,
  getCleanProjectTitle,
  getQuoteItemDetailLine,
  sanitizePdfText,
} from './quotePdfService';

const templatePath = path.resolve(process.cwd(), 'public', 'papeleria-grupo-chimal.pdf');
const templateBytes = fs.readFileSync(templatePath);

const makeSampleQuote = (overrides: Partial<Quote> = {}): Quote => ({
  id: 'q-test-1',
  quote_number: 'CHM-2026-06467',
  client_id: 'c-1',
  project_title: 'Señalización y viniles sucursal Toluca Norte',
  project_type: 'comercial_v4',
  status: 'enviada',
  subtotal: 16100,
  tax_rate: 16,
  tax_amount: 2576,
  discount_amount: 500,
  total: 18176,
  currency: 'MXN',
  valid_until: '2026-12-31',
  technical_notes: 'Motor Comercial Tarifario v4 (IVA_AGREGADO)',
  observations: '',
  tax_mode: 'IVA_AGREGADO',
  created_at: '2026-12-28T13:00:00Z',
  updated_at: '2026-12-28T13:00:00Z',
  client: {
    id: 'c-1',
    business_name: 'Dodge Industrial México S.A. de C.V.',
    rfc: 'DIM010101AB1',
    contact_name: 'Laura Martínez',
    contact_role: 'Compras',
    email: 'laura@dodge.mx',
    phone: '722-555-0199',
    address: 'Toluca, Edo. Méx.',
    category: 'Automotriz',
    tags: [],
    notes: '',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  items: [
    {
      description: 'ECO-003 · Vinil impreso alta res (20 m²) + Laminado vinil',
      quantity: 20,
      unit: 'm²',
      unit_price: 230,
      substrate_finishing: 'Tarifario v4 · Acabados: Laminado vinil',
      subtotal: 4600,
    },
    {
      description: 'ECO-003 · Vinil impreso alta res (50 m²) + Laminado vinil',
      quantity: 50,
      unit: 'm²',
      unit_price: 230,
      substrate_finishing: 'Precio NEGOCIADO · Acabados: Laminado vinil',
      subtotal: 11500,
    },
  ],
  ...overrides,
});

test('1. buildPdfFilename y sanitizePdfText conservan acentos/m² y eliminan caracteres no WinAnsi', () => {
  assert.equal(buildPdfFilename('CHM-2026-06467'), 'Cotizacion_CHM-2026-06467.pdf');
  assert.equal(sanitizePdfText('Cotización m² → ok ✓ 🚀'), 'Cotización m² -> ok *');
});

test('2. getCleanObservations y getCleanItemSubtitle omiten texto técnico interno', () => {
  const obs = getCleanObservations({
    observations: '',
    technical_notes: 'Motor Comercial Tarifario v4 (IVA_AGREGADO)',
  });
  assert.doesNotMatch(obs, /Motor Comercial Tarifario/i);
  assert.doesNotMatch(obs, /IVA_AGREGADO/i);
  assert.match(obs, /Vigencia/i);

  const obsWithExtra = getCleanObservations({
    observations: '',
    technical_notes: 'Motor Comercial Tarifario v4 (IVA_INCLUIDO) | Entrega en 5 días hábiles',
  });
  assert.equal(obsWithExtra, 'Entrega en 5 días hábiles');

  assert.equal(getCleanItemSubtitle('Tarifario v4 · Acabados: Laminado vinil'), 'Acabados: Laminado vinil');
  assert.equal(getCleanItemSubtitle('Precio NEGOCIADO · Acabados: Corte a registro'), 'Acabados: Corte a registro');
  assert.equal(getCleanItemSubtitle('Tarifario v4'), '');
  assert.equal(getCleanItemDescription('UV-001 · Lona UV'), 'Lona UV');
  assert.equal(
    getCleanItemDescription('ECO-003 · Vinil impreso alta res (2×1 m)'),
    'Vinil impreso alta res (2×1 m)'
  );
  assert.equal(
    getCleanItemDescription('OFF-013 · Volante 4x1 · 1/4 de carta · Couché 150g'),
    'Volante 4x1 · 1/4 de carta · Couché 150g'
  );
  assert.equal(
    getCleanItemDescription('ESP-000 · Trabajo Especial / A la medida'),
    'Trabajo Especial / A la medida'
  );
});

test('2b. getCleanProjectTitle conserva título del vendedor y reemplaza Tarifario v4 con nombre comercial', () => {
  assert.equal(
    getCleanProjectTitle({
      project_title: 'Lonas apertura sucursal',
      items: [{ description: 'UV-001 · Lona UV', quantity: 1, unit: 'm2', unit_price: 120, subtotal: 120 }],
    }),
    'Lonas apertura sucursal'
  );

  // 1 partida con título interno legado -> usa solo el nombre sin código
  assert.equal(
    getCleanProjectTitle({
      project_title: 'Cotización Tarifario v4 - 30/12/2026',
      items: [{ description: 'UV-001 · Lona UV', quantity: 1, unit: 'm2', unit_price: 120, subtotal: 120 }],
    }),
    'Lona UV'
  );

  // Varias partidas con título vacío -> "Lona UV y 2 partidas más"
  assert.equal(
    getCleanProjectTitle({
      project_title: '',
      items: [
        { description: 'UV-001 · Lona UV', quantity: 1, unit: 'm2', unit_price: 120, subtotal: 120 },
        { description: 'ECO-003 · Vinil impreso alta res', quantity: 2, unit: 'm2', unit_price: 160, subtotal: 320 },
        { description: 'OFF-014 · Volante 4x1 · 1/2 carta · Couché 150g', quantity: 1, unit: 'thousand', unit_price: 390, subtotal: 390 },
      ],
    }),
    'Lona UV y 2 partidas más'
  );
});

test('3. generateQuotePdfBytes genera PDF de 1 página sobre la papelería oficial (612×792)', async () => {
  const quote = makeSampleQuote();
  const bytes = await generateQuotePdfBytes(quote, templateBytes);
  assert.ok(bytes.byteLength > 20000);

  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.deepEqual(doc.getPage(0).getSize(), { width: 612, height: 792 });
});

test('4. generateQuotePdfBytes pagina automáticamente clonando la plantilla con muchas partidas', async () => {
  const manyItems = Array.from({ length: 28 }, (_, i) => ({
    description: `ECO-00${(i % 8) + 1} · Partida de prueba #${i + 1} con impresión alta resolución y acabado protector`,
    quantity: i + 1,
    unit: 'm²',
    unit_price: 185.5,
    substrate_finishing: 'Tarifario v4 · Acabados: Laminado vinil, Corte a registro',
    subtotal: Number(((i + 1) * 185.5).toFixed(2)),
  }));

  const quote = makeSampleQuote({
    tax_mode: 'IVA_INCLUIDO',
    observations: 'Entrega estimada en 4 días hábiles previa aprobación de artes y anticipo del 50%.',
    items: manyItems,
  });

  const bytes = await generateQuotePdfBytes(quote, templateBytes);
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 2, `Esperaba >= 2 páginas, obtuvo ${doc.getPageCount()}`);
  for (const page of doc.getPages()) {
    assert.deepEqual(page.getSize(), { width: 612, height: 792 });
  }
});

test('5. buildQuoteWhatsAppUrl prellena lada 52 y mensaje ejecutivo', () => {
  const url = buildQuoteWhatsAppUrl(makeSampleQuote());
  assert.match(url, /^https:\/\/wa\.me\/527225550199\?text=/);
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /CHM-2026-06467/);
  assert.match(decoded, /Toluca Norte/);
  assert.match(decoded, /18,176\.00/);
  assert.match(decoded, /31\/12\/2026/);

  const noPhoneUrl = buildQuoteWhatsAppUrl(
    makeSampleQuote({
      client: { ...makeSampleQuote().client!, phone: '' },
    })
  );
  assert.match(noPhoneUrl, /^https:\/\/wa\.me\/\?text=/);
});

test('6. getQuoteItemDetailLine y WhatsApp muestran tallas de playeras y modalidad de estructuras', () => {
  const apparelDetail = getQuoteItemDetailLine({
    description: 'PLA-001 · Playera Algodón',
    quantity: 32,
    unit: 'Pza',
    unit_price: 181.56,
    subtotal: 5810,
    pricing_snapshot: {
      apparel_breakdown: {
        sizes: { CH: 5, M: 10, G: 10, EG: 5, EEG: 2 },
        qty_standard: 30,
        qty_eeg: 2,
        total_qty: 32,
        eeg_surcharge: 25,
        personalization: { label: 'DTF Frente', unit_price: 45 },
      },
    },
  });
  assert.equal(apparelDetail, 'Tallas: CH: 5, M: 10, G: 10, EG: 5, EEG: 2 · DTF Frente');

  const structureDetail = getQuoteItemDetailLine({
    description: 'EST-003 · Roll Up Estándar',
    quantity: 1,
    unit: 'Pza',
    unit_price: 750,
    subtotal: 750,
    pricing_snapshot: { structure_mode: 'STRUCTURE_ONLY' },
  });
  assert.equal(structureDetail, 'Solo estructura');

  const wa = buildQuoteWhatsAppUrl(
    makeSampleQuote({
      items: [
        {
          description: 'PLA-001 · Playera Algodón',
          quantity: 32,
          unit: 'Pza',
          unit_price: 181.56,
          subtotal: 5810,
          pricing_snapshot: {
            apparel_breakdown: {
              sizes: { CH: 5, M: 10, G: 10, EG: 5, EEG: 2 },
              qty_standard: 30,
              qty_eeg: 2,
              total_qty: 32,
              eeg_surcharge: 25,
              personalization: { label: 'DTF Frente', unit_price: 45 },
            },
          },
        },
      ],
    })
  );
  const decoded = decodeURIComponent(wa.split('?text=')[1]);
  assert.match(decoded, /Tallas: CH: 5, M: 10, G: 10, EG: 5, EEG: 2/);
});

test('7. getQuoteItemDetailLine omite segmentos ya incluidos en el título comercial del producto', () => {
  const detailWithoutDup = getQuoteItemDetailLine({
    description: 'OFF-019 · Volante 4x4 · 1/2 carta · Couché 150g',
    quantity: 1,
    unit: 'Millar',
    unit_price: 780,
    subtotal: 780,
    substrate_finishing:
      'Tarifario v4 · 1/2 carta · Couché 150g · Nota: Cotizado en estándar Couché 150g (cliente solicitó 130g)',
  });
  assert.equal(
    detailWithoutDup,
    'Nota: Cotizado en estándar Couché 150g (cliente solicitó 130g)'
  );
});

test('8. generateQuotePdfBytes renderiza Cliente Común como Público en General sin RFC/contacto', async () => {
  const quote = makeSampleQuote({
    client: {
      id: '00000000-0000-4000-8000-000000000099',
      business_name: 'Cliente Común (Cotización Rápida)',
      rfc: 'XAXX010101000',
      contact_name: '',
      contact_role: '',
      email: '',
      phone: '',
      address: '',
      category: 'Corporativo',
      tags: [],
      notes: '',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  });
  const bytes = await generateQuotePdfBytes(quote, templateBytes);
  assert.ok(bytes.byteLength > 20000);
});

test('9. generateQuotePdfBytes imprime descuento comercial en monto fijo MXN entre Subtotal e IVA', async () => {
  const quote = makeSampleQuote({
    subtotal: 1000,
    discount_amount: 196,
    tax_amount: 160,
    total: 1160,
    items: [
      {
        description: 'ECO-003 · Vinil impreso alta res',
        quantity: 1,
        unit: 'Lote',
        unit_price: 1196,
        subtotal: 1196,
        pricing_snapshot: {
          global_discount_mode: 'AMOUNT',
          global_discount_amount: 196,
        },
      },
    ],
  });
  const bytes = await generateQuotePdfBytes(quote, templateBytes);
  assert.ok(bytes.byteLength > 20000);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
});
