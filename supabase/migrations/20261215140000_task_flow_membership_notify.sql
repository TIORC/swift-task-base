-- ============================================================================
-- Tarefas em fluxo: avisar cada pessoa envolvida no sino ao entrar no fluxo.
--
-- - Ao criar/adicionar uma etapa, o responsável dela recebe UMA notificação
--   ("Você faz parte do fluxo da tarefa ..."), mesmo tendo várias etapas.
--   Se a etapa dela já for a ativa, a mensagem diz isso.
-- - Quando uma etapa é concluída, a próxima recebe a notificação de "liberada" (como antes).
-- Só muda o comportamento de INSERT de task_flow_steps_notify(); o de conclusão fica igual.
-- ============================================================================

-- Notificação de "faz parte": uma por pessoa e por tarefa.
CREATE OR REPLACE FUNCTION public.task_flow_steps_member_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  _task_title text;
  _is_active boolean;
  _message text;
BEGIN
  IF NEW.assignee_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Já avisado sobre esta tarefa: não repete.
  IF EXISTS (
    SELECT 1 FROM public.notifications
    WHERE user_id = NEW.assignee_id AND task_id = NEW.task_id
      AND message LIKE 'Você faz parte do fluxo%'
  ) THEN
    RETURN NEW;
  END IF;

  -- Ativa = tem uma etapa aberta que é a primeira do fluxo ainda não concluído.
  SELECT EXISTS (
    SELECT 1 FROM public.task_flow_steps s
    WHERE s.task_id = NEW.task_id AND s.assignee_id = NEW.assignee_id AND s.done = false
      AND s.position = (
        SELECT min(w.position) FROM public.task_flow_steps w
        WHERE w.task_id = NEW.task_id AND w.done = false
      )
  ) INTO _is_active;

  SELECT title INTO _task_title FROM public.tasks WHERE id = NEW.task_id;

  _message := 'Você faz parte do fluxo da tarefa "' || coalesce(_task_title, '') || '"'
    || CASE WHEN _is_active THEN '. Sua etapa já está ativa.' ELSE '. Confira suas etapas.' END;

  INSERT INTO public.notifications (user_id, type, task_id, message, created_by)
  VALUES (NEW.assignee_id, 'assigned', NEW.task_id, _message, auth.uid());

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS task_flow_steps_member_notify ON public.task_flow_steps;
CREATE TRIGGER task_flow_steps_member_notify
  AFTER INSERT ON public.task_flow_steps
  FOR EACH ROW
  EXECUTE FUNCTION public.task_flow_steps_member_notify();

-- A notificação de "liberada" agora só dispara na conclusão de uma etapa.
-- Na inserção, a notificação de "faz parte" já cobre a pessoa.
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
  IF NOT (NEW.done AND NOT OLD.done) THEN
    RETURN NEW;
  END IF;

  SELECT * INTO _next FROM public.task_flow_steps
  WHERE task_id = NEW.task_id AND position > NEW.position AND done = false
  ORDER BY position LIMIT 1;
  IF NOT FOUND OR _next.assignee_id IS NULL THEN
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

-- O trigger antigo de INSERT não é mais necessário (a função agora só trata conclusão).
DROP TRIGGER IF EXISTS task_flow_steps_notify_insert ON public.task_flow_steps;

REVOKE ALL ON FUNCTION public.task_flow_steps_member_notify() FROM PUBLIC, anon, authenticated;
