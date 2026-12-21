-- Imagem do colete POV (arquivo em public/equipment).
UPDATE public.sm_equipment SET image_url = '/equipment/ACS-001.png' WHERE code = 'ACS-001' AND image_url IS NULL;
-- Imagem do teleprompter Ulanzi.
UPDATE public.sm_equipment SET image_url = '/equipment/ACS-002.png' WHERE code = 'ACS-002' AND image_url IS NULL;
-- Imagem do porta-cartões de memória.
UPDATE public.sm_equipment SET image_url = '/equipment/ACS-005.png' WHERE code = 'ACS-005' AND image_url IS NULL;
