-- ============================================================================
-- MIGRACIÓN: 20261230_complete_tarifario_v4.sql
-- Cobertura completa de Impresión Digital (Carta y 12×18"), Acabados Digitales
-- y Offset por millar (+30% sobre costo base en metadata.base_cost).
-- Idempotente: Seguro para ejecutarse múltiples veces en Supabase SQL Editor.
-- NO modifica ni elimina Gran Formato, Rígidos, DTF/TPU, Estructuras,
-- Playeras ni Promocionales.
-- Nota de esquema:
--   * catalog_products.billing_unit CHECK IN ('m2','ml','sheet','piece','thousand','lot')
--     Se conserva 'sheet' (Hoja/Pieza unitaria) en DIG-001..010 y ACA-001..005
--     para compatibilidad con el cotizador y filtros de acabados, y 'thousand'
--     (Millar) en OFF-001..024.
--   * catalog_products no tiene columna de costo; el costo base de Offset se
--     conserva en metadata.base_cost junto con markup_percent=30 y sale_price.
-- ============================================================================

BEGIN;

-- Garantizar que exista el encabezado de Tarifario v4 (sin sobrescribir si ya existe)
INSERT INTO public.price_lists (version, name, effective_date, is_active)
VALUES (4, 'Tarifario de Impresión v4', '2026-11-04', true)
ON CONFLICT (version) DO NOTHING;

WITH v4 AS (
    SELECT id AS price_list_id
    FROM public.price_lists
    WHERE version = 4
    LIMIT 1
)
INSERT INTO public.catalog_products (
    price_list_id,
    code,
    category,
    name,
    billing_unit,
    base_price,
    status,
    nominal_width_m,
    nominal_height_m,
    metadata,
    is_active
)
SELECT
    v4.price_list_id,
    p.code,
    p.category,
    p.name,
    p.billing_unit,
    p.base_price,
    p.status,
    p.nominal_width_m,
    p.nominal_height_m,
    p.metadata,
    true
FROM v4,
(VALUES
    -- ========================================================================
    -- A) IMPRESIÓN DIGITAL LÁSER (DIG-001..DIG-010) — Carta y 12×18"
    -- ========================================================================
    ('DIG-001', 'digital_laser', 'Bond Carta',                   'sheet',  4.00::NUMERIC, 'TARIFARIO', NULL::NUMERIC, NULL::NUMERIC, '{"format_label":"Carta"}'::jsonb),
    ('DIG-002', 'digital_laser', 'Couché 150g Carta',            'sheet',  5.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"Carta"}'::jsonb),
    ('DIG-003', 'digital_laser', 'Couché 200/300g Carta',        'sheet',  6.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"Carta"}'::jsonb),
    ('DIG-004', 'digital_laser', 'Adhesivo couché Carta',        'sheet',  6.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"Carta"}'::jsonb),
    ('DIG-005', 'digital_laser', 'Opalina 125g Carta',           'sheet',  5.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"Carta"}'::jsonb),
    ('DIG-006', 'digital_laser', 'Cartulina opalina 225g Carta', 'sheet',  6.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"Carta"}'::jsonb),
    ('DIG-007', 'digital_laser', 'Bond 90g 12x18',               'sheet',  9.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"12x18"}'::jsonb),
    ('DIG-008', 'digital_laser', 'Couché 200g 12x18',            'sheet', 10.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"12x18"}'::jsonb),
    ('DIG-009', 'digital_laser', 'Adhesivo couché 12x18',        'sheet', 10.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"12x18"}'::jsonb),
    ('DIG-010', 'digital_laser', 'Couché 300g 12x18',            'sheet', 12.00,          'TARIFARIO', NULL,          NULL,          '{"format_label":"12x18"}'::jsonb),

    -- ========================================================================
    -- A2) ACABADOS DIGITALES (ACA-001..ACA-005)
    -- ========================================================================
    ('ACA-001', 'acabados', 'Plastificado carta',     'sheet',  3.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"plastificado","format_label":"Carta"}'::jsonb),
    ('ACA-002', 'acabados', 'Plastificado 12x18',     'sheet',  6.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"plastificado","format_label":"12x18"}'::jsonb),
    ('ACA-003', 'acabados', 'Laminado 12x18',         'sheet',  9.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"laminado","format_label":"12x18"}'::jsonb),
    ('ACA-004', 'acabados', 'Corte a registro 12x18', 'sheet', 35.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"corte","format_label":"12x18"}'::jsonb),
    ('ACA-005', 'acabados', 'Suaje detalle 29x38',    'sheet', 40.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"suaje","format_label":"29x38"}'::jsonb),

    -- ========================================================================
    -- B) IMPRESIÓN OFFSET POR MILLAR (OFF-001..OFF-024) — venta = base * 1.30
    -- ========================================================================
    ('OFF-001', 'offset', 'Tarjeta sencilla 4x1',           'thousand',  169.00, 'TARIFARIO', NULL, NULL, '{"base_cost":130,"markup_percent":30,"sale_price":169,"format_label":"Estándar"}'::jsonb),
    ('OFF-002', 'offset', 'Tarjeta doble 4x1',              'thousand',  338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"Estándar"}'::jsonb),
    ('OFF-003', 'offset', 'Postal 4x1',                     'thousand',  507.00, 'TARIFARIO', NULL, NULL, '{"base_cost":390,"markup_percent":30,"sale_price":507,"format_label":"8.8 x 15 cm"}'::jsonb),
    ('OFF-004', 'offset', 'Regla 4x1',                      'thousand',  338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"15 cm"}'::jsonb),
    ('OFF-005', 'offset', 'Regla 4x1',                      'thousand',  754.00, 'TARIFARIO', NULL, NULL, '{"base_cost":580,"markup_percent":30,"sale_price":754,"format_label":"30 cm"}'::jsonb),
    ('OFF-006', 'offset', 'Separador 4x1',                  'thousand',  338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"5 x 16 cm"}'::jsonb),
    ('OFF-007', 'offset', 'Tarjeta 4x4 laminada',           'thousand',  260.00, 'TARIFARIO', NULL, NULL, '{"base_cost":200,"markup_percent":30,"sale_price":260,"format_label":"Estándar"}'::jsonb),
    ('OFF-008', 'offset', 'Tarjeta doble 4x4 mate',         'thousand',  520.00, 'TARIFARIO', NULL, NULL, '{"base_cost":400,"markup_percent":30,"sale_price":520,"format_label":"Estándar"}'::jsonb),
    ('OFF-009', 'offset', 'Tarjeta 4x4 barniz a registro',  'thousand',  455.00, 'TARIFARIO', NULL, NULL, '{"base_cost":350,"markup_percent":30,"sale_price":455,"format_label":"Estándar"}'::jsonb),
    ('OFF-010', 'offset', 'Tarjeta 4x4 hot stamping',       'thousand', 1235.00, 'TARIFARIO', NULL, NULL, '{"base_cost":950,"markup_percent":30,"sale_price":1235,"format_label":"Oro/tornasol"}'::jsonb),
    ('OFF-011', 'offset', 'Postal 4x4',                     'thousand',  780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"5 x 18 cm"}'::jsonb),
    ('OFF-012', 'offset', 'Regla 4x4 laminada mate',        'thousand',  559.00, 'TARIFARIO', NULL, NULL, '{"base_cost":430,"markup_percent":30,"sale_price":559,"format_label":"17 x 5 cm"}'::jsonb),
    ('OFF-013', 'offset', 'Volante 4x1 · 1/4 de carta · Couché 150g', 'thousand',  260.00, 'TARIFARIO', NULL, NULL, '{"base_cost":200,"markup_percent":30,"sale_price":260,"format_label":"1/4 de carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-014', 'offset', 'Volante 4x1 · 1/2 carta · Couché 150g',    'thousand',  390.00, 'TARIFARIO', NULL, NULL, '{"base_cost":300,"markup_percent":30,"sale_price":390,"format_label":"1/2 carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-015', 'offset', 'Volante 4x1 · Carta · Couché 150g',        'thousand',  780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"Carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-016', 'offset', 'Volante 4x1 · Oficio · Couché 150g',       'thousand', 1228.50, 'TARIFARIO', NULL, NULL, '{"base_cost":945,"markup_percent":30,"sale_price":1228.50,"format_label":"Oficio","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Oficio impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-017', 'offset', 'Volante 4x1 · Doble carta · Couché 150g',  'thousand', 1560.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1200,"markup_percent":30,"sale_price":1560,"format_label":"Doble carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Doble carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-018', 'offset', 'Volante 4x4 · 1/4 de carta · Couché 150g', 'thousand',  520.00, 'TARIFARIO', NULL, NULL, '{"base_cost":400,"markup_percent":30,"sale_price":520,"format_label":"1/4 de carta","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-019', 'offset', 'Volante 4x4 · 1/2 carta · Couché 150g',    'thousand',  780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"1/2 carta","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-020', 'offset', 'Tríptico 4x4',                             'thousand', 1170.00, 'TARIFARIO', NULL, NULL, '{"base_cost":900,"markup_percent":30,"sale_price":1170,"format_label":"Carta"}'::jsonb),
    ('OFF-021', 'offset', 'Volante 4x4 · Oficio · Couché 150g',       'thousand', 2340.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1800,"markup_percent":30,"sale_price":2340,"format_label":"Oficio","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño Oficio impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
    ('OFF-022', 'offset', 'Póster 4x0',                     'thousand', 3380.00, 'TARIFARIO', NULL, NULL, '{"base_cost":2600,"markup_percent":30,"sale_price":3380,"format_label":"60 x 42 cm"}'::jsonb),
    ('OFF-023', 'offset', 'Póster 4x0',                     'thousand', 6370.00, 'TARIFARIO', NULL, NULL, '{"base_cost":4900,"markup_percent":30,"sale_price":6370,"format_label":"60 x 90 cm"}'::jsonb),
    ('OFF-024', 'offset', 'Póster 4x0',                     'thousand', 7605.00, 'TARIFARIO', NULL, NULL, '{"base_cost":5850,"markup_percent":30,"sale_price":7605,"format_label":"70 x 95 cm"}'::jsonb)
) AS p(code, category, name, billing_unit, base_price, status, nominal_width_m, nominal_height_m, metadata)
ON CONFLICT (code) DO UPDATE
SET price_list_id    = EXCLUDED.price_list_id,
    category         = EXCLUDED.category,
    name             = EXCLUDED.name,
    billing_unit     = EXCLUDED.billing_unit,
    base_price       = EXCLUDED.base_price,
    status           = EXCLUDED.status,
    nominal_width_m  = EXCLUDED.nominal_width_m,
    nominal_height_m = EXCLUDED.nominal_height_m,
    metadata         = COALESCE(public.catalog_products.metadata, '{}'::jsonb) || EXCLUDED.metadata,
    is_active        = true,
    updated_at       = timezone('utc'::text, now());

COMMIT;

-- Verificación rápida tras ejecutar:
-- SELECT category, count(*) AS total
-- FROM public.catalog_products
-- WHERE code LIKE 'DIG-%' OR code LIKE 'ACA-%' OR code LIKE 'OFF-%'
-- GROUP BY category
-- ORDER BY category;
