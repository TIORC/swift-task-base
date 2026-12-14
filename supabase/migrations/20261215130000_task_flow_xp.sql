-- ============================================================================
-- XP das tarefas em fluxo (lançado no xp_ledger, a fonte de verdade do XP)
--
-- - +1 XP (xp_per_flow_step) para o responsável de cada etapa ao concluí-la.
-- - +1 XP (xp_per_flow_task) para cada pessoa envolvida no fluxo quando a tarefa
--   inteira é concluída. Quem concluiu uma etapa e a tarefa recebe os dois.
--
-- Premiação única por pessoa/etapa/tarefa (índice único do ledger). Desfazer uma
-- etapa ou reabrir a tarefa não tira o XP, como já acontece nas tarefas comuns.
-- Os valores podem ser ajustados em xp_settings.
-- ============================================================================

INSERT INTO public.xp_settings (key, value, description) VALUES
  ('xp_per_flow_step', 1, 'XP por etapa de fluxo concluída (responsável da etapa)'),
  ('xp_per_flow_task', 1, 'XP por tarefa em fluxo concluída (cada pessoa envolvida)')
ON CONFLICT (key) DO NOTHING;

-- Etapa concluída: responsável da etapa ganha o XP da etapa.
CREATE OR REPLACE FUNCTION public.award_flow_step_xp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _amount integer;
  _title text;
BEGIN
  IF NEW.done AND NOT OLD.done AND NEW.assignee_id IS NOT NULL THEN
    SELECT value INTO _amount FROM public.xp_settings WHERE key = 'xp_per_flow_step';
    SELECT title INTO _title FROM public.tasks WHERE id = NEW.task_id;
    INSERT INTO public.xp_ledger (user_id, source, ref_id, amount, reason, created_by)
    VALUES (NEW.assignee_id, 'flow_step', NEW.id, COALESCE(_amount, 1),
            'Etapa de fluxo concluída: ' || NEW.title || ' (' || coalesce(_title, '') || ')', auth.uid())
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_award_flow_step_xp ON public.task_flow_steps;
CREATE TRIGGER trg_award_flow_step_xp
  AFTER UPDATE OF done ON public.task_flow_steps
  FOR EACH ROW
  EXECUTE FUNCTION public.award_flow_step_xp();

-- Tarefa em fluxo concluída: cada pessoa envolvida (responsável de alguma etapa) ganha +1.
-- ref_id é um UUID derivado de (tarefa, pessoa), então cada pessoa recebe uma vez por tarefa.
CREATE OR REPLACE FUNCTION public.award_flow_task_xp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _amount integer;
  _person uuid;
BEGIN
  IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' AND NEW.title NOT LIKE '[Chamado]%' THEN
    SELECT value INTO _amount FROM public.xp_settings WHERE key = 'xp_per_flow_task';
    FOR _person IN
      SELECT DISTINCT assignee_id FROM public.task_flow_steps
      WHERE task_id = NEW.id AND assignee_id IS NOT NULL
    LOOP
      INSERT INTO public.xp_ledger (user_id, source, ref_id, amount, reason, created_by)
      VALUES (_person, 'flow_task', md5(NEW.id::text || _person::text)::uuid, COALESCE(_amount, 1),
              'Tarefa em fluxo concluída: ' || NEW.title, auth.uid())
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_award_flow_task_xp ON public.tasks;
CREATE TRIGGER trg_award_flow_task_xp
  AFTER UPDATE OF status ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.award_flow_task_xp();

REVOKE ALL ON FUNCTION public.award_flow_step_xp() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_flow_task_xp() FROM PUBLIC, anon, authenticated;
