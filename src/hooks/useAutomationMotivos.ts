import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { storageSafeName } from "@/lib/attachment-types";

/** Limite do texto de cada motivo. */
export const MOTIVO_MAX_CHARS = 10000;

/** Mesmo bucket dos anexos e prints; caminho <user_id>/automations/<automation_id>/motivos/... */
const MOTIVO_BUCKET = "task-attachments";

export interface AutomationMotivo {
  id: string;
  automation_id: string;
  user_id: string;
  content: string;
  /** Caminhos no bucket task-attachments. */
  images: string[];
  created_at: string;
  profile?: { full_name: string | null } | null;
}

async function uploadMotivoImages(automationId: string, userId: string, files: File[]): Promise<string[]> {
  const paths: string[] = [];
  for (const [i, file] of files.entries()) {
    const path = `${userId}/automations/${automationId}/motivos/${Date.now()}_${i}_${storageSafeName(file.name || "print.png")}`;
    const { error } = await supabase.storage.from(MOTIVO_BUCKET).upload(path, file, { upsert: false });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

/** Motivos de uma automação, do mais recente para o mais antigo. */
export function useAutomationMotivos(automationId: string | null) {
  return useQuery({
    queryKey: ["automation_motivos", automationId],
    enabled: !!automationId,
    queryFn: async (): Promise<AutomationMotivo[]> => {
      const { data, error } = await (supabase as any)
        .from("automation_motivos")
        .select("*")
        .eq("automation_id", automationId!)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const rows = (data ?? []) as any[];
      const userIds = [...new Set(rows.map((m) => m.user_id))] as string[];
      let names: Record<string, string | null> = {};
      if (userIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", userIds);
        names = Object.fromEntries((profs ?? []).map((p) => [p.id, p.full_name]));
      }
      return rows.map((m) => ({
        ...m,
        images: (m.images as string[]) ?? [],
        profile: { full_name: names[m.user_id] ?? null },
      })) as AutomationMotivo[];
    },
  });
}

export function useCreateAutomationMotivo() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ automationId, content, files }: { automationId: string; content: string; files: File[] }) => {
      if (!user) throw new Error("Não autenticado");
      if (content.length > MOTIVO_MAX_CHARS) throw new Error(`O motivo pode ter no máximo ${MOTIVO_MAX_CHARS} caracteres.`);
      const images = files.length > 0 ? await uploadMotivoImages(automationId, user.id, files) : [];
      const { error } = await (supabase as any)
        .from("automation_motivos")
        .insert({ automation_id: automationId, user_id: user.id, content, images });
      if (error) throw error;
    },
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: ["automation_motivos", v.automationId] });
      // O relatório (coluna Motivo do PDF) usa o motivo mais recente.
      qc.invalidateQueries({ queryKey: ["automations-report"] });
      toast.success("Motivo registrado");
    },
    onError: (e) => toast.error(`Não foi possível registrar o motivo: ${(e as Error).message}`),
  });
}

export function useDeleteAutomationMotivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; automationId: string }) => {
      const { error } = await (supabase as any).from("automation_motivos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: ["automation_motivos", v.automationId] });
      qc.invalidateQueries({ queryKey: ["automations-report"] });
      toast.success("Motivo apagado");
    },
    onError: (e) => toast.error(`Não foi possível apagar: ${(e as Error).message}`),
  });
}
