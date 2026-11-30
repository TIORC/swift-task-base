-- ============================================================================
-- Hipocampo: Tutoriais do cofre
--
-- Lista de tutoriais que os membros do cofre podem criar e excluir.
-- Segue o padrão do cofre: a tabela não tem policies e tudo passa pelas
-- funções abaixo, que exigem membro (hippocampus_vault_check_member).
-- Não exige a palavra-chave do cofre: o conteúdo não é sigiloso.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.hippocampus_tutorials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hippocampus_tutorials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hippocampus_tutorials FROM PUBLIC, anon, authenticated;

-- Lista os tutoriais (mais recentes primeiro)
CREATE OR REPLACE FUNCTION public.hippocampus_tutorials_list()
RETURNS SETOF public.hippocampus_tutorials
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.hippocampus_vault_check_member();
  RETURN QUERY
    SELECT * FROM public.hippocampus_tutorials ORDER BY created_at DESC;
END;
$function$;

-- Adiciona um tutorial
CREATE OR REPLACE FUNCTION public.hippocampus_tutorials_add(p_title text, p_body text)
RETURNS public.hippocampus_tutorials
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _row public.hippocampus_tutorials;
BEGIN
  PERFORM public.hippocampus_vault_check_member();

  IF length(trim(coalesce(p_title, ''))) = 0 THEN
    RAISE EXCEPTION 'O tutorial precisa de um título';
  END IF;

  INSERT INTO public.hippocampus_tutorials (title, body, created_by)
  VALUES (trim(p_title), coalesce(p_body, ''), auth.uid())
  RETURNING * INTO _row;

  RETURN _row;
END;
$function$;

-- Exclui um tutorial
CREATE OR REPLACE FUNCTION public.hippocampus_tutorials_delete(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.hippocampus_vault_check_member();
  DELETE FROM public.hippocampus_tutorials WHERE id = p_id;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.hippocampus_tutorials_list() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hippocampus_tutorials_add(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hippocampus_tutorials_delete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hippocampus_tutorials_list() TO authenticated;
GRANT EXECUTE ON FUNCTION public.hippocampus_tutorials_add(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hippocampus_tutorials_delete(uuid) TO authenticated;
