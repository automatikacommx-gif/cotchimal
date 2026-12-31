-- ============================================================================
-- ACTUALIZACIÓN: Papelerías Lozano · Lista Oficial Nº 12 (21 Diciembre 2026)
-- Tabla: public.paper_catalog_lozano
-- Idempotente: conserva IDs y discount_pct comercial existente.
-- Todos los valores son precio de LISTA regular por millar antes de descuento + IVA
-- (NO incluye precios de oferta).
-- Cambios vs. Lista Nº 11:
--   • LOZ-SUL-12P-7095 (SBS1C 12 pts): $5,133.00 -> $5,594.00
--   • LOZ-SUL-14P-7095 (SBS1C 14 pts): $4,946.00 -> $5,320.00
--   • LOZ-SUL-16P-7095 (SBS1C 16 pts): $5,297.00 -> $5,760.00
-- ============================================================================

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
    -- BOND (Pág. 1 · Claves BB36E, BB50E, BB44E, BB60E)
    ('LOZ-BOND-75-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 75 g (BB36E)',              '75 g',   57,  87,  1113.00, 0, false, true),
    ('LOZ-BOND-75-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 75 g (BB50E)',              '75 g',   70,  95,  1499.00, 0, false, true),
    ('LOZ-BOND-90-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 90 g (BB44E)',              '90 g',   57,  87,  1350.00, 0, false, true),
    ('LOZ-BOND-90-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Bond',      'Bond Blanco 90 g (BB60E)',              '90 g',   70,  95,  1798.00, 0, false, true),

    -- COUCHÉ TENTAZIONE 2C BRILLANTE (Pág. 6 · Claves Q2C7461..Q2C19970)
    ('LOZ-COU-135-6190',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 130/135 g (Q2C7461)',  '130 g',  61,  90,  1903.00, 0, false, true),
    ('LOZ-COU-150-6190',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 150 g (Q2C8261)',      '150 g',  61,  90,  2199.00, 0, false, true),
    ('LOZ-COU-150-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 150 g (Q2C10070)',     '150 g',  70,  95,  2665.00, 0, false, true),
    ('LOZ-COU-200-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 200 g (Q2C13970)',     '200 g',  70,  95,  3545.00, 0, false, true),
    ('LOZ-COU-250-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 250 g (Q2C16970)',     '250 g',  70,  95,  4517.00, 0, false, true),
    ('LOZ-COU-300-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Couché',    'Couché Brillante 300 g (Q2C19970)',     '300 g',  70,  95,  5317.00, 0, false, true),

    -- SULFATADA 1C MULTICAPA ZENITH (Pág. 8 · SBS1C con hojeado)
    ('LOZ-SUL-12P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 12 pts (SBS1C)', '12 pts', 70,  95,  5594.00, 0, false, true),
    ('LOZ-SUL-14P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 14 pts (SBS1C)', '14 pts', 70,  95,  5320.00, 0, false, true),
    ('LOZ-SUL-16P-7095',   'Papelera Lozano', 'https://lozano.com.mx/', 'Sulfatada', 'Cartulina Sulfatada 1C 16 pts (SBS1C)', '16 pts', 70,  95,  5760.00, 0, false, true),

    -- OPALINA ULTRA BLANCA VANGOGH (Pág. 15 · POPA57, COPA56)
    ('LOZ-OPA-125-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Opalina',   'Opalina Blanca 125 g (POPA57)',         '125 g',  57,  87,  3631.00, 0, false, true),
    ('LOZ-OPA-225-5787',   'Papelera Lozano', 'https://lozano.com.mx/', 'Opalina',   'Cartulina Opalina 225 g (COPA56)',      '225 g',  57,  87,  6582.00, 0, false, true),

    -- ADHESIVO FEDRIGONI SIN SUAJE (Pág. 7 · FADHFB)
    ('LOZ-ADH-COU-5166',   'Papelera Lozano', 'https://lozano.com.mx/', 'Adhesivo',  'Papel Adhesivo Couché 80 g (FADHFB)',   '80 g',   51,  66,  5037.00, 0, false, true),

    -- CARTÓN ESKA BOARD (Pág. 10 · CGEB2 · formato oficial 93×130 cm)
    ('LOZ-CAR-ESKA-70100', 'Papelera Lozano', 'https://lozano.com.mx/', 'Cartón',    'Cartón Eska Board 2 mm (CGEB2)',        '2 mm',   93, 130, 44801.00, 0, false, true)
ON CONFLICT (code) DO UPDATE
SET name             = EXCLUDED.name,
    grammage         = EXCLUDED.grammage,
    sheet_width_cm   = EXCLUDED.sheet_width_cm,
    sheet_height_cm  = EXCLUDED.sheet_height_cm,
    price_per_millar = EXCLUDED.price_per_millar,
    includes_iva     = EXCLUDED.includes_iva,
    is_active        = true,
    updated_at       = timezone('utc'::text, now());
    -- Nota: NO se sobrescribe discount_pct para respetar descuentos comerciales vigentes.
