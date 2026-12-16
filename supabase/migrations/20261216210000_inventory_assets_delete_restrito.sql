-- ============================================================================
-- Exclusão de patrimônios (inventory_assets) restrita a Gabriel, Welder, Angel e Jadson.
--
-- Antes, a policy inv_assets_admin (FOR ALL) deixava excluir para toda a lista
-- de gestão do almoxarifado, inclusive Sofia. Agora:
--   - INSERT e UPDATE seguem para has_inventory_admin() (sem mudança de quem grava);
--   - DELETE tem lista própria, abaixo.
-- timaracas@orcoma.com.br é a conta do Gabriel nas outras migrações e no app,
-- por isso entra na lista.
-- arquivar_ativos() é SECURITY DEFINER e não depende desta policy.
-- A leitura continua pela policy "read assets" (SELECT para autenticados).
-- ============================================================================

DROP POLICY IF EXISTS "inv_assets_admin"            ON public.inventory_assets;
DROP POLICY IF EXISTS "inv_assets_admin_insert"     ON public.inventory_assets;
DROP POLICY IF EXISTS "inv_assets_admin_update"     ON public.inventory_assets;
DROP POLICY IF EXISTS "inv_assets_delete_restrito"  ON public.inventory_assets;

CREATE POLICY "inv_assets_admin_insert" ON public.inventory_assets FOR INSERT TO authenticated
  WITH CHECK (public.has_inventory_admin());

CREATE POLICY "inv_assets_admin_update" ON public.inventory_assets FOR UPDATE TO authenticated
  USING (public.has_inventory_admin()) WITH CHECK (public.has_inventory_admin());

CREATE POLICY "inv_assets_delete_restrito" ON public.inventory_assets FOR DELETE TO authenticated
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) IN (
      'angel.kauan@orcoma.com.br',
      'gabriel.anacleto@orcoma.com.br',
      'jadson.amaral@orcoma.com.br',
      'timaracas@orcoma.com.br',
      'welder@orcoma.com.br'
    )
  );
