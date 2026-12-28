-- ============================================================================
-- MIGRACIÓN 002: FIX PROFILES (ERROR 400) + CATÁLOGO MAESTRO TARIFARIO v4
-- Proyecto: Grupo Chimal Editores (cotizador.grupochimal.com.mx)
-- Fecha Tarifario: 2026-11-04 (Versión 4)
-- Idempotente: Seguro para ejecutarse múltiples veces en Supabase SQL Editor.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. FIX TABLA public.profiles (alineación id / user_id y rol admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'vendedor',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Si la tabla remota fue creada solo con `id`, agregar `user_id` y rellenar
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'user_id'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
        UPDATE public.profiles SET user_id = id WHERE user_id IS NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'avatar_url'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN avatar_url TEXT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL;
    END IF;
END $$;

-- Asegurar constraint de roles compatible con 'admin', 'seller', 'vendedor', 'dueño', 'miembro'
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('admin', 'seller', 'vendedor', 'dueño', 'miembro'));

-- Backfill user_id nulo usando email de auth.users cuando aplique
UPDATE public.profiles p
SET user_id = u.id
FROM auth.users u
WHERE p.user_id IS NULL
  AND lower(p.email) = lower(u.email);

CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(lower(email));

-- Asegurar que los administradores autorizados tengan perfil y rol 'admin'
INSERT INTO public.profiles (id, user_id, email, full_name, role)
SELECT
    u.id,
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
    'admin'
FROM auth.users u
WHERE lower(u.email) IN ('automatika.com.mx@gmail.com', '01luisenrique@gmail.com')
  AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = u.id OR p.id = u.id OR lower(p.email) = lower(u.email)
  );

UPDATE public.profiles
SET role = 'admin', updated_at = timezone('utc'::text, now())
WHERE lower(email) IN ('automatika.com.mx@gmail.com', '01luisenrique@gmail.com');

-- Actualizar trigger handle_new_user() para soportar admins autorizados y default 'vendedor'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    assigned_role TEXT;
BEGIN
    IF lower(NEW.email) IN ('automatika.com.mx@gmail.com', '01luisenrique@gmail.com') THEN
        assigned_role := 'admin';
    ELSE
        assigned_role := 'vendedor';
    END IF;

    INSERT INTO public.profiles (id, user_id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        assigned_role
    )
    ON CONFLICT (id) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        email = EXCLUDED.email,
        role = CASE
            WHEN lower(EXCLUDED.email) IN ('automatika.com.mx@gmail.com', '01luisenrique@gmail.com') THEN 'admin'
            ELSE public.profiles.role
        END,
        updated_at = timezone('utc'::text, now());

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ============================================================================
-- 2. EXTENSIONES DE TRAZABILIDAD (SNAPSHOT) EN quotes Y quote_items
-- ============================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quotes') THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'quotes' AND column_name = 'tax_mode'
        ) THEN
            ALTER TABLE public.quotes ADD COLUMN tax_mode TEXT DEFAULT 'IVA_AGREGADO';
        END IF;

        ALTER TABLE public.quotes DROP CONSTRAINT IF EXISTS quotes_project_type_check;
        ALTER TABLE public.quotes
            ADD CONSTRAINT quotes_project_type_check
            CHECK (project_type IN ('general', 'editorial', 'empaque', 'gran_formato', 'comercial_v4'));
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quote_items') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'product_code') THEN
            ALTER TABLE public.quote_items ADD COLUMN product_code TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'billing_unit') THEN
            ALTER TABLE public.quote_items ADD COLUMN billing_unit TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'price_source') THEN
            ALTER TABLE public.quote_items ADD COLUMN price_source TEXT DEFAULT 'TARIFARIO';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'discount_percent') THEN
            ALTER TABLE public.quote_items ADD COLUMN discount_percent NUMERIC(5, 2) DEFAULT 0.00;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'pricing_snapshot') THEN
            ALTER TABLE public.quote_items ADD COLUMN pricing_snapshot JSONB DEFAULT '{}'::jsonb;
        END IF;
    END IF;
END $$;

-- ============================================================================
-- 3. CATÁLOGO MAESTRO VERSIONADO (Tarifario de Impresión v4 - 2026-11-04)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.price_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    version INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    effective_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.catalog_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    price_list_id UUID REFERENCES public.price_lists(id) ON DELETE SET NULL,
    code TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    billing_unit TEXT NOT NULL CHECK (billing_unit IN ('m2', 'ml', 'sheet', 'piece', 'thousand', 'lot')),
    base_price NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status TEXT NOT NULL DEFAULT 'TARIFARIO' CHECK (status IN ('TARIFARIO', 'HISTORICO', 'PROPUESTO', 'PENDIENTE')),
    nominal_width_m NUMERIC(10, 4),
    nominal_height_m NUMERIC(10, 4),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_catalog_products_category ON public.catalog_products(category);
