import { createClient } from "https://esm.sh/@supabase/supabase-js@2.100.0";

// Único usuário autorizado a gerar e baixar backups. Validado pelo e-mail da conta no servidor.
const OWNER_EMAIL = "timaracas@orcoma.com.br";
const BUCKET = "system-backups";
const FORMAT_VERSION = 1;
const TABLE_CONCURRENCY = 6;
const SIGNED_URL_TTL_SECONDS = 300;
const AUTH_PAGE_SIZE = 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return "Erro inesperado";
}

// Lista todas as contas de autenticação SEM senhas nem hashes.
async function listAllAuthUsers(admin: ReturnType<typeof createClient>) {
  const users: Record<string, unknown>[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: AUTH_PAGE_SIZE });
    if (error) throw error;
    for (const u of data.users) {
      users.push({
        id: u.id,
        email: u.email,
        phone: u.phone,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        email_confirmed_at: u.email_confirmed_at,
        banned_until: u.banned_until,
        user_metadata: u.user_metadata,
        app_metadata: u.app_metadata,
      });
    }
    if (data.users.length < AUTH_PAGE_SIZE) break;
  }
  return users;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Não autorizado" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await callerClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) return json({ error: "Não autorizado" }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: callerData, error: callerError } = await admin.auth.admin.getUserById(claimsData.claims.sub);
    const callerEmail = (callerData?.user?.email ?? "").trim().toLowerCase();
    if (callerError || callerEmail !== OWNER_EMAIL) {
      return json({ error: "Acesso restrito." }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    // LISTAR HISTÓRICO
    if (action === "list") {
      const { data, error } = await admin
        .from("system_backups")
        .select(
          "id, created_at, created_by_email, label, status, file_name, file_size_bytes, table_count, row_count, auth_user_count, error_message",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return json({ backups: data ?? [] });
    }

    // GERAR BACKUP
    if (action === "create") {
      const label =
        typeof body?.label === "string" && body.label.trim() ? body.label.trim().slice(0, 60) : null;
      const createdAt = new Date();
      const backupId = crypto.randomUUID();
      const stamp = createdAt.toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const fileName = `backup-orcoma-ti-${stamp}.json`;
      const filePath = `${backupId}.json`;

      try {
        const { data: tableRows, error: listErr } = await admin.rpc("backup_list_tables");
        if (listErr) throw listErr;
        const tableNames: string[] = (tableRows ?? []).map((r: { table_name: string }) => r.table_name);

        const tables: Record<string, unknown[]> = {};
        const tableSummary: Record<string, number> = {};
        let rowCount = 0;

        for (let i = 0; i < tableNames.length; i += TABLE_CONCURRENCY) {
          const chunk = tableNames.slice(i, i + TABLE_CONCURRENCY);
          const results = await Promise.all(
            chunk.map(async (name) => {
              const { data, error } = await admin.rpc("backup_dump_table", { p_table: name });
              if (error) throw new Error(`Falha ao exportar a tabela ${name}: ${error.message}`);
              return { name, rows: (data ?? []) as unknown[] };
            }),
          );
          for (const { name, rows } of results) {
            tables[name] = rows;
            tableSummary[name] = rows.length;
            rowCount += rows.length;
          }
        }

        const authUsers = await listAllAuthUsers(admin);

        const payload = {
          format: "orcoma-ti-backup",
          format_version: FORMAT_VERSION,
          backup_id: backupId,
          created_at: createdAt.toISOString(),
          created_by_email: callerEmail,
          label,
          notes: "Inclui todas as tabelas do schema public e as contas de usuário (sem senhas). Arquivos binários do Storage (anexos) não estão incluídos; apenas seus registros no banco.",
          table_count: tableNames.length,
          row_count: rowCount,
          auth_users: authUsers,
          tables,
        };

        const bytes = new TextEncoder().encode(JSON.stringify(payload));

        const { error: upErr } = await admin.storage
          .from(BUCKET)
          .upload(filePath, bytes, { contentType: "application/json", upsert: false });
        if (upErr) throw upErr;

        const { data: row, error: insErr } = await admin
          .from("system_backups")
          .insert({
            id: backupId,
            created_at: createdAt.toISOString(),
            created_by: claimsData.claims.sub,
            created_by_email: callerEmail,
            label,
            status: "concluido",
            file_path: filePath,
            file_name: fileName,
            file_size_bytes: bytes.byteLength,
            table_count: tableNames.length,
            row_count: rowCount,
            auth_user_count: authUsers.length,
            table_summary: tableSummary,
          })
          .select(
            "id, created_at, created_by_email, label, status, file_name, file_size_bytes, table_count, row_count, auth_user_count, error_message",
          )
          .single();
        if (insErr) {
          await admin.storage.from(BUCKET).remove([filePath]);
          throw insErr;
        }

        return json({ backup: row });
      } catch (err) {
        const message = errorMessage(err);
        await admin.from("system_backups").insert({
          created_by: claimsData.claims.sub,
          created_by_email: callerEmail,
          label,
          status: "erro",
          error_message: message.slice(0, 1000),
        });
        return json({ error: `Falha ao gerar o backup: ${message}` }, 500);
      }
    }

    // BAIXAR BACKUP (link temporário e privado)
    if (action === "download") {
      const id = typeof body?.id === "string" ? body.id : "";
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Backup inválido." }, 400);

      const { data: row, error } = await admin
        .from("system_backups")
        .select("file_path, file_name, status")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!row || row.status !== "concluido" || !row.file_path) {
        return json({ error: "Backup não encontrado." }, 404);
      }

      const { data: signed, error: signErr } = await admin.storage
        .from(BUCKET)
        .createSignedUrl(row.file_path, SIGNED_URL_TTL_SECONDS, { download: row.file_name ?? "backup.json" });
      if (signErr) throw signErr;

      return json({ url: signed.signedUrl, file_name: row.file_name });
    }

    return json({ error: "Ação inválida" }, 400);
  } catch (err) {
    return json({ error: errorMessage(err) }, 500);
  }
});
