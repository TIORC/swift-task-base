-- ============================================================================
-- Trilha "Mestre da Automação": 4 níveis desbloqueados automaticamente.
--
--   1 Novato em Automações        5 automações  +25 XP
--   2 Aspirante em Automações    10 automações  +50 XP
--   3 Especialista em Automações 40 automações +100 XP
--   4 Mestre da Automação       100 automações +250 XP
--
-- Regras:
--  - Conta só automações com status 'completed', uma vez por automação e por pessoa.
--  - Cada nível gera uma linha em automation_trail_unlocks (chave: pessoa + nível).
--    Essa chave impede XP duplicado e guarda o histórico de níveis já conquistados.
--  - O XP do nível vai para xp_ledger no mesmo momento, uma única vez.
--  - Correção: se uma automação for cancelada ou voltar de 'completed', a contagem
--    cai, mas os níveis já conquistados e o XP recebido ficam registrados.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.automation_trail_unlocks (
  user_id uuid NOT NULL,
  level integer NOT NULL CHECK (level BETWEEN 1 AND 4),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level)
);

ALTER TABLE public.automation_trail_unlocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_trail_unlocks view" ON public.automation_trail_unlocks;
CREATE POLICY "automation_trail_unlocks view" ON public.automation_trail_unlocks
  FOR SELECT TO authenticated USING (true);
-- Sem política de escrita: só a função abaixo grava.

-- Recalcula a contagem de uma pessoa e concede os níveis que ela alcançou.
CREATE OR REPLACE FUNCTION public._sync_automation_trail(_uid uuid)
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

  SELECT COUNT(DISTINCT a.id)::int INTO _count
  FROM public.automations a
  WHERE a.status = 'completed'
    AND (
      EXISTS (SELECT 1 FROM public.automation_assignees aa
               WHERE aa.automation_id = a.id AND aa.user_id = _uid)
      OR (a.assigned_to = _uid
          AND NOT EXISTS (SELECT 1 FROM public.automation_assignees x WHERE x.automation_id = a.id))
    );

  FOR _lvl IN
    SELECT * FROM (VALUES
      (1, 'Novato em Automações',       5,   25),
      (2, 'Aspirante em Automações',   10,   50),
      (3, 'Especialista em Automações', 40, 100),
      (4, 'Mestre da Automação',       100, 250)
    ) AS t(level, title, requisito, xp)
  LOOP
    CONTINUE WHEN _count < _lvl.requisito;

    INSERT INTO public.automation_trail_unlocks (user_id, level)
    VALUES (_uid, _lvl.level)
    ON CONFLICT (user_id, level) DO NOTHING;

    GET DIAGNOSTICS _inserted = ROW_COUNT;
    IF _inserted > 0 THEN
      INSERT INTO public.xp_ledger (user_id, source, ref_id, amount, reason, created_by)
      VALUES (_uid, 'automation_trail',
              md5('automation_trail:' || _uid::text || ':' || _lvl.level::text)::uuid,
              _lvl.xp, 'Conquista: ' || _lvl.title, auth.uid());
    END IF;
  END LOOP;
END;
$fn$;

-- Mudança de status ou de responsável numa automação: recalcula quem é responsável por ela.
CREATE OR REPLACE FUNCTION public._trg_automation_trail_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _u uuid;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    FOR _u IN
      SELECT aa.user_id FROM public.automation_assignees aa WHERE aa.automation_id = NEW.id
      UNION SELECT NEW.assigned_to
      UNION SELECT OLD.assigned_to
    LOOP
      PERFORM public._sync_automation_trail(_u);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$fn$;

-- Responsável adicionado ou removido de uma automação.
CREATE OR REPLACE FUNCTION public._trg_automation_trail_assignees()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public._sync_automation_trail(OLD.user_id);
  ELSE
    PERFORM public._sync_automation_trail(NEW.user_id);
  END IF;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_automation_trail_status ON public.automations;
CREATE TRIGGER trg_automation_trail_status
  AFTER UPDATE OF status, assigned_to ON public.automations
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_automation_trail_status();

DROP TRIGGER IF EXISTS trg_automation_trail_assignees ON public.automation_assignees;
CREATE TRIGGER trg_automation_trail_assignees
  AFTER INSERT OR DELETE ON public.automation_assignees
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_automation_trail_assignees();

-- Carga inicial: aplica a trilha a quem já tem automações concluídas.
DO $$
DECLARE
  _u uuid;
BEGIN
  FOR _u IN
    SELECT DISTINCT user_id FROM public.automation_assignees
    UNION SELECT DISTINCT assigned_to FROM public.automations WHERE assigned_to IS NOT NULL
  LOOP
    PERFORM public._sync_automation_trail(_u);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public._sync_automation_trail(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_automation_trail_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_automation_trail_assignees() FROM PUBLIC, anon, authenticated;
