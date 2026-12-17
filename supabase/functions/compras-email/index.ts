// Compras: envia o pedido por e-mail (Resend) para aprovação e processa a decisão (aceito/recusado).
//
// Ações (POST JSON):
//  - notify  {request_id}                      -> exige login de quem pode pedir; gera token e envia o e-mail.
//  - preview {token}                           -> público (link do e-mail); devolve o resumo do pedido.
//  - decide  {token, decision, note?}          -> público (link do e-mail); grava Aprovado/Recusado.
//
// Segredos: RESEND_API_KEY (obrigatório), APP_URL (URL do sistema, obrigatório),
//           COMPRAS_FORWARD_EMAILS (padrão angel.kauan@ e welder@orcoma.com.br: recebem o pedido aprovado),
//           COMPRAS_FROM (padrão "Compras TI <noreply@orcoma.com.br>"),
//           COMPRAS_APPROVER_EMAIL (padrão gabriel.anacleto@orcoma.com.br),
//           COMPRAS_EXTRA_APPROVER_EMAILS (padrão kauan4mb@gmail.com: outros aprovadores, separados por vírgula).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

const REQUESTERS = [
  "welder@orcoma.com.br",
  "angel.kauan@orcoma.com.br",
  "gabriel.anacleto@orcoma.com.br",
  "jadson.amaral@orcoma.com.br",
  "timaracas@orcoma.com.br",
];
const TOKEN_DAYS = 30;

function clientIp(req: Request) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || null;
}

type Hints = { model?: string; platform?: string; platformVersion?: string; screen?: string };

