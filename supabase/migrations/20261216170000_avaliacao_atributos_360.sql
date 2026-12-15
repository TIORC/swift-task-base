-- ============================================================================
-- Avaliação 360° dos atributos (ciclos trimestrais)
--
-- - Cada participante avalia os colegas (não a si mesmo) nos 8 atributos, nota 1 a 5.
-- - Uma avaliação por avaliador, por colega, por ciclo (chave primária). Reenviar substitui.
-- - Notas individuais: só o próprio avaliador (e admin) lê. O colaborador avaliado só lê
--   a média consolidada (eval_results), e só depois que o ciclo fecha.
-- - Média = média aritmética de todas as notas válidas. Só publica com 5 ou mais avaliações.
-- - Conversão para a escala RPG: score100 = média × 20 (1 → 20, 5 → 100).
-- - Ao fechar o ciclo, os resultados são congelados. Correções em ciclo fechado geram
--   registro em eval_audit e recalculam o ciclo.
-- - Independente do XP: nada aqui concede ou retira XP.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.eval_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  CHECK (ends_on >= starts_on)
);
-- No máximo um ciclo aberto por vez.
CREATE UNIQUE INDEX IF NOT EXISTS eval_cycles_one_open ON public.eval_cycles ((status)) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS public.eval_cycle_participants (
  cycle_id uuid NOT NULL REFERENCES public.eval_cycles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  PRIMARY KEY (cycle_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.eval_scores (
  cycle_id uuid NOT NULL REFERENCES public.eval_cycles(id) ON DELETE CASCADE,
  evaluator_id uuid NOT NULL,
  evaluated_id uuid NOT NULL,
  attribute text NOT NULL CHECK (attribute IN (
    'comunicacao', 'colaboracao', 'responsabilidade', 'proatividade',
    'organizacao', 'conhecimento_tecnico', 'resolucao_problemas', 'inteligencia_emocional')),
  score integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cycle_id, evaluator_id, evaluated_id, attribute),
  CHECK (evaluator_id <> evaluated_id)
);

CREATE TABLE IF NOT EXISTS public.eval_results (
  cycle_id uuid NOT NULL REFERENCES public.eval_cycles(id) ON DELETE CASCADE,
  evaluated_id uuid NOT NULL,
  attribute text NOT NULL,
  valid_count integer NOT NULL DEFAULT 0,
  avg_score numeric(4,2),
  score100 integer,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cycle_id, evaluated_id, attribute)
);

