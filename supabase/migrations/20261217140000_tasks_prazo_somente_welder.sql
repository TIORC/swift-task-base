-- ============================================================================
-- Prazo de tarefas: só welder@orcoma.com.br altera o prazo (due_date) de tarefas já criadas.
-- Definir o prazo ao criar a tarefa continua livre. Rotinas internas (sem usuário logado,
-- como service role) também passam.
-- Script repetível: pode ser rodado de novo.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.tasks_due_date_welder_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF NEW.due_date IS DISTINCT FROM OLD.due_date
     AND auth.uid() IS NOT NULL
     AND lower(coalesce(auth.jwt() ->> 'email', '')) <> 'welder@orcoma.com.br' THEN
    RAISE EXCEPTION 'Apenas o Welder pode alterar o prazo da tarefa.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS tasks_due_date_welder_only ON public.tasks;
CREATE TRIGGER tasks_due_date_welder_only
  BEFORE UPDATE OF due_date ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.tasks_due_date_welder_only();
