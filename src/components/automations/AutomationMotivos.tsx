import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, Trash2 } from "lucide-react";
import { useAutomationMotivos, useCreateAutomationMotivo, useDeleteAutomationMotivo, MOTIVO_MAX_CHARS, type AutomationMotivo } from "@/hooks/useAutomationMotivos";
import { attachmentPublicUrl } from "@/hooks/useAutomationAttachments";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ChatComposer, CHAT_IMAGE_FALLBACK } from "@/components/automations/ChatComposer";

const dataHora = (iso: string) => format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

interface Props {
  automationId: string;
  /** Quem pode mexer na automação registra motivos; os demais só leem. */
  canManage: boolean;
}

/** Histórico de motivos da automação (mais recente em cima). */
export function AutomationMotivos({ automationId, canManage }: Props) {
  const { user } = useAuth();
  const { data: motivos = [], isLoading } = useAutomationMotivos(automationId);
  const create = useCreateAutomationMotivo();
  const remove = useDeleteAutomationMotivo();

  const send = async (text: string, files: File[]) => {
    try {
      await create.mutateAsync({ automationId, content: text || CHAT_IMAGE_FALLBACK, files });
      return true;
    } catch {
      // O erro já aparece em toast pelo hook.
      return false;
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-[13px] font-bold text-foreground">Motivos de não finalização</h4>
        <p className="text-[11px] text-muted-foreground">
          Registre por que a automação ainda não foi concluída. Cada motivo fica com a data e o autor. Até {MOTIVO_MAX_CHARS.toLocaleString("pt-BR")} caracteres, com emojis e imagens.
        </p>
      </div>

      {canManage && (
        <ChatComposer
          placeholder="Por que ainda não foi finalizada?"
          busy={create.isPending}
          maxLength={MOTIVO_MAX_CHARS}
          onSend={send}
        />
      )}

      {isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : motivos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-7 text-center text-[13px] text-muted-foreground">
          Nenhum motivo registrado ainda.
        </div>
      ) : (
        <div className="space-y-3">
          {motivos.map((m) => (
            <MotivoItem
              key={m.id}
              motivo={m}
              canDelete={m.user_id === user?.id}
              onDelete={() => {
                if (window.confirm("Apagar este motivo?")) remove.mutate({ id: m.id, automationId });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MotivoItem({ motivo, canDelete, onDelete }: { motivo: AutomationMotivo; canDelete: boolean; onDelete: () => void }) {
  const apenasImagem = motivo.content === CHAT_IMAGE_FALLBACK && motivo.images.length > 0;
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3">
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[11px] font-semibold tabular-nums text-foreground">{dataHora(motivo.created_at)}</span>
          <span className="text-[11px] text-muted-foreground">{motivo.profile?.full_name || "Sem nome"}</span>
        </div>
        {canDelete && (
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={onDelete} aria-label="Apagar motivo" title="Apagar motivo">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      {!apenasImagem && (
        <p className="whitespace-pre-wrap break-words text-sm text-foreground">{motivo.content}</p>
      )}
      {motivo.images.length > 0 && (
        <div className={`flex flex-wrap gap-1.5 ${apenasImagem ? "" : "mt-2"}`}>
          {motivo.images.map((path) => (
            <a key={path} href={attachmentPublicUrl(path)} target="_blank" rel="noreferrer">
              <img
                src={attachmentPublicUrl(path)}
                alt="Imagem do motivo"
                loading="lazy"
                className="max-h-40 max-w-full rounded-md border border-border object-contain"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/** Faixa no topo da automação com o motivo mais recente; leva à aba Motivos ao clicar. */
export function MotivoAtualCard({ automationId, onOpen }: { automationId: string; onOpen: () => void }) {
  const { data: motivos = [] } = useAutomationMotivos(automationId);
  const ultimo = motivos[0];
  if (!ultimo) return null;
  const previa = ultimo.content === CHAT_IMAGE_FALLBACK ? "📷 Imagem" : ultimo.content;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mx-5 mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-left transition-colors hover:bg-amber-500/15"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-300">
          Motivo atual · {dataHora(ultimo.created_at)} · {ultimo.profile?.full_name || "Sem nome"}
        </span>
        <span className="shrink-0 text-[10px] text-muted-foreground">
          {motivos.length} {motivos.length === 1 ? "registro" : "registros"}
        </span>
      </div>
      <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap break-words text-xs text-foreground">{previa}</p>
    </button>
  );
}