CREATE TABLE IF NOT EXISTS public.eval_audit (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor uuid,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- ---------- RLS ----------
ALTER TABLE public.eval_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eval_cycle_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eval_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eval_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eval_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eval_cycles view" ON public.eval_cycles;
CREATE POLICY "eval_cycles view" ON public.eval_cycles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "eval_participants view" ON public.eval_cycle_participants;
CREATE POLICY "eval_participants view" ON public.eval_cycle_participants FOR SELECT TO authenticated USING (true);

-- Avaliador lê só as próprias notas (para saber o que já enviou); admin lê tudo.
DROP POLICY IF EXISTS "eval_scores own view" ON public.eval_scores;
CREATE POLICY "eval_scores own view" ON public.eval_scores FOR SELECT TO authenticated
  USING (evaluator_id = auth.uid());
DROP POLICY IF EXISTS "eval_scores admin view" ON public.eval_scores;
CREATE POLICY "eval_scores admin view" ON public.eval_scores FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Colaborador lê a própria média consolidada; admin lê tudo.
DROP POLICY IF EXISTS "eval_results view" ON public.eval_results;
CREATE POLICY "eval_results view" ON public.eval_results FOR SELECT TO authenticated
  USING (evaluated_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "eval_audit admin view" ON public.eval_audit;
CREATE POLICY "eval_audit admin view" ON public.eval_audit FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
-- Sem políticas de escrita: tudo passa pelas funções abaixo.

-- ---------- Funções ----------

-- Lista fixa de atributos (ordem de exibição).
CREATE OR REPLACE FUNCTION public._eval_attrs()
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT ARRAY['comunicacao', 'colaboracao', 'responsabilidade', 'proatividade',
               'organizacao', 'conhecimento_tecnico', 'resolucao_problemas', 'inteligencia_emocional']::text[];
$fn$;

-- Recalcula os resultados de um ciclo. Só é chamada ao fechar e em correções de ciclo fechado.
CREATE OR REPLACE FUNCTION public._eval_recompute(_cycle uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  DELETE FROM public.eval_results WHERE cycle_id = _cycle;

  INSERT INTO public.eval_results (cycle_id, evaluated_id, attribute, valid_count, avg_score, score100)
  SELECT p.cycle_id, p.user_id, a.attr,
         COALESCE(s.n, 0),
         CASE WHEN COALESCE(s.n, 0) >= 5 THEN ROUND(s.avg_v, 2) END,
         CASE WHEN COALESCE(s.n, 0) >= 5 THEN ROUND(s.avg_v * 20)::int END
  FROM public.eval_cycle_participants p
  CROSS JOIN unnest(public._eval_attrs()) AS a(attr)
  LEFT JOIN (
    SELECT sc.evaluated_id, sc.attribute, COUNT(*)::int AS n, AVG(sc.score)::numeric AS avg_v
    FROM public.eval_scores sc
    WHERE sc.cycle_id = _cycle
    GROUP BY sc.evaluated_id, sc.attribute
  ) s ON s.evaluated_id = p.user_id AND s.attribute = a.attr
  WHERE p.cycle_id = _cycle;
END;
$fn$;

-- Abre um ciclo (admin).
CREATE OR REPLACE FUNCTION public.eval_open_cycle(_title text, _starts date, _ends date, _participants uuid[])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem abrir ciclos';
  END IF;
  IF _participants IS NULL OR cardinality(_participants) < 2 THEN
    RAISE EXCEPTION 'Informe pelo menos 2 participantes';
  END IF;

  INSERT INTO public.eval_cycles (title, starts_on, ends_on)
  VALUES (_title, _starts, _ends)
  RETURNING id INTO _id;

  INSERT INTO public.eval_cycle_participants (cycle_id, user_id)
  SELECT _id, u FROM unnest(_participants) AS u
  ON CONFLICT DO NOTHING;

  INSERT INTO public.eval_audit (actor, action, details)
  VALUES (auth.uid(), 'open_cycle', jsonb_build_object('cycle_id', _id, 'title', _title));

  RETURN _id;
END;
$fn$;

-- Avaliador envia (ou reenvia, substituindo) as notas de um colega no ciclo aberto.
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

-- Fecha o ciclo e congela os resultados (admin).
CREATE OR REPLACE FUNCTION public.eval_close_cycle(_cycle uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem fechar ciclos';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.eval_cycles WHERE id = _cycle AND status = 'open') THEN
    RAISE EXCEPTION 'Ciclo não está aberto';
  END IF;

  UPDATE public.eval_cycles SET status = 'closed', closed_at = now() WHERE id = _cycle;
  PERFORM public._eval_recompute(_cycle);

  INSERT INTO public.eval_audit (actor, action, details)
  VALUES (auth.uid(), 'close_cycle', jsonb_build_object('cycle_id', _cycle));
END;
$fn$;

-- Correção administrativa de uma nota (admin). Exige motivo e registra antes/depois.
CREATE OR REPLACE FUNCTION public.eval_admin_correct_score(
  _cycle uuid, _evaluator uuid, _evaluated uuid, _attribute text, _score integer, _motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _old integer;
  _closed boolean;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem corrigir notas';
  END IF;
  IF _motivo IS NULL OR btrim(_motivo) = '' THEN
    RAISE EXCEPTION 'Informe o motivo da correção';
  END IF;
  IF _score IS NULL OR _score NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Nota deve ser de 1 a 5';
  END IF;
  IF NOT (_attribute = ANY(public._eval_attrs())) THEN
    RAISE EXCEPTION 'Atributo inválido';
  END IF;

  SELECT score INTO _old FROM public.eval_scores
  WHERE cycle_id = _cycle AND evaluator_id = _evaluator AND evaluated_id = _evaluated AND attribute = _attribute;

  INSERT INTO public.eval_scores (cycle_id, evaluator_id, evaluated_id, attribute, score, updated_at)
  VALUES (_cycle, _evaluator, _evaluated, _attribute, _score, now())
  ON CONFLICT (cycle_id, evaluator_id, evaluated_id, attribute)
  DO UPDATE SET score = EXCLUDED.score, updated_at = now();

  INSERT INTO public.eval_audit (actor, action, details)
  VALUES (auth.uid(), 'correct_score', jsonb_build_object(
    'cycle_id', _cycle, 'evaluator_id', _evaluator, 'evaluated_id', _evaluated,
    'attribute', _attribute, 'before', _old, 'after', _score, 'motivo', _motivo));

  SELECT status = 'closed' INTO _closed FROM public.eval_cycles WHERE id = _cycle;
  IF _closed THEN
    PERFORM public._eval_recompute(_cycle);
  END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION public._eval_recompute(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.eval_open_cycle(text, date, date, uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eval_submit_scores(uuid, uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eval_close_cycle(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eval_admin_correct_score(uuid, uuid, uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eval_open_cycle(text, date, date, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eval_submit_scores(uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eval_close_cycle(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eval_admin_correct_score(uuid, uuid, uuid, text, integer, text) TO authenticated;
