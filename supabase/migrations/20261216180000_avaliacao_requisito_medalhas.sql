-- ============================================================================
-- Avaliar colegas exige ao menos 5 medalhas no ano (medals_year da gamificação).
-- Checagem no banco, que é quem vale; a tela só espelha a regra.
-- Mesma função de 20261216170000, com a checagem de medalhas incluída.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.eval_submit_scores(_cycle uuid, _evaluated uuid, _scores jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _attr text;
  _val text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;
  IF COALESCE((SELECT c.medals_year FROM public._gamification_stats_compute() c WHERE c.user_id = auth.uid()), 0) < 5 THEN
    RAISE EXCEPTION 'É preciso ter pelo menos 5 medalhas no ano para avaliar colegas';
  END IF;
  IF _evaluated = auth.uid() THEN
    RAISE EXCEPTION 'Não é permitido avaliar a si mesmo';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.eval_cycles WHERE id = _cycle AND status = 'open') THEN
    RAISE EXCEPTION 'Este ciclo não está aberto para avaliações';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.eval_cycle_participants WHERE cycle_id = _cycle AND user_id = auth.uid())
     OR NOT EXISTS (SELECT 1 FROM public.eval_cycle_participants WHERE cycle_id = _cycle AND user_id = _evaluated) THEN
    RAISE EXCEPTION 'Colaborador não participa deste ciclo';
  END IF;
  IF jsonb_typeof(_scores) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Formato de notas inválido';
  END IF;

  FOREACH _attr IN ARRAY public._eval_attrs() LOOP
    _val := _scores ->> _attr;
    IF _val IS NULL THEN
      RAISE EXCEPTION 'Informe a nota de todos os atributos';
    END IF;
    IF _val !~ '^[1-5]$' THEN
      RAISE EXCEPTION 'Nota inválida em %: use de 1 a 5', _attr;
    END IF;

    INSERT INTO public.eval_scores (cycle_id, evaluator_id, evaluated_id, attribute, score, updated_at)
    VALUES (_cycle, auth.uid(), _evaluated, _attr, _val::int, now())
    ON CONFLICT (cycle_id, evaluator_id, evaluated_id, attribute)
    DO UPDATE SET score = EXCLUDED.score, updated_at = now();
  END LOOP;
END;
$fn$;

REVOKE ALL ON FUNCTION public.eval_submit_scores(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eval_submit_scores(uuid, uuid, jsonb) TO authenticated;
