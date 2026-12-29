-- ============================================================================
-- MIGRACIÓN 003: FASE 2B — ESTRUCTURAS Y EVENTOS, PLAYERAS Y PROMOCIONALES
-- Proyecto: Grupo Chimal Editores (cotizador.grupochimal.com.mx)
-- Idempotente: Seguro para ejecutarse múltiples veces en Supabase SQL Editor.
-- Todos los productos entran con status = 'PROPUESTO' para validación Admin.
-- ============================================================================

BEGIN;

WITH v4 AS (
    SELECT id AS price_list_id FROM public.price_lists WHERE version = 4 LIMIT 1
)
INSERT INTO public.catalog_products (
    price_list_id, code, category, name, billing_unit, base_price, status, nominal_width_m, nominal_height_m, metadata, is_active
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
    -- ESTRUCTURAS Y EVENTOS (6)
    ('EST-001', 'estructuras', 'Banner Araña 60×160 cm (Estructura + Gráfica lona/vinil)', 'piece', 450.00, 'PROPUESTO', 0.60::NUMERIC, 1.60::NUMERIC, '{"package_type":"COMPLETE","structure_only_price":250,"graphic_included":true}'::jsonb),
    ('EST-002', 'estructuras', 'Banner Araña 80×180 cm (Estructura + Gráfica)', 'piece', 550.00, 'PROPUESTO', 0.80, 1.80, '{"package_type":"COMPLETE","structure_only_price":320,"graphic_included":true}'::jsonb),
    ('EST-003', 'estructuras', 'Roll Up Estándar 85×200 cm (Aluminio + Gráfica + Funda)', 'piece', 1150.00, 'PROPUESTO', 0.85, 2.00, '{"package_type":"COMPLETE","structure_only_price":750,"graphic_included":true}'::jsonb),
    ('EST-004', 'estructuras', 'Bandera Publicitaria / Pluma 3 m (Asta + Base + Impresión sublimada)', 'piece', 1850.00, 'PROPUESTO', NULL, 3.00, '{"package_type":"COMPLETE","structure_only_price":1100,"graphic_included":true}'::jsonb),
    ('EST-005', 'estructuras', 'Muro Publicitario / Backwall 2.40×2.40 m (Estructura + Gráfica)', 'piece', 4800.00, 'PROPUESTO', 2.40, 2.40, '{"package_type":"COMPLETE","structure_only_price":2800,"graphic_included":true}'::jsonb),
    ('EST-006', 'estructuras', 'Carpa Publicitaria 3×3 m (Estructura reforzada + Toldo impreso)', 'piece', 6500.00, 'PROPUESTO', 3.00, 3.00, '{"package_type":"COMPLETE","structure_only_price":3500,"graphic_included":true}'::jsonb),

    -- PLAYERAS / UNIFORMES (3)
    ('PLA-001', 'playeras', 'Playera Algodón Cuello Redondo (Yazbek/similar)', 'piece', 135.00, 'PROPUESTO', NULL, NULL, '{"size_pricing":true,"eeg_surcharge":25,"sizes":["CH","M","G","EG","EEG"]}'::jsonb),
    ('PLA-002', 'playeras', 'Playera Dry-Fit Deportiva', 'piece', 155.00, 'PROPUESTO', NULL, NULL, '{"size_pricing":true,"eeg_surcharge":30,"sizes":["CH","M","G","EG","EEG"]}'::jsonb),
    ('PLA-003', 'playeras', 'Playera Tipo Polo Piqué', 'piece', 245.00, 'PROPUESTO', NULL, NULL, '{"size_pricing":true,"eeg_surcharge":35,"sizes":["CH","M","G","EG","EEG"]}'::jsonb),

    -- PROMOCIONALES (6)
    ('PRO-001', 'promocionales', 'Taza Blanca 11 oz Sublimada', 'piece', 65.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('PRO-002', 'promocionales', 'Termo Metálico 20 oz (Grabado láser o DTF UV)', 'piece', 220.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('PRO-003', 'promocionales', 'Gorra Trucker / Gabardina Personalizada', 'piece', 120.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('PRO-004', 'promocionales', 'Lanyard / Porta gafete Sublimado 2 cm', 'piece', 35.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('PRO-005', 'promocionales', 'Pulsera Tyvek / Tela Impresa', 'piece', 12.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('PRO-006', 'promocionales', 'Pluma Promocional Impresa', 'piece', 18.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb)
) AS p(code, category, name, billing_unit, base_price, status, nominal_width_m, nominal_height_m, metadata)
ON CONFLICT (code) DO UPDATE
SET price_list_id = EXCLUDED.price_list_id,
    category = EXCLUDED.category,
    name = EXCLUDED.name,
    billing_unit = EXCLUDED.billing_unit,
    base_price = EXCLUDED.base_price,
    status = EXCLUDED.status,
    nominal_width_m = EXCLUDED.nominal_width_m,
    nominal_height_m = EXCLUDED.nominal_height_m,
    metadata = EXCLUDED.metadata,
    is_active = true,
    updated_at = timezone('utc'::text, now());

COMMIT;

-- Verificación rápida tras ejecutar:
-- SELECT category, count(*) FROM public.catalog_products WHERE code LIKE 'EST-%' OR code LIKE 'PLA-%' OR code LIKE 'PRO-%' GROUP BY category ORDER BY category;
