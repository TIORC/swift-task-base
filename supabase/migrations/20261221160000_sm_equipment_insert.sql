-- Quem edita equipamentos também pode cadastrar novos.
DROP POLICY IF EXISTS "Equipment editors insert equipment" ON public.sm_equipment;
CREATE POLICY "Equipment editors insert equipment" ON public.sm_equipment FOR INSERT TO authenticated
  WITH CHECK (public.can_edit_equipment_images());
