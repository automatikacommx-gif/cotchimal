-- ============================================================================
-- MIGRACIÓN: 20261230_paper_catalog_lozano.sql
-- Catálogo de Papeles de Proveedor (Papelera Lozano)
-- Idempotente: Seguro para ejecutarse múltiples veces en Supabase SQL Editor.
-- NOTA: Se usa el nombre `public.paper_catalog_lozano` para NO chocar con
-- la tabla preexistente `public.paper_catalog` (utilizada por Ajustes /
-- settingsService.ts con esquema `grammages JSONB` y sin UNIQUE en `code`).
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.paper_catalog_lozano (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL DEFAULT 'Papelera Lozano',
    source_url TEXT NOT NULL DEFAULT 'https://lozano.com.mx/',
    category TEXT NOT NULL CHECK (
        category IN ('Bond', 'Couché', 'Sulfatada', 'Opalina', 'Adhesivo', 'Cartón', 'Especial')
    ),
    name TEXT NOT NULL,
    grammage TEXT NOT NULL,
    sheet_width_cm NUMERIC(8, 2) NOT NULL,
    sheet_height_cm NUMERIC(8, 2) NOT NULL,
    price_per_millar NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    includes_iva BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_paper_catalog_lozano_category
    ON public.paper_catalog_lozano(category);
CREATE INDEX IF NOT EXISTS idx_paper_catalog_lozano_code
    ON public.paper_catalog_lozano(code);

-- Seed idempotente: 17 papeles base más usados en Grupo Chimal
-- (Precios de referencia por millar de pliegos MXN, editables desde Gestión -> Papeles (Lozano))
INSERT INTO public.paper_catalog_lozano (
    code,
    provider,
    source_url,
    category,
    name,
    grammage,
    sheet_width_cm,
    sheet_height_cm,
    price_per_millar,
    discount_pct,
    includes_iva,
    is_active
)
VALUES
    -- BOND (4) — Lista Nº 12 (21 Dic 2026)
    ('LOZ-BOND-75-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 75 g (BB36E)',              '75 g',   57,  87,  1113.00, 0, false, true),
    ('LOZ-BOND-75-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 75 g (BB50E)',              '75 g',   70,  95,  1499.00, 0, false, true),
    ('LOZ-BOND-90-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 90 g (BB44E)',              '90 g',   57,  87,  1350.00, 0, false, true),
    ('LOZ-BOND-90-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 90 g (BB60E)',              '90 g',   70,  95,  1798.00, 0, false, true),

    -- COUCHÉ TENTAZIONE 2C BRILLANTE (6)
    ('LOZ-COU-135-6190',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 130/135 g (Q2C7461)',  '130 g',  61,  90,  1903.00, 0, false, true),
    ('LOZ-COU-150-6190',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 150 g (Q2C8261)',      '150 g',  61,  90,  2199.00, 0, false, true),
    ('LOZ-COU-150-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 150 g (Q2C10070)',     '150 g',  70,  95,  2665.00, 0, false, true),
    ('LOZ-COU-200-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 200 g (Q2C13970)',     '200 g',  70,  95,  3545.00, 0, false, true),
    ('LOZ-COU-250-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 250 g (Q2C16970)',     '250 g',  70,  95,  4517.00, 0, false, true),
    ('LOZ-COU-300-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 300 g (Q2C19970)',     '300 g',  70,  95,  5317.00, 0, false, true),

    -- SULFATADA 1C MULTICAPA ZENITH (3)
    ('LOZ-SUL-12P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 12 pts (SBS1C)', '12 pts', 70,  95,  5594.00, 0, false, true),
    ('LOZ-SUL-14P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 14 pts (SBS1C)', '14 pts', 70,  95,  5320.00, 0, false, true),
    ('LOZ-SUL-16P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 16 pts (SBS1C)', '16 pts', 70,  95,  5760.00, 0, false, true),

    -- OPALINA ULTRA BLANCA VANGOGH (2)
    ('LOZ-OPA-125-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Opalina',   'Opalina Blanca 125 g (POPA57)',         '125 g',  57,  87,  3631.00, 0, false, true),
    ('LOZ-OPA-225-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Opalina',   'Cartulina Opalina 225 g (COPA56)',      '225 g',  57,  87,  6582.00, 0, false, true),

    -- ADHESIVO FEDRIGONI SIN SUAJE (1)
    ('LOZ-ADH-COU-5166',   'Papelera Lozano', 'https://lozano.com.mx/', 'Adhesivo',  'Papel Adhesivo Couché 80 g (FADHFB)',   '80 g',   51,  66,  5037.00, 0, false, true),

    -- CARTÓN ESKA BOARD (1)
    ('LOZ-CAR-ESKA-70100', 'Papelera Lozano', 'https://lozano.com.mx/', 'Cartón',    'Cartón Eska Board 2 mm (CGEB2)',        '2 mm',   93, 130, 44801.00, 0, false, true)
ON CONFLICT (code) DO UPDATE
SET provider         = EXCLUDED.provider,
    source_url       = EXCLUDED.source_url,
    category         = EXCLUDED.category,
    name             = EXCLUDED.name,
    grammage         = EXCLUDED.grammage,
    sheet_width_cm   = EXCLUDED.sheet_width_cm,
    sheet_height_cm  = EXCLUDED.sheet_height_cm,
    price_per_millar = EXCLUDED.price_per_millar,
    discount_pct     = EXCLUDED.discount_pct,
    includes_iva     = EXCLUDED.includes_iva,
    is_active        = true,
    updated_at       = timezone('utc'::text, now());

-- GRANTS y RLS acordes a public.catalog_products
GRANT SELECT, INSERT, UPDATE, DELETE ON public.paper_catalog_lozano TO authenticated;

ALTER TABLE public.paper_catalog_lozano ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura paper_catalog_lozano autenticados" ON public.paper_catalog_lozano;
CREATE POLICY "Lectura paper_catalog_lozano autenticados"
    ON public.paper_catalog_lozano FOR SELECT TO authenticated
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Gestion paper_catalog_lozano admins" ON public.paper_catalog_lozano;
CREATE POLICY "Gestion paper_catalog_lozano admins"
    ON public.paper_catalog_lozano FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE (p.user_id = auth.uid() OR p.id = auth.uid())
              AND p.role IN ('admin', 'dueño')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE (p.user_id = auth.uid() OR p.id = auth.uid())
              AND p.role IN ('admin', 'dueño')
        )
    );

COMMIT;

-- Verificación rápida tras ejecutar:
-- SELECT category, count(*) AS total FROM public.paper_catalog_lozano GROUP BY category ORDER BY category;
