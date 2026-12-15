-- ============================================================================
-- Ranking/gamificação lidos de um snapshot semanal (sábado, 03:00 de Brasília).
--
-- Antes: gamification_stats() recalculava tudo a cada carregamento do ranking.
-- Agora: um job (pg_cron) grava o resultado de _gamification_stats_compute() aos sábados,
-- e gamification_stats() só lê o snapshot mais recente. Os últimos 12 snapshots ficam guardados.
--
-- Efeito: XP, tarefas, automações, chamados e medalhas exibidos no ranking e na ficha são
-- da última gravação (sábado). Trilhas e conquistas continuam gravando na hora no banco,
-- mas o número exibido na ficha só atualiza no sábado.
-- Admin pode gerar um snapshot fora do sábado chamando gamification_snapshot_take().
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gamification_snapshots (
  id bigserial PRIMARY KEY,
  taken_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

-- Sem políticas: só as funções abaixo (SECURITY DEFINER) leem e gravam.
ALTER TABLE public.gamification_snapshots ENABLE ROW LEVEL SECURITY;

-- Gera um snapshot. Chamada pelo cron (sem usuário logado) ou por admin.
CREATE OR REPLACE FUNCTION public.gamification_snapshot_take()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _at timestamptz := now();
  _data jsonb;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem gerar snapshot fora do agendamento';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(c)), '[]'::jsonb) INTO _data
  FROM public._gamification_stats_compute() c;

  INSERT INTO public.gamification_snapshots (taken_at, data) VALUES (_at, _data);

  DELETE FROM public.gamification_snapshots
  WHERE id NOT IN (SELECT id FROM public.gamification_snapshots ORDER BY taken_at DESC LIMIT 12);

  RETURN _at;
END;
$fn$;

-- Leitura do ranking: mesmas colunas de antes, mais snapshot_at para mostrar a data dos dados.
DROP FUNCTION IF EXISTS public.gamification_stats();
CREATE OR REPLACE FUNCTION public.gamification_stats()
RETURNS TABLE(
  user_id uuid, full_name text, avatar_url text,
  tasks_done integer, chamados_done integer, automations_done integer,
  seed_xp integer, ledger_xp integer, total_xp integer,
  medals_month integer, medals_year integer, medal_months jsonb,
  snapshot_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT
    (r->>'user_id')::uuid,
    r->>'full_name',
    r->>'avatar_url',
    (r->>'tasks_done')::integer,
    (r->>'chamados_done')::integer,
    (r->>'automations_done')::integer,
    (r->>'seed_xp')::integer,
    (r->>'ledger_xp')::integer,
    (r->>'total_xp')::integer,
    (r->>'medals_month')::integer,
    (r->>'medals_year')::integer,
    r->'medal_months',
    s.taken_at
  FROM public.gamification_snapshots s
  CROSS JOIN LATERAL jsonb_array_elements(s.data) AS r
  WHERE s.id = (SELECT id FROM public.gamification_snapshots ORDER BY taken_at DESC LIMIT 1);
$fn$;

REVOKE ALL ON FUNCTION public.gamification_snapshot_take() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gamification_snapshot_take() TO authenticated;
REVOKE ALL ON FUNCTION public.gamification_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gamification_stats() TO authenticated;

-- Primeiro snapshot já na migration, para o ranking ter dados antes do primeiro sábado.
SELECT public.gamification_snapshot_take();

-- Agendamento: todo sábado às 06:00 UTC (03:00 em Brasília).
DO $$
BEGIN
  PERFORM cron.unschedule('gamification-snapshot-sabado');
EXCEPTION WHEN OTHERS THEN
  NULL; -- job ainda não existe
END $$;

SELECT cron.schedule(
  'gamification-snapshot-sabado',
  '0 6 * * 6',
  $$SELECT public.gamification_snapshot_take()$$
);
