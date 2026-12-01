import { supabase } from "@/integrations/supabase/client";

// Único usuário que vê a aba Backup. A Edge Function "system-backup" valida o mesmo e-mail no servidor.
export const BACKUP_OWNER_EMAIL = "timaracas@orcoma.com.br";

export function isBackupOwner(email?: string | null) {
  return (email ?? "").trim().toLowerCase() === BACKUP_OWNER_EMAIL;
}

export type SystemBackup = {
  id: string;
  created_at: string;
  created_by_email: string | null;
  label: string | null;
  status: "concluido" | "erro";
  file_name: string | null;
  file_size_bytes: number | null;
  table_count: number;
  row_count: number;
  auth_user_count: number;
  error_message: string | null;
};

async function readErrorMessage(error: unknown, fallback: string) {
  const ctx = (error as { context?: unknown })?.context;
  if (ctx instanceof Response) {
    try {
      const body = await ctx.clone().json();
      if (body?.error) return String(body.error);
    } catch {
      // resposta sem JSON: usa a mensagem padrão
    }
  }
  return (error as { message?: string })?.message || fallback;
}

async function callSystemBackup<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("system-backup", { body });
  if (error) throw new Error(await readErrorMessage(error, "Não foi possível concluir a ação."));
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

export async function listSystemBackups(): Promise<SystemBackup[]> {
  const data = await callSystemBackup<{ backups: SystemBackup[] }>({ action: "list" });
  return data.backups ?? [];
}

export async function createSystemBackup(label: string): Promise<SystemBackup> {
  const data = await callSystemBackup<{ backup: SystemBackup }>({ action: "create", label: label.trim() || undefined });
  return data.backup;
}

export async function downloadSystemBackup(backup: SystemBackup) {
  const data = await callSystemBackup<{ url: string; file_name: string }>({ action: "download", id: backup.id });
  const link = document.createElement("a");
  link.href = data.url;
  link.download = data.file_name || backup.file_name || "backup.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
