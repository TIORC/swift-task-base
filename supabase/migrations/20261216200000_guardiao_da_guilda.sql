-- ============================================================================
-- Conquista "Guardião da Guilda": ajudar 20 colaboradores diferentes (+80 XP).
--
--  - Qualquer colaborador registra uma ajuda prestada a outro colaborador
--    (guild_help_register). O ajudante é sempre auth.uid(); não há como registrar em nome de outro.
--  - Nasce 'pendente'. Só um administrador aprova ou rejeita (guild_help_review).
--  - Só ajudas 'aprovado' contam. Conta-se a PESSOA ajudada distinta: 20 pessoas diferentes.
--  - Não é permitido ajudar a si mesmo, nem repetir a mesma pessoa enquanto há um registro
--    pendente ou aprovado dela (índice único parcial). Rejeitados não bloqueiam novo registro.
--  - Ao chegar a 20, grava a data em guild_guardian_unlocks, lança +80 XP no xp_ledger e avisa
--    por notificação. Uma única vez por pessoa, como as trilhas.
-- ============================================================================

-- 1) Registros de ajuda ----------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.guild_help_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  helper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  helped_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 500),
  department text CHECK (department IS NULL OR char_length(department) <= 80),
  help_date date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'rejeitado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  CONSTRAINT guild_help_not_self CHECK (helper_id <> helped_id)
);

-- Mesma pessoa ajudada só conta uma vez: no máximo um registro pendente/aprovado por par.
CREATE UNIQUE INDEX IF NOT EXISTS guild_help_unique_active
  ON public.guild_help_records (helper_id, helped_id)
  WHERE status IN ('pendente', 'aprovado');

CREATE INDEX IF NOT EXISTS guild_help_helper_status_idx
  ON public.guild_help_records (helper_id, status);

ALTER TABLE public.guild_help_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guild_help view" ON public.guild_help_records;
CREATE POLICY "guild_help view" ON public.guild_help_records
  FOR SELECT TO authenticated
  USING (
    helper_id = auth.uid()
    OR helped_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );
-- Sem políticas de escrita: a gravação passa pelas funções abaixo.

GRANT SELECT ON public.guild_help_records TO authenticated;
GRANT ALL ON public.guild_help_records TO service_role;

-- 2) Desbloqueio (histórico de quando a conquista foi conquistada) --------------

CREATE TABLE IF NOT EXISTS public.guild_guardian_unlocks (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.guild_guardian_unlocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guild_guardian_unlocks view" ON public.guild_guardian_unlocks;
CREATE POLICY "guild_guardian_unlocks view" ON public.guild_guardian_unlocks
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.guild_guardian_unlocks TO authenticated;
GRANT ALL ON public.guild_guardian_unlocks TO service_role;

-- 3) Recalcula o ajudante e concede a conquista quando chega a 20 pessoas --------

CREATE OR REPLACE FUNCTION public._sync_guild_guardian(_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _count integer;
  _inserted integer;
BEGIN
  IF _uid IS NULL THEN
    RETURN;
  END IF;

  SELECT COUNT(DISTINCT h.helped_id)::int INTO _count
  FROM public.guild_help_records h
  WHERE h.helper_id = _uid AND h.status = 'aprovado';

  IF _count < 20 THEN
    RETURN;
  END IF;

  INSERT INTO public.guild_guardian_unlocks (user_id)
  VALUES (_uid)
  ON CONFLICT (user_id) DO NOTHING;

  GET DIAGNOSTICS _inserted = ROW_COUNT;
  IF _inserted > 0 THEN
    INSERT INTO public.xp_ledger (user_id, source, ref_id, amount, reason, created_by)
    VALUES (_uid, 'guild_guardian',
            md5('guild_guardian:' || _uid::text)::uuid,
            80, 'Conquista: Guardião da Guilda', auth.uid());

    INSERT INTO public.notifications (user_id, type, message, created_by)
    VALUES (_uid, 'conquista',
            'Conquista desbloqueada: Guardião da Guilda · +80 XP', auth.uid());
  END IF;
END;
$fn$;

CREATE OR REPLACE FUNCTION public._trg_guild_guardian()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public._sync_guild_guardian(OLD.helper_id);
    RETURN NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    PERFORM public._sync_guild_guardian(NEW.helper_id);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public._sync_guild_guardian(NEW.helper_id);
  END IF;
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_guild_guardian ON public.guild_help_records;
CREATE TRIGGER trg_guild_guardian
  AFTER INSERT OR UPDATE OF status OR DELETE ON public.guild_help_records
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_guild_guardian();

-- 4) Funções de uso pelo app ---------------------------------------------------------

