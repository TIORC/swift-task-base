-- ============================================================================
-- Trilha "Guardião do Suporte": 15 níveis cumulativos, de 10 a 50.000 chamados.
--
-- Mesmo modelo da trilha de Automação (20261216150000):
--  - Conta chamados concluídos (tasks.status = 'done', título "[Chamado]...") do responsável.
--    Mesma regra de gamification_stats.chamados_done. Cancelados/invalidados ficam como
--    'discarded' e não entram na contagem.
--  - Cada nível gera uma linha em support_trail_unlocks (chave: pessoa + nível). Essa chave
--    impede XP duplicado e guarda o histórico de conquistas.
--  - O XP do nível vai para xp_ledger no mesmo momento, uma única vez.
--  - Correção: se um chamado sair de 'done' ou mudar de responsável, a contagem se recalcula;
--    níveis já conquistados e XP recebido permanecem.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.support_trail_unlocks (
  user_id uuid NOT NULL,
  level integer NOT NULL CHECK (level BETWEEN 1 AND 15),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level)
);

ALTER TABLE public.support_trail_unlocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "support_trail_unlocks view" ON public.support_trail_unlocks;
CREATE POLICY "support_trail_unlocks view" ON public.support_trail_unlocks
  FOR SELECT TO authenticated USING (true);
-- Sem política de escrita: só a função abaixo grava.

CREATE OR REPLACE FUNCTION public._sync_support_trail(_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _count integer;
  _lvl record;
  _inserted integer;
BEGIN
  IF _uid IS NULL THEN
    RETURN;
  END IF;

  SELECT COUNT(DISTINCT t.id)::int INTO _count
  FROM public.tasks t
  WHERE t.assigned_to = _uid
    AND t.status = 'done'
    AND t.title ILIKE '[Chamado]%';

  FOR _lvl IN
    SELECT * FROM (VALUES
      (1,  'Aprendiz do Suporte',            10,     20),
      (2,  'Atendente de Suporte',           50,     30),
      (3,  'Atendente de Elite',            150,     50),
      (4,  'Técnico Experiente',            300,     75),
      (5,  'Especialista em Suporte',       500,    100),
      (6,  'Mestre do Help Desk',          1000,    150),
      (7,  'Guardião da Tecnologia',       2000,    200),
      (8,  'Protetor dos Sistemas',        3500,    250),
      (9,  'Veterano do Suporte',          5000,    300),
      (10, 'Comandante do Help Desk',      7500,    400),
      (11, 'Lenda do Atendimento',        10000,    500),
      (12, 'Guardião Supremo',            15000,    600),
      (13, 'Mestre da Infraestrutura',    20000,    750),
      (14, 'Herói da Tecnologia',         35000,   1000),
      (15, 'Lenda Suprema do Suporte',    50000,   2000)
    ) AS t(level, title, requisito, xp)
  LOOP
    CONTINUE WHEN _count < _lvl.requisito;

    INSERT INTO public.support_trail_unlocks (user_id, level)
    VALUES (_uid, _lvl.level)
    ON CONFLICT (user_id, level) DO NOTHING;

    GET DIAGNOSTICS _inserted = ROW_COUNT;
    IF _inserted > 0 THEN
      INSERT INTO public.xp_ledger (user_id, source, ref_id, amount, reason, created_by)
      VALUES (_uid, 'support_trail',
              md5('support_trail:' || _uid::text || ':' || _lvl.level::text)::uuid,
              _lvl.xp, 'Conquista: ' || _lvl.title, auth.uid());
    END IF;
  END LOOP;
END;
$fn$;

-- Mudança em um chamado (status, responsável ou título): recalcula o responsável anterior e o atual.
CREATE OR REPLACE FUNCTION public._trg_support_trail_tasks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public._sync_support_trail(OLD.assigned_to);
    RETURN NULL;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
     OR NEW.title IS DISTINCT FROM OLD.title THEN
    PERFORM public._sync_support_trail(OLD.assigned_to);
    PERFORM public._sync_support_trail(NEW.assigned_to);
  END IF;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_support_trail_tasks ON public.tasks;
CREATE TRIGGER trg_support_trail_tasks
  AFTER UPDATE OF status, assigned_to, title ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_support_trail_tasks();

DROP TRIGGER IF EXISTS trg_support_trail_tasks_delete ON public.tasks;
CREATE TRIGGER trg_support_trail_tasks_delete
  AFTER DELETE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_support_trail_tasks();

-- Carga inicial: aplica a trilha a quem já tem chamados concluídos com responsável identificado.
DO $$
DECLARE
  _u uuid;
BEGIN
  FOR _u IN
    SELECT DISTINCT assigned_to FROM public.tasks
    WHERE status = 'done' AND title ILIKE '[Chamado]%' AND assigned_to IS NOT NULL
  LOOP
    PERFORM public._sync_support_trail(_u);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public._sync_support_trail(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_support_trail_tasks() FROM PUBLIC, anon, authenticated;
