-- Motivos da automação não estar finalizada: um registro datado por vez (o líder e o gestor acompanham o histórico).
-- Texto de até 10.000 caracteres, com emojis; imagens no bucket "task-attachments",
-- em <user_id>/automations/<automation_id>/motivos/... (mesmo padrão do chat).
CREATE TABLE IF NOT EXISTS public.automation_motivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  content text NOT NULL CHECK (char_length(content) <= 10000),
  images text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS automation_motivos_automation_idx
  ON public.automation_motivos (automation_id, created_at DESC);

ALTER TABLE public.automation_motivos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_motivos view" ON public.automation_motivos;
CREATE POLICY "automation_motivos view" ON public.automation_motivos
  FOR SELECT TO authenticated USING (true);

-- Quem pode mexer na automação registra motivo; líder, gestor e admin também.
DROP POLICY IF EXISTS "automation_motivos insert" ON public.automation_motivos;
CREATE POLICY "automation_motivos insert" ON public.automation_motivos
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      public.has_role(auth.uid(), 'lider'::app_role)
      OR public.has_role(auth.uid(), 'gestor'::app_role)
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR public.can_manage_automation(automation_id, auth.uid())
    )
  );

-- Só quem escreveu apaga (ou líder/gestor/admin).
DROP POLICY IF EXISTS "automation_motivos delete" ON public.automation_motivos;
CREATE POLICY "automation_motivos delete" ON public.automation_motivos
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'lider'::app_role)
    OR public.has_role(auth.uid(), 'gestor'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );
