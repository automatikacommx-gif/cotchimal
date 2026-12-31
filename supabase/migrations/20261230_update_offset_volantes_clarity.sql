-- ============================================================================
-- MIGRACIÓN: CLARIDAD EN VOLANTES OFFSET (TAMAÑO + PAPEL BASE COUCHÉ 150g)
-- Proyecto: Grupo Chimal Editores (chimal-main)
-- Idempotente: seguro para ejecutarse en Supabase SQL Editor.
-- Todos los precios por millar ya incluyen el margen del 30% (base * 1.30).
-- ============================================================================

INSERT INTO public.catalog_products (
  code,
  category,
  name,
  billing_unit,
  base_price,
  status,
  nominal_width_m,
  nominal_height_m,
  metadata
)
VALUES
  ('OFF-013', 'offset', 'Volante 4x1 · 1/4 de carta · Couché 150g',  'thousand',  260.00, 'TARIFARIO', NULL, NULL, '{"base_cost":200,"markup_percent":30,"sale_price":260,"format_label":"1/4 de carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-014', 'offset', 'Volante 4x1 · 1/2 carta · Couché 150g',     'thousand',  390.00, 'TARIFARIO', NULL, NULL, '{"base_cost":300,"markup_percent":30,"sale_price":390,"format_label":"1/2 carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-015', 'offset', 'Volante 4x1 · Carta · Couché 150g',         'thousand',  780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"Carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-016', 'offset', 'Volante 4x1 · Oficio · Couché 150g',        'thousand', 1228.50, 'TARIFARIO', NULL, NULL, '{"base_cost":945,"markup_percent":30,"sale_price":1228.50,"format_label":"Oficio","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Oficio impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-017', 'offset', 'Volante 4x1 · Doble carta · Couché 150g',   'thousand', 1560.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1200,"markup_percent":30,"sale_price":1560,"format_label":"Doble carta","paper_base":"Couché 150g","description":"Volante offset 4x1 tamaño Doble carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-018', 'offset', 'Volante 4x4 · 1/4 de carta · Couché 150g',  'thousand',  520.00, 'TARIFARIO', NULL, NULL, '{"base_cost":400,"markup_percent":30,"sale_price":520,"format_label":"1/4 de carta","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño 1/4 de carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-019', 'offset', 'Volante 4x4 · 1/2 carta · Couché 150g',     'thousand',  780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"1/2 carta","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño 1/2 carta impreso en Couché 150g (margen 30% incluido)."}'::jsonb),
  ('OFF-021', 'offset', 'Volante 4x4 · Oficio · Couché 150g',        'thousand', 2340.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1800,"markup_percent":30,"sale_price":2340,"format_label":"Oficio","paper_base":"Couché 150g","description":"Volante offset 4x4 tamaño Oficio impreso en Couché 150g (margen 30% incluido)."}'::jsonb)
ON CONFLICT (code) DO UPDATE SET
  category   = EXCLUDED.category,
  name       = EXCLUDED.name,
  billing_unit = EXCLUDED.billing_unit,
  base_price = EXCLUDED.base_price,
  status     = EXCLUDED.status,
  metadata   = COALESCE(public.catalog_products.metadata, '{}'::jsonb) || EXCLUDED.metadata;
