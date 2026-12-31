-- ============================================================================
-- SCRIPT IDEMPOTENTE: Cliente Común (Cotización Rápida)
-- Proyecto: Grupo Chimal Editores (chimal-main)
-- Inserta el cliente genérico para cotizaciones rápidas con RFC genérico SAT
-- XAXX010101000 sin duplicarlo si se ejecuta varias veces.
-- ============================================================================

INSERT INTO public.clients (
  id,
  business_name,
  rfc,
  contact_name,
  contact_role,
  email,
  phone,
  address,
  category,
  tags,
  notes,
  cfdi_use,
  tax_regime
)
VALUES (
  '00000000-0000-4000-8000-000000000099',
  'Cliente Común (Cotización Rápida)',
  'XAXX010101000',
  '',
  '',
  '',
  '',
  '',
  'Corporativo',
  ARRAY['#Cotización Rápida', '#Público en General'],
  'Cliente genérico para cotizaciones rápidas sin datos fiscales específicos.',
  'S01 Sin efectos fiscales',
  '616 Sin obligaciones fiscales'
)
ON CONFLICT (id) DO UPDATE SET
  business_name = EXCLUDED.business_name,
  rfc           = EXCLUDED.rfc,
  notes         = EXCLUDED.notes;
