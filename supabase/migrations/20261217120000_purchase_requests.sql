-- ============================================================================
-- Compras (menu Pedidos): pedidos de compra do setor de TI.
-- Fluxo kanban: pending (Solicitações de Compras) -> approved (Aprovados) | rejected (Recusados).
-- Tabela única e pequena; o comparativo mensal é calculado a partir das linhas dos
-- dois últimos meses (índice em created_at), sem tabelas de agregação.
-- Regras: só Welder, Angel, Gabriel, Jadson e TI Maracas criam pedidos; só gestor/admin aprova, recusa ou exclui.
-- Script repetível: pode ser rodado de novo.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text CHECK (category IN ('menor', 'maior')), -- Pedido menor (Drive) ou maior (formulário); nulo = avulso
  functionality text,   -- Qual a funcionalidade / dor que o produto resolve (opcional)
  description text,     -- Justificativa (opcional)
  risks text,           -- Riscos da ausência do item (opcional)
  supplier text,
  -- Vários itens por pedido: [{"name": text, "quantity": int, "unit_price": number}]
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Anexos e imagens (arquivos no bucket task-attachments): [{"name","path","mime","size"}]
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decision_note text,
  requested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS functionality text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS category text CHECK (category IN ('menor', 'maior'));
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS risks text;
-- Caso a primeira versão (item único) já tenha sido aplicada.
ALTER TABLE public.purchase_requests DROP COLUMN IF EXISTS quantity;
ALTER TABLE public.purchase_requests DROP COLUMN IF EXISTS unit_price;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
             AND table_name='purchase_requests' AND column_name='total_amount' AND is_generated='ALWAYS') THEN
    ALTER TABLE public.purchase_requests DROP COLUMN total_amount;
    ALTER TABLE public.purchase_requests ADD COLUMN total_amount numeric(14,2) NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Aprovação por e-mail: guardamos só o hash (SHA-256) do token de uso único.
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decision_token_hash text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decision_token_expires_at timestamptz;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS email_sent_at timestamptz;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_via text; -- 'email' | 'sistema'
-- Registro de quem decidiu: e-mail (para o qual o link foi enviado, ou do usuário logado) e IP da máquina.
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS approver_email text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_email text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_ip text;
-- Dispositivo de quem decidiu: texto amigável (SO, navegador, modelo quando o navegador informa) e User-Agent bruto.
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_device text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_user_agent text;

CREATE INDEX IF NOT EXISTS purchase_requests_created_idx ON public.purchase_requests(created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_requests TO authenticated;
GRANT ALL ON public.purchase_requests TO service_role;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;

-- A sessão Compras só é visível para Gabriel, Welder, Angel e TI Maracas.
CREATE OR REPLACE FUNCTION public.can_view_purchases()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) IN (
    'gabriel.anacleto@orcoma.com.br',
    'welder@orcoma.com.br',
    'angel.kauan@orcoma.com.br',
    'timaracas@orcoma.com.br'
  );
$function$;

DROP POLICY IF EXISTS "pr view" ON public.purchase_requests;
CREATE POLICY "pr view" ON public.purchase_requests FOR SELECT TO authenticated USING (public.can_view_purchases());

-- Só Welder, Angel, Gabriel, Jadson e TI Maracas podem fazer pedidos.
CREATE OR REPLACE FUNCTION public.can_request_purchase()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) IN (
    'welder@orcoma.com.br',
    'angel.kauan@orcoma.com.br',
    'gabriel.anacleto@orcoma.com.br',
    'jadson.amaral@orcoma.com.br',
    'timaracas@orcoma.com.br'
  );
$function$;

DROP POLICY IF EXISTS "pr insert" ON public.purchase_requests;
CREATE POLICY "pr insert" ON public.purchase_requests FOR INSERT TO authenticated
  WITH CHECK (requested_by = auth.uid() AND status = 'pending' AND public.can_request_purchase());

DROP POLICY IF EXISTS "pr update" ON public.purchase_requests;
CREATE POLICY "pr update" ON public.purchase_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "pr delete" ON public.purchase_requests;
CREATE POLICY "pr delete" ON public.purchase_requests FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'gestor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));

-- Total = soma de quantidade x valor unitário dos itens; registra quem decidiu e quando.
CREATE OR REPLACE FUNCTION public.purchase_requests_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  -- O token de decisão só pode ser gerado pela Edge Function (service role), nunca enviado pelo cliente.
  IF TG_OP = 'INSERT' THEN
    NEW.decision_token_hash := NULL;
    NEW.decision_token_expires_at := NULL;
    NEW.email_sent_at := NULL;
    NEW.decided_via := NULL;
    NEW.approver_email := NULL;
    NEW.decided_email := NULL;
    NEW.decided_ip := NULL;
    NEW.decided_device := NULL;
    NEW.decided_user_agent := NULL;
  END IF;
  NEW.total_amount := coalesce((
    SELECT sum(greatest(coalesce((i->>'quantity')::numeric, 1), 0) * greatest(coalesce((i->>'unit_price')::numeric, 0), 0))
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(NEW.items) = 'array' THEN NEW.items ELSE '[]'::jsonb END) i
  ), 0);
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending' THEN
      NEW.decided_by := NULL;
      NEW.decided_at := NULL;
      NEW.decided_via := NULL;
      NEW.decided_email := NULL;
      NEW.decided_ip := NULL;
      NEW.decided_device := NULL;
      NEW.decided_user_agent := NULL;
    ELSE
      NEW.decided_by := auth.uid();
      NEW.decided_at := now();
      -- Usuário logado: e-mail e IP vêm do próprio token/requisição, não do cliente.
      -- Sem usuário (Edge Function com service role): vale o que a função gravou (decisão por e-mail).
      IF auth.uid() IS NOT NULL THEN
        NEW.decided_via := 'sistema';
        NEW.decided_email := lower(coalesce(auth.jwt() ->> 'email', ''));
        NEW.decided_ip := nullif(trim(split_part(coalesce(
          nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), '');
        NEW.decided_device := NULL;
        NEW.decided_user_agent := left(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', 500);
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS purchase_requests_guard ON public.purchase_requests;
CREATE TRIGGER purchase_requests_guard
  BEFORE INSERT OR UPDATE ON public.purchase_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.purchase_requests_guard();
