-- ============================================================================
-- Tarefas em fluxo: uma tarefa com etapas em sequência, cada uma com responsável.
--
-- Regras:
-- - Cada etapa tem um responsável. Só a etapa seguinte à última concluída fica ativa.
-- - Quem pode concluir a etapa: o responsável dela, o criador ou responsável da tarefa, gestor e admin.
-- - Ao concluir uma etapa, o responsável da próxima recebe uma notificação ("liberada").
-- - A tarefa não pode ser marcada como concluída enquanto houver etapa aberta.
-- - Só se desfaz a última etapa concluída (não dá para desfazer uma no meio do fluxo).
-- Tarefas de chamado ("[Chamado]") ficam de fora, como no checklist.
-- Script repetível: pode ser rodado de novo.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.task_flow_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  title text NOT NULL,
  assignee_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  done boolean NOT NULL DEFAULT false,
  done_at timestamptz,
  done_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_flow_steps_task_idx ON public.task_flow_steps(task_id, position);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_flow_steps TO authenticated;
GRANT ALL ON public.task_flow_steps TO service_role;
ALTER TABLE public.task_flow_steps ENABLE ROW LEVEL SECURITY;

-- Leitura: qualquer usuário autenticado (a tabela tasks também é visível para todos).
DROP POLICY IF EXISTS "tfs view" ON public.task_flow_steps;
CREATE POLICY "tfs view" ON public.task_flow_steps FOR SELECT TO authenticated USING (true);

-- Criar e remover etapas: criador, responsável da tarefa, gestor ou admin.
DROP POLICY IF EXISTS "tfs insert" ON public.task_flow_steps;
CREATE POLICY "tfs insert" ON public.task_flow_steps FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id
        AND (t.created_by = auth.uid() OR t.assigned_to = auth.uid()
             OR public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

DROP POLICY IF EXISTS "tfs delete" ON public.task_flow_steps;
CREATE POLICY "tfs delete" ON public.task_flow_steps FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id
        AND (t.created_by = auth.uid() OR t.assigned_to = auth.uid()
             OR public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

-- Concluir/desfazer: o responsável da etapa, ou quem gerencia a tarefa.
DROP POLICY IF EXISTS "tfs update" ON public.task_flow_steps;
CREATE POLICY "tfs update" ON public.task_flow_steps FOR UPDATE TO authenticated
  USING (
    assignee_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id
        AND (t.created_by = auth.uid() OR t.assigned_to = auth.uid()
             OR public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  )
  WITH CHECK (auth.uid() IS NOT NULL);

-- Sequência e registro de quem concluiu. Roda antes de gravar, então vale para qualquer cliente.
CREATE OR REPLACE FUNCTION public.task_flow_steps_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.done AND NOT OLD.done THEN
    IF EXISTS (
      SELECT 1 FROM public.task_flow_steps
      WHERE task_id = NEW.task_id AND position < NEW.position AND done = false
    ) THEN
      RAISE EXCEPTION 'Conclua a etapa anterior antes de concluir esta.'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.done_at := now();
    NEW.done_by := auth.uid();
  END IF;

  IF TG_OP = 'UPDATE' AND NOT NEW.done AND OLD.done THEN
    IF EXISTS (
      SELECT 1 FROM public.task_flow_steps
      WHERE task_id = NEW.task_id AND position > NEW.position AND done = true
    ) THEN
      RAISE EXCEPTION 'Desfaça primeiro as etapas seguintes.'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.done_at := NULL;
    NEW.done_by := NULL;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS task_flow_steps_guard ON public.task_flow_steps;
CREATE TRIGGER task_flow_steps_guard
  BEFORE UPDATE ON public.task_flow_steps
  FOR EACH ROW
  EXECUTE FUNCTION public.task_flow_steps_guard();

-- Notificação: avisa o responsável quando a etapa dele fica ativa
-- (ao criar a primeira etapa aberta, ou ao concluir a anterior).
CREATE OR REPLACE FUNCTION public.task_flow_steps_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  _task_title text;
  _next public.task_flow_steps%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Só avisa se não houver etapa anterior aberta: a etapa é a ativa do fluxo.
    IF NEW.done OR EXISTS (
      SELECT 1 FROM public.task_flow_steps
      WHERE task_id = NEW.task_id AND position < NEW.position AND done = false
    ) THEN
      RETURN NEW;
    END IF;
    _next := NEW;
  ELSE
    IF NOT (NEW.done AND NOT OLD.done) THEN
      RETURN NEW;
    END IF;
    SELECT * INTO _next FROM public.task_flow_steps
    WHERE task_id = NEW.task_id AND position > NEW.position AND done = false
    ORDER BY position LIMIT 1;
    IF NOT FOUND THEN
      RETURN NEW;
    END IF;
  END IF;

  IF _next.assignee_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT title INTO _task_title FROM public.tasks WHERE id = _next.task_id;

  INSERT INTO public.notifications (user_id, type, task_id, message, created_by)
  VALUES (
    _next.assignee_id,
    'assigned',
    _next.task_id,
    'Etapa liberada na tarefa "' || coalesce(_task_title, '') || '": ' || _next.title,
    auth.uid()
  );

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS task_flow_steps_notify_insert ON public.task_flow_steps;
CREATE TRIGGER task_flow_steps_notify_insert
  AFTER INSERT ON public.task_flow_steps
  FOR EACH ROW
  EXECUTE FUNCTION public.task_flow_steps_notify();

DROP TRIGGER IF EXISTS task_flow_steps_notify_update ON public.task_flow_steps;
CREATE TRIGGER task_flow_steps_notify_update
  AFTER UPDATE OF done ON public.task_flow_steps
  FOR EACH ROW
  EXECUTE FUNCTION public.task_flow_steps_notify();

-- A tarefa só pode ser concluída quando todas as etapas estiverem concluídas.
CREATE OR REPLACE FUNCTION public.tasks_require_flow_before_done()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF NEW.status = 'done'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'done')
     AND NEW.title NOT LIKE '[Chamado]%' THEN

    IF EXISTS (SELECT 1 FROM public.task_flow_steps WHERE task_id = NEW.id AND done = false) THEN
      RAISE EXCEPTION 'Conclua todas as etapas do fluxo antes de concluir a tarefa.'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS tasks_require_flow_before_done ON public.tasks;
CREATE TRIGGER tasks_require_flow_before_done
  BEFORE INSERT OR UPDATE OF status ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.tasks_require_flow_before_done();
