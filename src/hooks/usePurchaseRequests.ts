import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { attachmentMime, ATTACHMENT_FORMATS_LABEL, storageSafeName } from "@/lib/attachment-types";

export const MAX_PURCHASE_FILE_MB = 2;

export function validatePurchaseFiles(files: File[]) {
  for (const file of files) {
    if (!attachmentMime(file)) throw new Error(`"${file.name}": use ${ATTACHMENT_FORMATS_LABEL}.`);
    if (file.size > MAX_PURCHASE_FILE_MB * 1024 * 1024) {
      throw new Error(`"${file.name}" excede o limite de ${MAX_PURCHASE_FILE_MB}MB.`);
    }
  }
}

export type PurchaseCategory = "menor" | "maior";
export type PurchaseStatus = "pending" | "approved" | "rejected";

export type PurchaseItem = { name: string; quantity: number; unit_price: number };
export type PurchaseAttachment = { name: string; path: string; mime: string; size: number };

export type PurchaseRequest = {
  id: string;
  title: string;
  category: PurchaseCategory | null;
  functionality: string | null;
  description: string | null;
  risks: string | null;
  supplier: string | null;
  items: PurchaseItem[];
  attachments: PurchaseAttachment[];
  total_amount: number;
  status: PurchaseStatus;
  decision_note: string | null;
  requested_by: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decided_email: string | null;
  decided_ip: string | null;
  decided_device: string | null;
  decided_via: "email" | "sistema" | null;
  created_at: string;
};

type PurchaseInsert = Pick<PurchaseRequest, "title"> &
  Partial<Pick<PurchaseRequest, "category" | "functionality" | "description" | "risks" | "supplier" | "items" | "attachments" | "requested_by">>;
type PurchaseUpdate = Partial<Pick<PurchaseRequest, "status" | "decision_note">>;

type PurchaseDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      purchase_requests: {
        Row: PurchaseRequest;
        Insert: PurchaseInsert;
        Update: PurchaseUpdate;
        Relationships: [];
      };
    };
  };
};

// Reuse the authenticated client while generated types lag behind the purchases migration.
const purchaseClient = supabase as unknown as SupabaseClient<PurchaseDatabase>;

const QUERY_KEY = ["purchase-requests"];

/** Pedidos desde o início do mês anterior: o suficiente para o comparativo mensal e para o kanban. */
export function usePurchaseRequests() {
  return useQuery({
    queryKey: QUERY_KEY,
    staleTime: 30_000,
    queryFn: async () => {
      const now = new Date();
      const since = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const { data, error } = await purchaseClient
        .from("purchase_requests")
        .select("*")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        items: Array.isArray(r.items) ? r.items : [],
        attachments: Array.isArray(r.attachments) ? r.attachments : [],
        total_amount: Number(r.total_amount),
      }));
    },
  });
}

export function useCreatePurchaseRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ files, ...input }: Omit<PurchaseInsert, "requested_by" | "attachments"> & { files: File[] }) => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) throw new Error("Não autenticado");
      validatePurchaseFiles(files);

      // Mesmo bucket do Kanban/Tarefas: as políticas existentes cobrem <user_id>/...
      const attachments: PurchaseAttachment[] = [];
      for (const [i, file] of files.entries()) {
        const path = `${uid}/compras/${Date.now()}_${i}_${storageSafeName(file.name)}`;
        const { error: upErr } = await supabase.storage.from("task-attachments").upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        attachments.push({ name: file.name, path, mime: attachmentMime(file)!, size: file.size });
      }

      const { data: created, error } = await purchaseClient
        .from("purchase_requests")
        .insert({ ...input, attachments, requested_by: uid })
        .select("id")
        .single();
      if (error) throw error;

      // O pedido já está salvo; se o e-mail falhar, avisamos sem perder o registro.
      const { data: mail, error: mailErr } = await supabase.functions.invoke("compras-email", {
        body: { action: "notify", request_id: created.id },
      });
      const mailFailed = mailErr || (mail as { error?: string } | null)?.error;
      return { emailSent: !mailFailed };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      if (res.emailSent) toast.success("Pedido registrado e enviado por e-mail para aprovação");
      else toast.warning("Pedido registrado, mas o e-mail de aprovação não foi enviado.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDecidePurchaseRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, decision_note }: { id: string } & PurchaseUpdate) => {
      const { error } = await purchaseClient
        .from("purchase_requests")
        .update({ status, decision_note: decision_note ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeletePurchaseRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await purchaseClient.from("purchase_requests").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: (e: Error) => toast.error(e.message),
  });
}
