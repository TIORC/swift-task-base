-- ============================================================
-- jadson.amaral@orcoma.com.br: acesso ao sistema TI (libera o menu e o Hipocampo).
-- Sem papel novo: sem linha em user_roles o perfil já cai em 'membro',
-- que tem acesso a /hipocampo. Se o usuário não existir no Auth, nada é alterado.
-- ============================================================

DO $$
DECLARE
  _uid uuid;
BEGIN
  SELECT id INTO _uid FROM auth.users WHERE email = 'jadson.amaral@orcoma.com.br';
  IF _uid IS NULL THEN
    RAISE NOTICE 'jadson.amaral@orcoma.com.br não existe no Auth; nada foi alterado.';
    RETURN;
  END IF;

  INSERT INTO public.user_systems (user_id, system, enabled)
  VALUES (_uid, 'ti', true)
  ON CONFLICT (user_id, system) DO UPDATE SET enabled = true;
END $$;
