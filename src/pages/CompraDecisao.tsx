import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import type { PurchaseItem } from "@/hooks/usePurchaseRequests";

type Summary = {
  title: string; category: string | null; supplier: string | null; items: PurchaseItem[]; total_amount: number;
  functionality: string | null; description: string | null; risks: string | null; requester: string; created_at: string; status: string;
};

// Informações do aparelho que o navegador permite informar (modelo só em Chrome/Edge no Android; iPhone não informa o modelo).
async function deviceHints() {
  const hints: { model?: string; platform?: string; platformVersion?: string; screen?: string } = {
    screen: `${window.screen.width}×${window.screen.height} @${window.devicePixelRatio}x`,
  };
  try {
    const uad = (navigator as unknown as { userAgentData?: { getHighEntropyValues: (k: string[]) => Promise<Record<string, string>> } }).userAgentData;
    const v = await uad?.getHighEntropyValues(["model", "platformVersion", "platform"]);
    if (v) { hints.model = v.model || undefined; hints.platform = v.platform; hints.platformVersion = v.platformVersion; }
  } catch { /* navegador sem suporte */ }
  return hints;
}

const brl = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("compras-email", { body });
  if (error) {
    // A função devolve a mensagem no corpo da resposta de erro.
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) return { error: j.error as string };
    } catch { /* ignora */ }
    return { error: "Não foi possível concluir. Tente novamente." };
  }
  return data as { request?: Summary; ok?: boolean; error?: string };
}

// Página aberta pelos botões do e-mail. O clique no e-mail só abre esta página; a decisão exige confirmação aqui,
// para que leitores de e-mail que "pré-visualizam" links não aprovem nada sozinhos.
export default function CompraDecisao() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const acao = params.get("acao") === "recusado" ? "rejected" : "approved";

  const [req, setReq] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"approved" | "rejected" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call({ action: "preview", token }).then((r) => (r.request ? setReq(r.request) : setError(r.error ?? "Link inválido.")));
  }, [token]);

  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true);
    const r = await call({ action: "decide", token, decision, note, device: await deviceHints() });
    setBusy(false);
    if (r.ok) setDone(decision);
    else setError(r.error ?? "Erro ao registrar a decisão.");
  };

  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-xl font-bold">Orcoma TI · Compras</h1>

        {done ? (
          <Card><CardContent className="p-6 text-center">
            <div className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-white ${done === "approved" ? "bg-emerald-600" : "bg-red-600"}`}>
              {done === "approved" ? <Check /> : <X />}
            </div>
            <p className="text-lg font-semibold">{done === "approved" ? "Pedido aceito" : "Pedido recusado"}</p>
            <p className="text-sm text-muted-foreground">A decisão foi registrada no sistema. Você já pode fechar esta página.</p>
          </CardContent></Card>
        ) : error ? (
          <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">{error}</CardContent></Card>
        ) : !req ? (
          <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : (
          <Card><CardContent className="space-y-4 p-6">
            <div>
              <p className="text-lg font-semibold">{req.title}</p>
              <p className="text-xs text-muted-foreground">
                {req.requester} · {new Date(req.created_at).toLocaleDateString("pt-BR")}{req.supplier ? ` · ${req.supplier}` : ""}
              </p>
            </div>
            <ul className="divide-y rounded border text-sm">
              {req.items.map((i, k) => (
                <li key={k} className="flex justify-between gap-3 px-3 py-2">
                  <span>{i.quantity}× {i.name}</span><span>{brl(i.quantity * i.unit_price)}</span>
                </li>
              ))}
              <li className="flex justify-between bg-muted/50 px-3 py-2 font-bold"><span>Total</span><span>{brl(req.total_amount)}</span></li>
            </ul>
            {([["Funcionalidade", req.functionality], ["Justificativa", req.description], ["Riscos", req.risks]] as const).map(
              ([l, t]) => t && <p key={l} className="text-sm"><strong>{l}:</strong> {t}</p>,
            )}

            {acao === "rejected" ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">Justificativa da recusa *</p>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Explique o motivo da recusa" />
                <Button className="w-full gap-1.5 bg-red-600 text-white hover:bg-red-700" disabled={busy || !note.trim()} onClick={() => decide("rejected")}>
                  <X className="h-4 w-4" /> Confirmar recusa
                </Button>
              </div>
            ) : (
              <Button className="w-full gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700" disabled={busy} onClick={() => decide("approved")}>
                <Check className="h-4 w-4" /> Confirmar aceite
              </Button>
            )}
          </CardContent></Card>
        )}
      </div>
    </div>
  );
}
