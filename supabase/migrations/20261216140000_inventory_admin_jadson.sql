-- ============================================================================
-- Inclui jadson.amaral@orcoma.com.br na lista de e-mails que podem gravar
-- no almoxarifado (criar, editar e excluir). Recria has_inventory_admin()
-- com a lista completa; as políticas que a usam não mudam.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_inventory_admin()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) IN (
    'angel.kauan@orcoma.com.br',
    'gabriel.anacleto@orcoma.com.br',
    'sofia.nardes@orcoma.com.br',
    'timaracas@orcoma.com.br',
    'welder@orcoma.com.br',
    'jadson.amaral@orcoma.com.br'
  );
$function$;
