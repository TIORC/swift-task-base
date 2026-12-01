-- Transferência de tarefas entre colaboradores (somente administradores).
-- Cobre: tasks.assigned_to, kanban_task_assignees e automations (assigned_to + automation_assignees).

CREATE OR REPLACE FUNCTION public.admin_list_user_assignments(_user_id uuid)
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
    AND t.status::text NOT IN ('done');

  RETURN QUERY
  SELECT 'kanban'::text, k.id, k.title, k.status::text
  FROM public.kanban_tasks k
  JOIN public.kanban_task_assignees ka ON ka.task_id = k.id
  WHERE ka.user_id = _user_id
    AND k.status::text NOT IN ('done', 'discarded');

  RETURN QUERY
  SELECT DISTINCT 'automation'::text, a.id, a.title, a.status::text
  FROM public.automations a
  LEFT JOIN public.automation_assignees aa ON aa.automation_id = a.id AND aa.user_id = _user_id
  WHERE (a.assigned_to = _user_id OR aa.user_id IS NOT NULL)
    AND a.status NOT IN ('done', 'discarded');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_transfer_assignments(_from uuid, _to uuid, _items jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item jsonb;
  kind text;
  item_id uuid;
  moved integer := 0;
  n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _from IS NULL OR _to IS NULL OR _from = _to THEN
    RAISE EXCEPTION 'Colaborador de origem e destino devem ser diferentes';
  END IF;

  FOR item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    kind := item->>'kind';
    item_id := (item->>'id')::uuid;

    IF kind = 'task' THEN
      UPDATE public.tasks SET assigned_to = _to, updated_at = now()
      WHERE id = item_id AND assigned_to = _from;
      GET DIAGNOSTICS n = ROW_COUNT;
      moved := moved + n;

    ELSIF kind = 'kanban' THEN
      INSERT INTO public.kanban_task_assignees (task_id, user_id)
      SELECT item_id, _to
      WHERE EXISTS (SELECT 1 FROM public.kanban_task_assignees WHERE task_id = item_id AND user_id = _from)
      ON CONFLICT (task_id, user_id) DO NOTHING;
      DELETE FROM public.kanban_task_assignees WHERE task_id = item_id AND user_id = _from;
      GET DIAGNOSTICS n = ROW_COUNT;
      moved := moved + n;

    ELSIF kind = 'automation' THEN
      UPDATE public.automations SET assigned_to = _to, updated_at = now()
      WHERE id = item_id AND assigned_to = _from;
      INSERT INTO public.automation_assignees (automation_id, user_id)
      SELECT item_id, _to
      WHERE EXISTS (SELECT 1 FROM public.automation_assignees WHERE automation_id = item_id AND user_id = _from)
      ON CONFLICT (automation_id, user_id) DO NOTHING;
      DELETE FROM public.automation_assignees WHERE automation_id = item_id AND user_id = _from;
      GET DIAGNOSTICS n = ROW_COUNT;
      moved := moved + n;
    END IF;
  END LOOP;

  RETURN moved;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_list_user_assignments(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_transfer_assignments(uuid, uuid, jsonb) TO authenticated;
