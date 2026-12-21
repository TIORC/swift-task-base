-- Devolução prevista da retirada.
ALTER TABLE public.sm_equipment_loans ADD COLUMN IF NOT EXISTS expected_return_at timestamptz;
