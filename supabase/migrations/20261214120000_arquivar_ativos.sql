-- ============================================================================
-- Almoxarifado: arquivar só os ativos (patrimônios) no Container
--
-- arquivar_ativos() copia TODOS os registros de inventory_assets para um lote
-- em inventory_container (JSON) e só depois apaga esses registros. Itens,
-- categorias, locais, departamentos, colaboradores, movimentações e
-- solicitações continuam no almoxarifado.
-- Permissão: mesma lista de e-mails de arquivar_almoxarifado().
-- ============================================================================

CREATE OR REPLACE FUNCTION public.arquivar_ativos()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  _snapshot jsonb;
  _count integer;
  _id uuid;
BEGIN
  IF _email NOT IN (
    'angel.kauan@orcoma.com.br',
    'sofia.nardes@orcoma.com.br',
    'welder@orcoma.com.br',
    'timaracas@orcoma.com.br'
  ) THEN
    RAISE EXCEPTION 'Sem permissão para arquivar os ativos';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb), count(*)::integer
    INTO _snapshot, _count
  FROM public.inventory_assets t;

  IF _count = 0 THEN
    RETURN jsonb_build_object('id', NULL, 'counts', jsonb_build_object('inventory_assets', 0));
  END IF;

  INSERT INTO public.inventory_container (performed_by, performed_by_email, counts, snapshot)
  VALUES (
    auth.uid(),
    _email,
    jsonb_build_object('inventory_assets', _count),
    jsonb_build_object('inventory_assets', _snapshot)
  )
  RETURNING id INTO _id;

  -- Apagar um ativo zera asset_id nas movimentações ligadas a ele (ON DELETE SET NULL).
  -- Esse UPDATE dispararia trg_apply_movement, que reaplica a movimentação ao estoque
  -- (erro "Quantidade indisponível" ou contagem duplicada). Por isso a trigger fica desligada
  -- só durante o DELETE: o estoque não muda, pois os itens continuam os mesmos.
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_apply_movement' AND tgrelid = 'public.inventory_movements'::regclass
  ) THEN
    ALTER TABLE public.inventory_movements DISABLE TRIGGER trg_apply_movement;
    DELETE FROM public.inventory_assets WHERE true;
    ALTER TABLE public.inventory_movements ENABLE TRIGGER trg_apply_movement;
  ELSE
    DELETE FROM public.inventory_assets WHERE true;
  END IF;

  RETURN jsonb_build_object('id', _id, 'counts', jsonb_build_object('inventory_assets', _count));
END;
$function$;

REVOKE ALL ON FUNCTION public.arquivar_ativos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.arquivar_ativos() TO authenticated;
