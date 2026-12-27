-- ============================================================================
-- MIGRACIÓN DE SEGURIDAD: RESTRINGIR RLS SOLO A USUARIOS AUTHENTICATED
-- Proyecto: Cotizador Grupo Chimal (cotizador.grupochimal.com.mx)
-- Ejecutar en Supabase Dashboard > SQL Editor
-- Idempotente: puede ejecutarse de forma segura más de una vez.
-- ============================================================================

BEGIN;

-- 1. Asegurar existencia de tabla team_members
CREATE TABLE IF NOT EXISTS public.team_members (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'seller',
    is_owner BOOLEAN DEFAULT false,
    role_label TEXT DEFAULT 'Vendedor',
    access_label TEXT DEFAULT '• Permisos configurados',
    permissions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Habilitar Row Level Security en todas las tablas públicas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paper_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- 3. Eliminar políticas abiertas previas (anon + authenticated) y crear solo authenticated
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'profiles',
        'clients',
        'quotes',
        'quote_items',
        'company_settings',
        'workshop_machines',
        'paper_catalog',
        'workshop_services',
        'shipping_zones',
        'team_members'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Permitir todo acceso a %I" ON public.%I;', tbl, tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Permitir acceso autenticado a %I" ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY "Permitir acceso autenticado a %I" ON public.%I FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);',
            tbl,
            tbl
        );
    END LOOP;
END $$;

-- 4. Corregir trigger handle_new_user(): nuevos usuarios nunca son admin por defecto
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        'vendedor'
    )
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

COMMIT;

-- NOTA: Si aún no tienes asignado el rol admin a tu usuario principal en public.profiles,
-- ejecuta manualmente reemplazando el correo:
-- UPDATE public.profiles SET role = 'admin' WHERE lower(email) = '01luisenrique@gmail.com';
--
-- Verificación rápida de políticas activas:
-- SELECT tablename, policyname, roles, cmd FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;
