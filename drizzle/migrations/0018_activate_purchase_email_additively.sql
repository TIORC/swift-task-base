ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS functionality text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS category text CHECK (category IN ('menor','maior'));
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS risks text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.purchase_requests ALTER COLUMN total_amount DROP EXPRESSION IF EXISTS;
ALTER TABLE public.purchase_requests ALTER COLUMN total_amount SET DEFAULT 0;
COMMENT ON COLUMN public.purchase_requests.quantity IS 'DEPRECATED: replaced by items quantity; retained for existing clients';
COMMENT ON COLUMN public.purchase_requests.unit_price IS 'DEPRECATED: replaced by items unit_price; retained for existing clients';
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decision_token_hash text;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decision_token_expires_at timestamptz;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS email_sent_at timestamptz;
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS decided_via text;
CREATE INDEX IF NOT EXISTS purchase_requests_created_idx ON public.purchase_requests(created_at DESC);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.purchase_requests TO authenticated;
GRANT ALL ON public.purchase_requests TO service_role;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pr view" ON public.purchase_requests;
CREATE POLICY "pr view" ON public.purchase_requests FOR SELECT TO authenticated USING (true);
CREATE OR REPLACE FUNCTION public.can_request_purchase() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$ SELECT lower(coalesce(auth.jwt()->>'email','')) IN ('welder@orcoma.com.br','angel.kauan@orcoma.com.br','gabriel.anacleto@orcoma.com.br','jadson.amaral@orcoma.com.br','timaracas@orcoma.com.br'); $function$;
DROP POLICY IF EXISTS "pr insert" ON public.purchase_requests;
CREATE POLICY "pr insert" ON public.purchase_requests FOR INSERT TO authenticated WITH CHECK (requested_by=auth.uid() AND status='pending' AND public.can_request_purchase());
DROP POLICY IF EXISTS "pr update" ON public.purchase_requests;
CREATE POLICY "pr update" ON public.purchase_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'gestor'::app_role) OR public.has_role(auth.uid(),'admin'::app_role)) WITH CHECK (public.has_role(auth.uid(),'gestor'::app_role) OR public.has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "pr delete" ON public.purchase_requests;
CREATE POLICY "pr delete" ON public.purchase_requests FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'gestor'::app_role) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE OR REPLACE FUNCTION public.purchase_requests_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $fn$
BEGIN
 IF TG_OP='INSERT' THEN NEW.decision_token_hash:=NULL; NEW.decision_token_expires_at:=NULL; NEW.email_sent_at:=NULL; NEW.decided_via:=NULL; END IF;
 IF jsonb_typeof(NEW.items)='array' AND jsonb_array_length(NEW.items)>0 THEN
 NEW.total_amount:=coalesce((SELECT sum(greatest(coalesce((i->>'quantity')::numeric,1),0)*greatest(coalesce((i->>'unit_price')::numeric,0),0)) FROM jsonb_array_elements(NEW.items) i),0);
 ELSE NEW.total_amount:=coalesce(NEW.quantity*NEW.unit_price,0); END IF;
 IF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
 IF NEW.status='pending' THEN NEW.decided_by:=NULL; NEW.decided_at:=NULL;
 ELSE NEW.decided_by:=auth.uid(); NEW.decided_at:=now(); END IF; END IF;
 RETURN NEW;
END; $fn$;
DROP TRIGGER IF EXISTS purchase_requests_guard ON public.purchase_requests;
CREATE TRIGGER purchase_requests_guard BEFORE INSERT OR UPDATE ON public.purchase_requests FOR EACH ROW EXECUTE FUNCTION public.purchase_requests_guard();