-- Colaborador registra uma ajuda que prestou. O ajudante é sempre quem está logado.
CREATE OR REPLACE FUNCTION public.guild_help_register(
  _helped uuid,
  _description text,
  _department text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _me uuid := auth.uid();
  _desc text := btrim(coalesce(_description, ''));
  _dep text := NULLIF(btrim(coalesce(_department, '')), '');
  _id uuid;
BEGIN
  IF _me IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;
  IF _helped IS NULL OR _helped = _me THEN
    RAISE EXCEPTION 'Não é possível registrar ajuda para si mesmo';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _helped) THEN
    RAISE EXCEPTION 'Colaborador não encontrado';
  END IF;
  IF char_length(_desc) < 10 OR char_length(_desc) > 500 THEN
    RAISE EXCEPTION 'A descrição deve ter entre 10 e 500 caracteres';
  END IF;
  IF _dep IS NOT NULL AND char_length(_dep) > 80 THEN
    RAISE EXCEPTION 'Departamento deve ter até 80 caracteres';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.guild_help_records h
    WHERE h.helper_id = _me AND h.helped_id = _helped AND h.status IN ('pendente', 'aprovado')
  ) THEN
    RAISE EXCEPTION 'Você já registrou ajuda para esta pessoa (pendente ou aprovada)';
  END IF;

  INSERT INTO public.guild_help_records (helper_id, helped_id, description, department, status)
  VALUES (_me, _helped, _desc, _dep, 'pendente')
  RETURNING id INTO _id;

  RETURN _id;
END;
$fn$;

-- Administrador aprova ou rejeita um registro pendente.
CREATE OR REPLACE FUNCTION public.guild_help_review(
  _id uuid,
  _status text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem revisar ajudas';
  END IF;
  IF _status NOT IN ('aprovado', 'rejeitado') THEN
    RAISE EXCEPTION 'Status inválido';
  END IF;

  UPDATE public.guild_help_records
  SET status = _status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = NULLIF(btrim(coalesce(_note, '')), '')
  WHERE id = _id AND status = 'pendente';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registro não encontrado ou já revisado';
  END IF;
END;
$fn$;

-- Progresso exibido na ficha. Leitura agregada, visível a qualquer colaborador logado.
CREATE OR REPLACE FUNCTION public.guild_guardian_progress(_uid uuid)
RETURNS TABLE(pessoas_ajudadas integer, pendentes integer, aprovadas integer, desbloqueada_em timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT
    (SELECT COUNT(DISTINCT h.helped_id)::int FROM public.guild_help_records h
       WHERE h.helper_id = _uid AND h.status = 'aprovado'),
    (SELECT COUNT(*)::int FROM public.guild_help_records h
       WHERE h.helper_id = _uid AND h.status = 'pendente'),
    (SELECT COUNT(*)::int FROM public.guild_help_records h
       WHERE h.helper_id = _uid AND h.status = 'aprovado'),
    (SELECT u.unlocked_at FROM public.guild_guardian_unlocks u WHERE u.user_id = _uid);
$fn$;

REVOKE ALL ON FUNCTION public._sync_guild_guardian(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_guild_guardian() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.guild_help_register(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guild_help_register(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.guild_help_review(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guild_help_review(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.guild_guardian_progress(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guild_guardian_progress(uuid) TO authenticated;
