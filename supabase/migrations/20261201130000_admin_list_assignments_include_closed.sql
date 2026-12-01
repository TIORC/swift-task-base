-- Lista de itens do colaborador: inclui opção de mostrar concluídos/descartados.
-- Mantém os itens do Kanban (kanban_task_assignees) e de automações.

DROP FUNCTION IF EXISTS public.admin_list_user_assignments(uuid);

CREATE OR REPLACE FUNCTION public.admin_list_user_assignments(_user_id uuid, _include_closed boolean DEFAULT false)
RETURNS TABLE (kind text, id uuid, title text, status text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  RETURN QUERY
  SELECT 'task'::text, t.id, t.title, t.status::text
  FROM public.tasks t
  WHERE t.assigned_to = _user_id
    AND (_include_closed OR t.status::text <> 'done');

  RETURN QUERY
  SELECT 'kanban'::text, k.id, k.title, k.status::text
  FROM public.kanban_tasks k
  JOIN public.kanban_task_assignees ka ON ka.task_id = k.id
  WHERE ka.user_id = _user_id
    AND (_include_closed OR k.status::text NOT IN ('done', 'discarded'));

  RETURN QUERY
  SELECT DISTINCT 'automation'::text, a.id, a.title, a.status::text
  FROM public.automations a
  LEFT JOIN public.automation_assignees aa ON aa.automation_id = a.id AND aa.user_id = _user_id
  WHERE (a.assigned_to = _user_id OR aa.user_id IS NOT NULL)
    AND (_include_closed OR a.status NOT IN ('done', 'discarded'));
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_list_user_assignments(uuid, boolean) TO authenticated;
