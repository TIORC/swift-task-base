-- Só 4 pessoas podem trocar imagens/editar equipamentos (os demais só leem e retiram/devolvem).
CREATE OR REPLACE FUNCTION public.can_edit_equipment_images()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = ANY (ARRAY[
    'timaracas@orcoma.com.br',
    'daniel.silva@orcoma.com.br', 'daniel@m7agencia.com.br',
    'patrick.leite@orcoma.com.br', 'patrick@m7agencia.com.br',
    'silvia.vieira@orcoma.com.br', 'silvia.vieira@m7agencia.com.br'
  ])
$$;

DROP POLICY IF EXISTS "Social staff update equipment" ON public.sm_equipment;
DROP POLICY IF EXISTS "Equipment editors update equipment" ON public.sm_equipment;
CREATE POLICY "Equipment editors update equipment" ON public.sm_equipment FOR UPDATE TO authenticated
  USING (public.can_edit_equipment_images()) WITH CHECK (public.can_edit_equipment_images());

DROP POLICY IF EXISTS "Equipment images staff write" ON storage.objects;
DROP POLICY IF EXISTS "Equipment images staff update" ON storage.objects;
DROP POLICY IF EXISTS "Equipment images editors write" ON storage.objects;
DROP POLICY IF EXISTS "Equipment images editors update" ON storage.objects;
CREATE POLICY "Equipment images editors write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'equipment-images' AND public.can_edit_equipment_images());
CREATE POLICY "Equipment images editors update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'equipment-images' AND public.can_edit_equipment_images());