CREATE INDEX IF NOT EXISTS idx_catalog_products_code ON public.catalog_products(code);

-- Insertar Versión 4 (activa)
INSERT INTO public.price_lists (version, name, effective_date, is_active)
VALUES (4, 'Tarifario de Impresión v4', '2026-11-04', true)
ON CONFLICT (version) DO UPDATE
SET name = EXCLUDED.name,
    effective_date = EXCLUDED.effective_date,
    is_active = EXCLUDED.is_active;

-- Poblar catálogo v4 completo (idempotente)
WITH v4 AS (
    SELECT id AS price_list_id FROM public.price_lists WHERE version = 4 LIMIT 1
)
INSERT INTO public.catalog_products (
    price_list_id, code, category, name, billing_unit, base_price, status, nominal_width_m, nominal_height_m, metadata
)
SELECT
    v4.price_list_id, p.code, p.category, p.name, p.billing_unit, p.base_price, p.status, p.nominal_width_m, p.nominal_height_m, p.metadata
FROM v4,
(VALUES
    -- ECOSOLVENTE (13)
    ('ECO-001', 'ecosolvente', 'Lona gran formato', 'm2', 70.00, 'TARIFARIO', NULL::NUMERIC, NULL::NUMERIC, '{}'::jsonb),
    ('ECO-002', 'ecosolvente', 'Lona alta resolución', 'm2', 95.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-003', 'ecosolvente', 'Vinil impreso alta res', 'm2', 160.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-004', 'ecosolvente', 'Vinil microperforado', 'm2', 260.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-005', 'ecosolvente', 'Vinil transparente', 'm2', 220.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-006', 'ecosolvente', 'Lona mesh', 'm2', 140.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-007', 'ecosolvente', 'Lona backlight 13 oz', 'm2', 140.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-008', 'ecosolvente', 'Lona backlight 18 oz', 'm2', 180.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-009', 'ecosolvente', 'Laminado', 'm2', 70.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"laminado"}'::jsonb),
    ('ECO-010', 'ecosolvente', 'Vinil Avery recorte + depilado + transfer', 'ml', 450.00, 'TARIFARIO', 1.22, NULL, '{"roll_width_m":1.22,"includes":["corte","depilado","transfer"]}'::jsonb),
    ('ECO-011', 'ecosolvente', 'Vinil Avery fondo gris', 'm2', 220.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('ECO-012', 'ecosolvente', 'Vinil Avery fondo gris laminado', 'm2', 290.00, 'TARIFARIO', NULL, NULL, '{"includes":["laminado"]}'::jsonb),
    ('ECO-013', 'ecosolvente', 'Vinil impreso + laminado + corte a registro + transfer', 'm2', 380.00, 'TARIFARIO', NULL, NULL, '{"includes":["laminado","corte","transfer"]}'::jsonb),

    -- UV (12)
    ('UV-001', 'uv', 'Lona UV', 'm2', 150.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-002', 'uv', 'Vinil UV', 'm2', 220.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-003', 'uv', 'Vinil transparente UV', 'm2', 260.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-004', 'uv', 'Vinil textil UV', 'm2', 150.00, 'PROPUESTO', NULL, NULL, '{}'::jsonb),
    ('UV-005', 'uv', 'Avery fondo gris UV', 'm2', 240.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-006', 'uv', 'Avery fondo gris UV laminado', 'm2', 310.00, 'TARIFARIO', NULL, NULL, '{"includes":["laminado"]}'::jsonb),
    ('UV-007', 'uv', 'Avery fondo gris UV laminado + corte + transfer', 'm2', 460.00, 'TARIFARIO', NULL, NULL, '{"includes":["laminado","corte","transfer"]}'::jsonb),
    ('UV-008', 'uv', 'Vinil UV laminado + corte + transfer', 'm2', 440.00, 'TARIFARIO', NULL, NULL, '{"includes":["laminado","corte","transfer"]}'::jsonb),
    ('UV-009', 'uv', 'Fondeo blanco transparente', 'm2', 210.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-010', 'uv', 'Fondeo blanco plasta', 'm2', 300.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('UV-011', 'uv', 'Barniz registro', 'm2', 280.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"barniz"}'::jsonb),
    ('UV-012', 'uv', 'Barniz plasta', 'm2', 280.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"barniz"}'::jsonb),

    -- DTF / TPU / ESPECIALES (5)
    ('DTF-001', 'dtf_tpu_especiales', 'DTF textil', 'ml', 250.00, 'TARIFARIO', 0.58, NULL, '{"roll_width_m":0.58}'::jsonb),
    ('DTF-002', 'dtf_tpu_especiales', 'DTF UV (hoja doble carta)', 'sheet', 175.00, 'TARIFARIO', 0.2794, 0.4318, '{"format_label":"Doble carta"}'::jsonb),
    ('TPU-001', 'dtf_tpu_especiales', 'TPU UV (hoja doble carta)', 'sheet', 260.00, 'TARIFARIO', 0.2794, 0.4318, '{"format_label":"Doble carta"}'::jsonb),
    ('ELEC-001', 'dtf_tpu_especiales', 'Electrostático', 'm2', 240.00, 'TARIFARIO', NULL, NULL, '{}'::jsonb),
    ('IMAN-001', 'dtf_tpu_especiales', 'Vinil imantado', 'ml', 80.00, 'TARIFARIO', 0.58, NULL, '{"roll_width_m":0.58}'::jsonb),

    -- RÍGIDOS POR HOJA (9)
    ('RIG-001', 'rigidos', 'Coroplast 4mm UV', 'sheet', 650.00, 'TARIFARIO', 1.22, 2.44, '{}'::jsonb),
    ('RIG-002', 'rigidos', 'PVC 3mm UV', 'sheet', 840.00, 'TARIFARIO', 1.22, 2.44, '{}'::jsonb),
    ('RIG-003', 'rigidos', 'PVC 6mm UV', 'sheet', 950.00, 'TARIFARIO', 1.22, 2.44, '{}'::jsonb),
    ('RIG-004', 'rigidos', 'Estireno 20pt', 'sheet', 450.00, 'PROPUESTO', 1.20, 1.50, '{}'::jsonb),
    ('RIG-005', 'rigidos', 'Estireno 30pt', 'sheet', 550.00, 'PROPUESTO', 1.20, 1.50, '{}'::jsonb),
    ('RIG-006', 'rigidos', 'Estireno 40pt', 'sheet', 650.00, 'PROPUESTO', 1.20, 1.50, '{}'::jsonb),
    ('RIG-007', 'rigidos', 'Coroplast 4mm vinil laminado', 'sheet', 1250.00, 'TARIFARIO', 1.22, 2.44, '{"includes":["vinil","laminado"]}'::jsonb),
    ('RIG-008', 'rigidos', 'PVC 3mm vinil laminado', 'sheet', 1450.00, 'TARIFARIO', 1.22, 2.44, '{"includes":["vinil","laminado"]}'::jsonb),
    ('RIG-009', 'rigidos', 'PVC 6mm vinil laminado', 'sheet', 1600.00, 'TARIFARIO', 1.22, 2.44, '{"includes":["vinil","laminado"]}'::jsonb),

    -- DIGITAL LÁSER (10)
    ('DIG-001', 'digital_laser', 'Bond Carta', 'sheet', 4.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-002', 'digital_laser', 'Couché 150g Carta', 'sheet', 5.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-003', 'digital_laser', 'Couché 200/300g Carta', 'sheet', 6.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-004', 'digital_laser', 'Adhesivo couché Carta', 'sheet', 6.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-005', 'digital_laser', 'Opalina 125g Carta', 'sheet', 5.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-006', 'digital_laser', 'Cartulina opalina 225g Carta', 'sheet', 6.00, 'TARIFARIO', NULL, NULL, '{"format_label":"Carta"}'::jsonb),
    ('DIG-007', 'digital_laser', 'Bond 90g 12x18', 'sheet', 9.00, 'TARIFARIO', NULL, NULL, '{"format_label":"12x18"}'::jsonb),
    ('DIG-008', 'digital_laser', 'Couché 200g 12x18', 'sheet', 10.00, 'TARIFARIO', NULL, NULL, '{"format_label":"12x18"}'::jsonb),
    ('DIG-009', 'digital_laser', 'Adhesivo couché 12x18', 'sheet', 10.00, 'TARIFARIO', NULL, NULL, '{"format_label":"12x18"}'::jsonb),
    ('DIG-010', 'digital_laser', 'Couché 300g 12x18', 'sheet', 12.00, 'TARIFARIO', NULL, NULL, '{"format_label":"12x18"}'::jsonb),

    -- ACABADOS (7)
    ('ACA-001', 'acabados', 'Plastificado carta', 'sheet', 3.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"plastificado","format_label":"Carta"}'::jsonb),
    ('ACA-002', 'acabados', 'Plastificado 12x18', 'sheet', 6.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"plastificado","format_label":"12x18"}'::jsonb),
    ('ACA-003', 'acabados', 'Laminado 12x18', 'sheet', 9.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"laminado","format_label":"12x18"}'::jsonb),
    ('ACA-004', 'acabados', 'Corte a registro 12x18', 'sheet', 35.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"corte","format_label":"12x18"}'::jsonb),
    ('ACA-005', 'acabados', 'Suaje detalle 29x38', 'sheet', 40.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"suaje","format_label":"29x38"}'::jsonb),
    ('ACA-006', 'acabados', 'Laminado vinil', 'm2', 70.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"laminado"}'::jsonb),
    ('ACA-007', 'acabados', 'Corte a registro gran formato', 'm2', 150.00, 'TARIFARIO', NULL, NULL, '{"finish_tag":"corte"}'::jsonb),

    -- OFFSET POR MILLAR - TABLA 3.9 - TARIFARIO v4 (24 partidas, sale_price = ROUND(base_cost * 1.30, 2))
    ('OFF-001', 'offset', 'Tarjeta sencilla 4x1', 'thousand', 169.00, 'TARIFARIO', NULL, NULL, '{"base_cost":130,"markup_percent":30,"sale_price":169,"format_label":"Estándar"}'::jsonb),
    ('OFF-002', 'offset', 'Tarjeta doble 4x1', 'thousand', 338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"Estándar"}'::jsonb),
    ('OFF-003', 'offset', 'Postal 4x1', 'thousand', 507.00, 'TARIFARIO', NULL, NULL, '{"base_cost":390,"markup_percent":30,"sale_price":507,"format_label":"8.8 x 15 cm"}'::jsonb),
    ('OFF-004', 'offset', 'Regla 4x1', 'thousand', 338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"15 cm"}'::jsonb),
    ('OFF-005', 'offset', 'Regla 4x1', 'thousand', 754.00, 'TARIFARIO', NULL, NULL, '{"base_cost":580,"markup_percent":30,"sale_price":754,"format_label":"30 cm"}'::jsonb),
    ('OFF-006', 'offset', 'Separador 4x1', 'thousand', 338.00, 'TARIFARIO', NULL, NULL, '{"base_cost":260,"markup_percent":30,"sale_price":338,"format_label":"5 x 16 cm"}'::jsonb),
    ('OFF-007', 'offset', 'Tarjeta 4x4 laminada', 'thousand', 260.00, 'TARIFARIO', NULL, NULL, '{"base_cost":200,"markup_percent":30,"sale_price":260,"format_label":"Estándar"}'::jsonb),
    ('OFF-008', 'offset', 'Tarjeta doble 4x4 mate', 'thousand', 520.00, 'TARIFARIO', NULL, NULL, '{"base_cost":400,"markup_percent":30,"sale_price":520,"format_label":"Estándar"}'::jsonb),
    ('OFF-009', 'offset', 'Tarjeta 4x4 barniz a registro', 'thousand', 455.00, 'TARIFARIO', NULL, NULL, '{"base_cost":350,"markup_percent":30,"sale_price":455,"format_label":"Estándar"}'::jsonb),
    ('OFF-010', 'offset', 'Tarjeta 4x4 hot stamping', 'thousand', 1235.00, 'TARIFARIO', NULL, NULL, '{"base_cost":950,"markup_percent":30,"sale_price":1235,"format_label":"Oro/tornasol"}'::jsonb),
    ('OFF-011', 'offset', 'Postal 4x4', 'thousand', 780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"5 x 18 cm"}'::jsonb),
    ('OFF-012', 'offset', 'Regla 4x4 laminada mate', 'thousand', 559.00, 'TARIFARIO', NULL, NULL, '{"base_cost":430,"markup_percent":30,"sale_price":559,"format_label":"17 x 5 cm"}'::jsonb),
    ('OFF-013', 'offset', 'Volante 4x1', 'thousand', 260.00, 'TARIFARIO', NULL, NULL, '{"base_cost":200,"markup_percent":30,"sale_price":260,"format_label":"1/4 carta"}'::jsonb),
    ('OFF-014', 'offset', 'Volante 4x1', 'thousand', 390.00, 'TARIFARIO', NULL, NULL, '{"base_cost":300,"markup_percent":30,"sale_price":390,"format_label":"1/2 carta"}'::jsonb),
    ('OFF-015', 'offset', 'Volante 4x1', 'thousand', 780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"Carta"}'::jsonb),
    ('OFF-016', 'offset', 'Volante 4x1', 'thousand', 1228.50, 'TARIFARIO', NULL, NULL, '{"base_cost":945,"markup_percent":30,"sale_price":1228.50,"format_label":"Oficio"}'::jsonb),
    ('OFF-017', 'offset', 'Volante 4x1', 'thousand', 1560.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1200,"markup_percent":30,"sale_price":1560,"format_label":"Doble carta"}'::jsonb),
    ('OFF-018', 'offset', 'Volante 4x4', 'thousand', 520.00, 'TARIFARIO', NULL, NULL, '{"base_cost":400,"markup_percent":30,"sale_price":520,"format_label":"1/4 carta"}'::jsonb),
    ('OFF-019', 'offset', 'Volante 4x4', 'thousand', 780.00, 'TARIFARIO', NULL, NULL, '{"base_cost":600,"markup_percent":30,"sale_price":780,"format_label":"1/2 carta"}'::jsonb),
    ('OFF-020', 'offset', 'Tríptico 4x4', 'thousand', 1170.00, 'TARIFARIO', NULL, NULL, '{"base_cost":900,"markup_percent":30,"sale_price":1170,"format_label":"Carta"}'::jsonb),
    ('OFF-021', 'offset', 'Volante 4x4', 'thousand', 2340.00, 'TARIFARIO', NULL, NULL, '{"base_cost":1800,"markup_percent":30,"sale_price":2340,"format_label":"Oficio"}'::jsonb),
    ('OFF-022', 'offset', 'Póster 4x0', 'thousand', 3380.00, 'TARIFARIO', NULL, NULL, '{"base_cost":2600,"markup_percent":30,"sale_price":3380,"format_label":"60 x 42 cm"}'::jsonb),
    ('OFF-023', 'offset', 'Póster 4x0', 'thousand', 6370.00, 'TARIFARIO', NULL, NULL, '{"base_cost":4900,"markup_percent":30,"sale_price":6370,"format_label":"60 x 90 cm"}'::jsonb),
    ('OFF-024', 'offset', 'Póster 4x0', 'thousand', 7605.00, 'TARIFARIO', NULL, NULL, '{"base_cost":5850,"markup_percent":30,"sale_price":7605,"format_label":"70 x 95 cm"}'::jsonb)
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
    updated_at = timezone('utc'::text, now());

-- ============================================================================
-- 4. GRANTS Y POLÍTICAS RLS PARA USUARIOS AUTHENTICATED
-- ============================================================================
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_products TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo acceso a profiles" ON public.profiles;
DROP POLICY IF EXISTS "Permitir acceso autenticado a profiles" ON public.profiles;
CREATE POLICY "Permitir acceso autenticado a profiles"
    ON public.profiles FOR ALL TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Lectura catalogo price_lists autenticados" ON public.price_lists;
CREATE POLICY "Lectura catalogo price_lists autenticados"
    ON public.price_lists FOR SELECT TO authenticated
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Gestion price_lists admins" ON public.price_lists;
CREATE POLICY "Gestion price_lists admins"
    ON public.price_lists FOR ALL TO authenticated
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

DROP POLICY IF EXISTS "Lectura catalogo catalog_products autenticados" ON public.catalog_products;
CREATE POLICY "Lectura catalogo catalog_products autenticados"
    ON public.catalog_products FOR SELECT TO authenticated
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Gestion catalog_products admins" ON public.catalog_products;
CREATE POLICY "Gestion catalog_products admins"
    ON public.catalog_products FOR ALL TO authenticated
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

-- Asegurar GRANTs también en tablas operativas existentes
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'clients', 'quotes', 'quote_items', 'company_settings',
        'workshop_machines', 'paper_catalog', 'workshop_services',
        'shipping_zones', 'team_members'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
        END IF;
    END LOOP;
END $$;

COMMIT;

-- Verificación rápida tras ejecutar:
-- SELECT email, role, user_id FROM public.profiles WHERE lower(email) IN ('automatika.com.mx@gmail.com', '01luisenrique@gmail.com');
-- SELECT category, count(*) FROM public.catalog_products GROUP BY category ORDER BY category;
