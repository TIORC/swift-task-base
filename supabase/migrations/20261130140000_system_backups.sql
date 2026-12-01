-- Backup completo do sistema.
-- 1) Registro de cada backup gerado (quem gerou, quando, tamanho, contagens, situação).
-- 2) Funções internas usadas pela Edge Function "system-backup" para listar e exportar
--    TODAS as tabelas do schema public.
-- 3) Bucket privado "system-backups" onde ficam os arquivos JSON.
-- Acesso: somente service_role (Edge Function). A Edge Function só atende o e-mail
-- timaracas@orcoma.com.br, validado no servidor.

-- 1) Log de backups ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  created_by_email text,
  label text,
  status text NOT NULL DEFAULT 'concluido' CHECK (status IN ('concluido', 'erro')),
  file_path text,
  file_name text,
  file_size_bytes bigint,
  table_count integer NOT NULL DEFAULT 0,
  row_count bigint NOT NULL DEFAULT 0,
  auth_user_count integer NOT NULL DEFAULT 0,
  table_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text
);

ALTER TABLE public.system_backups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_backups FROM anon, authenticated;
-- Sem policies: nenhum usuário lê ou escreve direto. Só a Edge Function (service_role).

-- 2) Bucket privado para os arquivos ----------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('system-backups', 'system-backups', false, 524288000)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

-- 3) Funções de exportação ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.backup_list_tables()
RETURNS TABLE (table_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.relname::text
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
  ORDER BY c.relname;
$function$;

CREATE OR REPLACE FUNCTION public.backup_dump_table(p_table text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = p_table
  ) THEN
    RAISE EXCEPTION 'Tabela inexistente no schema public: %', p_table;
  END IF;

  EXECUTE format(
    'SELECT COALESCE(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) FROM public.%I t',
    p_table
  ) INTO result;

  RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION public.backup_list_tables() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_dump_table(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backup_list_tables() TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_dump_table(text) TO service_role;
