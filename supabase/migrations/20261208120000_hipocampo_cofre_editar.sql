-- Permite editar um item do cofre do Hipocampo.
-- Exige a palavra-chave, como as demais funções do cofre.

CREATE OR REPLACE FUNCTION public.hippocampus_vault_update(p_keyword text, p_id uuid, p_title text, p_content text)
RETURNS public.hippocampus_vault_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _row public.hippocampus_vault_items;
BEGIN
  PERFORM public.hippocampus_vault_verify(p_keyword);

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'O conteúdo não pode ficar vazio';
  END IF;

  UPDATE public.hippocampus_vault_items
  SET title = nullif(trim(coalesce(p_title, '')), ''),
      content = p_content,
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO _row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item não encontrado no cofre';
  END IF;

  RETURN _row;
END;
$function$;

REVOKE ALL ON FUNCTION public.hippocampus_vault_update(text, uuid, text, text) FROM PUBLIC;
