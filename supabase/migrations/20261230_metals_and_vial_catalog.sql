-- ============================================================================
-- MIGRACIÓN: 20261230_metals_and_vial_catalog.sql
-- Catálogo de Metales y Señalética Vial (MET-001..MET-004)
-- Idempotente: Seguro para ejecutarse múltiples veces en Supabase SQL Editor.
-- Nota de esquema:
--   * catalog_products.billing_unit CHECK IN ('m2','ml','sheet','piece','thousand','lot')
--     MET-001 usa 'sheet' (Hoja 1.22×2.44 m) y MET-002..004 usan 'piece' (Pieza / tramo 6 m).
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
    ('MET-001', 'metales_vial', 'Lámina galvanizada calibre 18 (hoja 1.22×2.44 m)', 'sheet', 1509.00::NUMERIC, 'TARIFARIO', 1.22::NUMERIC, 2.44::NUMERIC, '{"format_label":"1.22×2.44 m","vial":true}'::jsonb),
    ('MET-002', 'metales_vial', 'Poste 3×3" calibre 14 (tramo 6 m)',                 'piece',  852.00,          'TARIFARIO', NULL,          6.00,          '{"format_label":"Tramo 6 m","vial":true}'::jsonb),
    ('MET-003', 'metales_vial', 'PTR zintro 2×2" (tramo 6 m)',                       'piece',  450.00,          'TARIFARIO', NULL,          6.00,          '{"format_label":"Tramo 6 m","vial":true}'::jsonb),
    ('MET-004', 'metales_vial', 'Tubular 1×1" (tramo 6 m)',                          'piece',  220.00,          'TARIFARIO', NULL,          6.00,          '{"format_label":"Tramo 6 m","vial":true}'::jsonb)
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
-- SELECT code, name, billing_unit, base_price FROM public.catalog_products WHERE category = 'metales_vial' ORDER BY code;