// Texto amigável do dispositivo. O User-Agent vem do servidor (confiável); modelo e versão do SO vêm do
// navegador (Client Hints, só Chrome/Edge) e a tela vem da página — são informativos, não prova.
function describeDevice(ua: string, h: Hints) {
  const clean = (v?: string) => (typeof v === "string" ? v.replace(/[^\w .,+()\-/×x@]/g, "").slice(0, 60) : "");
  let os = "Sistema desconhecido";
  let kind = "Computador";
  if (/iPhone/.test(ua)) { os = "iOS"; kind = "iPhone"; }
  else if (/iPad/.test(ua)) { os = "iPadOS"; kind = "iPad"; }
  else if (/Android/.test(ua)) { os = "Android"; kind = /Mobile/.test(ua) ? "Celular Android" : "Tablet Android"; }
  else if (/Windows NT/.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";

  const iosVer = ua.match(/OS (\d+)[_.](\d+)/);
  const andVer = ua.match(/Android (\d+(?:\.\d+)*)/);
  let ver = os === "iOS" || os === "iPadOS" ? (iosVer ? `${iosVer[1]}.${iosVer[2]}` : "") : os === "Android" ? (andVer?.[1] ?? "") : "";
  const hintVer = clean(h.platformVersion);
  // No Windows, a versão do SO só aparece nos Client Hints (13+ = Windows 11).
  if (os === "Windows" && hintVer) ver = parseInt(hintVer) >= 13 ? "11" : "10";
  else if (hintVer && !ver) ver = hintVer;

  const browser = /EdgA?\/|Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navegador";

  const model = clean(h.model);
  const parts = [model ? `${kind === "Celular Android" || kind === "Tablet Android" ? "" : ""}${model}` : kind];
  parts[0] = model || kind;
  const sistema = `${os}${ver ? " " + ver : ""}`;
  const screen = clean(h.screen);
  return `${parts[0]} · ${sistema} · ${browser}${screen ? ` · tela ${screen}` : ""}`;
}

// Aprovadores: o principal (COMPRAS_APPROVER_EMAIL) mais os extras. Cada um recebe um link próprio
// (token + "-" + posição), para registrar quem decidiu; o primeiro que decidir invalida os demais links.
function approvers() {
  const raw = `${Deno.env.get("COMPRAS_APPROVER_EMAIL") ?? "gabriel.anacleto@orcoma.com.br"},${Deno.env.get("COMPRAS_EXTRA_APPROVER_EMAILS") || "kauan4mb@gmail.com"}`;
  return [...new Set(raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))];
}
function approverOf(token: unknown, stored: string | null | undefined) {
  const list = (stored ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  const idx = typeof token === "string" && /^[0-9a-f]{64}-\d+$/.test(token) ? Number(token.slice(65)) : 0;
  return list[idx] ?? list[0] ?? approvers()[0];
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const esc = (v: unknown) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
}

type Item = { name: string; quantity: number; unit_price: number };
type Att = { name: string; path: string; mime: string };
type Req = {
  id: string; title: string; category: string | null; supplier: string | null;
  functionality: string | null; description: string | null; risks: string | null;
  items: Item[]; attachments: Att[]; total_amount: number; status: string; requested_by: string | null; created_at: string; approver_email?: string | null;
};

function section(label: string, text: string | null) {
  if (!text) return "";
  return `<tr><td style="padding:0 28px 16px"><div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;font-weight:700;margin-bottom:4px">${label}</div><div style="font-size:14px;line-height:1.55;color:#111827;white-space:pre-wrap">${esc(text)}</div></td></tr>`;
}

function buildEmail(
  r: Req, requesterName: string, acceptUrl: string | null, rejectUrl: string | null, storageBase: string,
  approved?: { by: string; at: string; device: string },
) {
  const cat = r.category === "maior" ? "Pedido maior" : r.category === "menor" ? "Pedido menor" : "Pedido avulso";
  const catColor = r.category === "maior" ? "#dc2626" : r.category === "menor" ? "#059669" : "#6b7280";
  const rows = (r.items ?? []).map((i) => `<tr>
    <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827">${esc(i.name)}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;text-align:center">${esc(i.quantity)}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;text-align:right">${brl(i.unit_price)}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;text-align:right;font-weight:600">${brl(i.quantity * i.unit_price)}</td></tr>`).join("");
  const atts = (r.attachments ?? []).map((a) => {
    const url = `${storageBase}/${a.path.split("/").map(encodeURIComponent).join("/")}`;
    return `<a href="${esc(url)}" style="display:inline-block;margin:0 6px 6px 0;padding:6px 10px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:6px;font-size:13px;color:#1d4ed8;text-decoration:none">📎 ${esc(a.name)}</a>`;
  }).join("");
  const date = new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return `<!doctype html><html><body style="margin:0;padding:0;background:#f3f4f6;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
  <tr><td style="background:#0b2a6b;padding:22px 28px"><div style="color:#93c5fd;font-size:12px;letter-spacing:.1em;text-transform:uppercase;font-weight:700">Orcoma TI · Compras</div>
    <div style="color:#ffffff;font-size:22px;font-weight:700;margin-top:4px">${approved ? "Pedido de compra aprovado" : "Nova solicitação de compra"}</div></td></tr>
  ${approved ? `<tr><td style="background:#dcfce7;padding:14px 28px;border-bottom:1px solid #bbf7d0"><span style="font-size:15px;font-weight:700;color:#166534">✔ Pedido aprovado</span><span style="font-size:13px;color:#166534"> por ${esc(approved.by)} em ${esc(approved.at)}. Pode seguir com a compra.</span><div style="font-size:13px;color:#166534;margin-top:6px"><strong>Dispositivo:</strong> ${esc(approved.device)}</div></td></tr>` : ""}
  <tr><td style="padding:24px 28px 8px"><span style="display:inline-block;background:${catColor};color:#fff;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px">${cat}</span>
    <div style="font-size:20px;font-weight:700;color:#111827;margin-top:10px">${esc(r.title)}</div>
    <div style="font-size:13px;color:#6b7280;margin-top:4px">Solicitado por <strong style="color:#374151">${esc(requesterName)}</strong> em ${esc(date)}${r.supplier ? ` · Fornecedor: <strong style="color:#374151">${esc(r.supplier)}</strong>` : ""}</div></td></tr>
  <tr><td style="padding:16px 28px"><table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;border-collapse:separate;overflow:hidden">
    <tr style="background:#f9fafb"><th align="left" style="padding:10px 12px;font-size:11px;text-transform:uppercase;color:#6b7280">Item</th><th style="padding:10px 12px;font-size:11px;text-transform:uppercase;color:#6b7280">Qtd.</th><th align="right" style="padding:10px 12px;font-size:11px;text-transform:uppercase;color:#6b7280">Unitário</th><th align="right" style="padding:10px 12px;font-size:11px;text-transform:uppercase;color:#6b7280">Subtotal</th></tr>
    ${rows}
    <tr><td colspan="3" align="right" style="padding:12px;font-size:14px;font-weight:700;color:#111827">Total do pedido</td><td align="right" style="padding:12px;font-size:18px;font-weight:800;color:#0b2a6b">${brl(r.total_amount)}</td></tr>
  </table></td></tr>
  ${section("Funcionalidade — qual dor resolve", r.functionality)}
  ${section("Justificativa", r.description)}
  ${section("Riscos da ausência do item", r.risks)}
  ${atts ? `<tr><td style="padding:0 28px 16px"><div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;font-weight:700;margin-bottom:6px">Anexos</div>${atts}</td></tr>` : ""}
  ${acceptUrl && rejectUrl ? `  <tr><td style="padding:8px 28px 28px"><table width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="50%" style="padding-right:6px"><a href="${esc(acceptUrl)}" style="display:block;text-align:center;background:#16a34a;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:14px 10px;border-radius:8px">✔ Pedido Aceito</a></td>
    <td width="50%" style="padding-left:6px"><a href="${esc(rejectUrl)}" style="display:block;text-align:center;background:#dc2626;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:14px 10px;border-radius:8px">✖ Pedido Recusado</a></td>
  </tr></table>
  <div style="font-size:12px;color:#9ca3af;margin-top:14px;text-align:center">Ao clicar, abrirá uma página para confirmar a decisão (e informar a justificativa, se recusar). O link vale por ${TOKEN_DAYS} dias e só pode ser usado uma vez.</div></td></tr>
` : `<tr><td style="padding:0 0 12px"></td></tr>`}
</table>
<div style="font-size:12px;color:#9ca3af;margin-top:12px">Mensagem automática — não responda este e-mail.</div>
</td></tr></table></body></html>`;
}

function publicSummary(r: Req, requesterName: string) {
  return {
    title: r.title, category: r.category, supplier: r.supplier, items: r.items, total_amount: r.total_amount,
    functionality: r.functionality, description: r.description, risks: r.risks,
    requester: requesterName, created_at: r.created_at, status: r.status,
  };
}

async function forwardApproved(r: Req, requesterName: string, supabaseUrl: string, device: string, by: string) {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) throw new Error("RESEND_API_KEY ausente");
  const to = (Deno.env.get("COMPRAS_FORWARD_EMAILS") ?? "angel.kauan@orcoma.com.br,welder@orcoma.com.br")
    .split(",").map((e) => e.trim()).filter(Boolean);
  const at = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const html = buildEmail(r, requesterName, null, null, `${supabaseUrl}/storage/v1/object/public/task-attachments`, { by, at, device });
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("COMPRAS_FROM") ?? "Compras TI <noreply@orcoma.com.br>",
      to,
      subject: `✔ Pedido de compra aprovado: ${r.title} — ${brl(r.total_amount)}`,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json();
    const action = body?.action;

    const nameOf = async (id: string | null) => {
      if (!id) return "Solicitante";
      const { data } = await admin.from("profiles").select("full_name").eq("id", id).maybeSingle();
      return data?.full_name || "Solicitante";
    };
    const byToken = async (token: unknown) => {
      if (typeof token !== "string" || token.length < 32) return null;
      const { data } = await admin.from("purchase_requests").select("*")
        .eq("decision_token_hash", await sha256(token.slice(0, 64))).maybeSingle();
      if (!data) return null;
      if (data.decision_token_expires_at && new Date(data.decision_token_expires_at) < new Date()) return null;
      return data as Req;
    };

    if (action === "preview") {
      const r = await byToken(body.token);
      if (!r) return json({ error: "Link inválido, expirado ou já utilizado." }, 404);
      return json({ request: publicSummary(r, await nameOf(r.requested_by)) });
    }

    if (action === "decide") {
      const r = await byToken(body.token);
      if (!r) return json({ error: "Link inválido, expirado ou já utilizado." }, 404);
      if (r.status !== "pending") return json({ error: "Este pedido já foi decidido." }, 409);
      const decision = body.decision === "approved" ? "approved" : body.decision === "rejected" ? "rejected" : null;
      if (!decision) return json({ error: "Decisão inválida." }, 400);
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
      if (decision === "rejected" && !note) return json({ error: "Informe a justificativa da recusa." }, 400);

      const device = describeDevice(
        req.headers.get("user-agent") ?? "",
        (typeof body.device === "object" && body.device ? body.device : {}) as Hints,
      );

      // Condição status=pending + hash evita decisão dupla em cliques simultâneos.
      const { data: upd, error } = await admin.from("purchase_requests").update({
        status: decision, decision_note: note || null, decided_via: "email",
        decided_email: approverOf(body.token, r.approver_email),
        decided_ip: clientIp(req),
        decided_user_agent: (req.headers.get("user-agent") ?? "").slice(0, 500) || null,
        decided_device: device,
        decision_token_hash: null, decision_token_expires_at: null,
      }).eq("id", r.id).eq("status", "pending").select("id").maybeSingle();
      if (error) throw error;
      if (!upd) return json({ error: "Este pedido já foi decidido." }, 409);

      // Aprovado: reenvia o pedido para quem vai executar a compra. Falha aqui não desfaz a decisão.
      if (decision === "approved") {
        try {
          await forwardApproved(r, await nameOf(r.requested_by), supabaseUrl, device, approverOf(body.token, r.approver_email));
        } catch (e) {
          console.error("Falha ao encaminhar pedido aprovado", e);
        }
      }
      return json({ ok: true, decision });
    }

    if (action === "notify") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return json({ error: "Não autorizado" }, 401);
      const anon = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
      const { data: { user } } = await anon.auth.getUser(authHeader.replace("Bearer ", ""));
      if (!user) return json({ error: "Token inválido" }, 401);
      if (!REQUESTERS.includes((user.email ?? "").toLowerCase())) return json({ error: "Sem permissão para pedidos de compra." }, 403);

      const { data: r } = await admin.from("purchase_requests").select("*").eq("id", body.request_id).maybeSingle();
      if (!r) return json({ error: "Pedido não encontrado." }, 404);
      if (r.requested_by !== user.id) return json({ error: "Só quem fez o pedido pode enviá-lo." }, 403);
      if (r.status !== "pending") return json({ error: "Pedido já decidido." }, 409);

      const resendKey = Deno.env.get("RESEND_API_KEY");
      const appUrl = (Deno.env.get("APP_URL") ?? "").replace(/\/$/, "");
      if (!resendKey || !appUrl) return json({ error: "Envio de e-mail não configurado (RESEND_API_KEY / APP_URL)." }, 500);

      const token = newToken();
      const list = approvers();
      console.log(`Compras: enviando pedido para ${list.length} aprovador(es)`);
      await admin.from("purchase_requests").update({
        decision_token_hash: await sha256(token),
        decision_token_expires_at: new Date(Date.now() + TOKEN_DAYS * 86400_000).toISOString(),
        approver_email: list.join(", "),
      }).eq("id", r.id);

      const requesterName = await nameOf(r.requested_by);
      for (let i = 0; i < list.length; i++) {
        const base = `${appUrl}/compras/decisao?token=${token}-${i}`;
        const html = buildEmail(
          r as Req, requesterName, `${base}&acao=aceito`, `${base}&acao=recusado`,
          `${supabaseUrl}/storage/v1/object/public/task-attachments`,
        );
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: Deno.env.get("COMPRAS_FROM") ?? "Compras TI <noreply@orcoma.com.br>",
            to: [list[i]],
            subject: `Pedido de compra: ${r.title} — ${brl(r.total_amount)}`,
            html,
          }),
        });
        if (!res.ok) {
          const detail = await res.text();
          console.error("Resend falhou", res.status, list[i], detail);
          // Sem nenhum envio bem-sucedido, o pedido não é marcado como enviado.
          if (i === 0) return json({ error: "Não foi possível enviar o e-mail.", detail: detail.slice(0, 300) }, 502);
        }
      }
      await admin.from("purchase_requests").update({ email_sent_at: new Date().toISOString() }).eq("id", r.id);
      return json({ ok: true });
    }

    return json({ error: "Ação inválida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Erro interno" }, 500);
  }
});
