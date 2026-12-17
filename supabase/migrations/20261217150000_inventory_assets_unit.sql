-- Unidade do ativo; todos os existentes (e os novos, por padrão) ficam em Maracás.
ALTER TABLE public.inventory_assets ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'Maracás';
UPDATE public.inventory_assets SET unit = 'Maracás';
