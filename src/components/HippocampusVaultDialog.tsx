import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Lock, Eye, EyeOff, Copy, Trash2, Lightbulb, BookOpen, Search, Pin, Baseline, Palette, BellPlus, UserPlus, Image as ImageIcon, MoreVertical, Undo2, Redo2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { VaultNoteComposer } from "@/components/vault/VaultNoteComposer";
import { decodeNote, encodeNote, htmlToText, noteColorBg, sanitizeHtml, type VaultNote } from "@/components/vault/vault-note";

// Quem pode ver o cofre. A verificação de verdade é feita no banco (migration
// 20261112150000_hipocampo_cofre_compartilhado.sql); esta lista só esconde o botão.
export const VAULT_MEMBER_EMAILS = [
  "angel.kauan@orcoma.com.br",
  "gabriel.anacleto@orcoma.com.br",
  "sofia.nardes@orcoma.com.br",
  "welder@orcoma.com.br",
  "timaracas@orcoma.com.br",
  "jadson.amaral@orcoma.com.br",
];

// Única conta que pode alterar a palavra-chave. A verificação de verdade é feita
// na função hippocampus_vault_change_keyword; aqui só esconde o botão.
export const VAULT_OWNER_EMAIL = "timaracas@orcoma.com.br";

interface VaultItem {
  id: string;
  title: string | null;
  content: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface VaultCredential {
  login: string;
  senha: string;
  caminho: string;
}

// Rascunho do item que está sendo editado. "kind" define qual formulário aparece.
interface VaultEditDraft {
  id: string;
  kind: "credential" | "rich" | "text";
  title: string;
  login: string;
  senha: string;
  caminho: string;
  text: string;
  html: string;
  base: VaultNote | null;
}

// Login, senha e caminho são guardados como JSON dentro do campo de conteúdo.
// Itens antigos (texto livre) continuam aparecendo como antes.
const encodeCredential = (c: VaultCredential) => JSON.stringify({ tipo: "credencial", ...c });

const decodeCredential = (raw: string): VaultCredential | null => {
  try {
    const d = JSON.parse(raw);
    if (d && d.tipo === "credencial") {
      return { login: String(d.login ?? ""), senha: String(d.senha ?? ""), caminho: String(d.caminho ?? "") };
    }
  } catch {
    // texto livre: não é credencial
  }
  return null;
};

// As funções do cofre ainda não estão nos tipos gerados do Supabase.
const db = supabase as any;

interface VaultTutorial {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

// Aba Tutoriais: os membros do cofre adicionam e excluem tutoriais (tabela hippocampus_tutorials).
function VaultTutorials({ query }: { query: string }) {
  const [tutorials, setTutorials] = useState<VaultTutorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await db.rpc("hippocampus_tutorials_list");
      if (cancelled) return;
      if (error) toast.error(error.message);
      else setTutorials((data ?? []) as VaultTutorial[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const handleAdd = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const { data, error } = await db.rpc("hippocampus_tutorials_add", { p_title: title, p_body: body });
      if (error) throw error;
      setTutorials((prev) => [data as VaultTutorial, ...prev]);
      setTitle("");
      setBody("");
      toast.success("Tutorial adicionado");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este tutorial?")) return;
    try {
      const { error } = await db.rpc("hippocampus_tutorials_delete", { p_id: id });
      if (error) throw error;
      setTutorials((prev) => prev.filter((t) => t.id !== id));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const q = query.trim().toLowerCase();
  const visible = q ? tutorials.filter((t) => `${t.title} ${t.body}`.toLowerCase().includes(q)) : tutorials;

  return (
    <div className="space-y-8">
      <KeepComposer title={title} onTitle={setTitle} canSave={!!title.trim() && !busy} onSave={handleAdd}>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Criar uma nota..."
          className="w-full resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
        />
      </KeepComposer>

      {loading ? (
        <p className="text-center text-sm text-muted-foreground">Carregando tutoriais...</p>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{q ? "Nenhum resultado." : "Nenhum tutorial ainda."}</p>
      ) : (
        <div style={{ columnWidth: 240, columnGap: 16 }}>
          {visible.map((t) => (
            <KeepCard key={t.id} title={t.title} onDelete={() => handleDelete(t.id)}>
              {t.body && <p className="whitespace-pre-wrap break-words text-sm">{t.body}</p>}
            </KeepCard>
          ))}
        </div>
      )}
    </div>
  );
}

const KEEP_SHADOW = "shadow-[0_1px_2px_0_rgba(60,64,67,.3),0_2px_6px_2px_rgba(60,64,67,.15)]";

// Caixa "Criar uma nota..." do Keep: fechada é uma barra; aberta mostra os campos e o botão Fechar (que salva).
function KeepComposer({ title, onTitle, canSave, onSave, children }: {
  title: string;
  onTitle: (v: string) => void;
  canSave: boolean;
  onSave: () => void | Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = async () => {
    if (canSave) await onSave();
    setOpen(false);
  };
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mx-auto flex h-12 w-full max-w-[600px] items-center rounded-lg bg-blue-900 px-4 text-left text-[15px] font-medium text-blue-100 ${KEEP_SHADOW}`}
      >
        Criar uma nota...
      </button>
    );
  }
  const toolIcons = [Baseline, Palette, BellPlus, UserPlus, ImageIcon, MoreVertical];
  return (
    <div className={`mx-auto w-full max-w-[600px] rounded-lg bg-blue-900 text-white [&_input::placeholder]:text-blue-200 [&_textarea::placeholder]:text-blue-200 ${KEEP_SHADOW}`}>
      <div className="flex items-center pr-3">
        <input
          autoFocus
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          placeholder="Título"
          className="w-full bg-transparent px-4 pb-1 pt-3 text-base font-medium outline-none"
        />
        <Pin className="mt-2 h-5 w-5 shrink-0 text-blue-200" aria-hidden />
      </div>
      <div className="space-y-1 px-4 pb-2">{children}</div>
      <div className="flex items-center gap-1 px-2 pb-2 text-blue-200">
        {toolIcons.map((Icon, i) => (
          <span key={i} aria-hidden className="p-2"><Icon className="h-[18px] w-[18px]" /></span>
        ))}
        <span aria-hidden className="p-2 opacity-40"><Undo2 className="h-[18px] w-[18px]" /></span>
        <span aria-hidden className="p-2 opacity-40"><Redo2 className="h-[18px] w-[18px]" /></span>
        <button type="button" onClick={close} className="ml-auto rounded px-6 py-2 text-sm font-medium text-white hover:bg-white/10">
          Fechar
        </button>
      </div>
    </div>
  );
}

function KeepField({ value, onChange, placeholder, type = "text" }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      autoComplete={type === "password" ? "new-password" : "off"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-transparent py-1.5 text-sm outline-none"
    />
  );
}

// Cartão de nota: borda cinza, sombra ao passar o mouse e ações que só aparecem no hover.
function KeepCard({ title, onDelete, onTitleClick, actions, bg, fresh, children }: {
  fresh?: boolean;
  title?: string | null;
  bg?: string | null;
  onDelete: () => void;
  onTitleClick?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      // Nota recém-criada "voa" da caixa de criar (acima) até o lugar dela no mosaico.
      initial={fresh ? { opacity: 0, y: -160, scale: 0.55 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 22 }}
      style={bg ? { backgroundColor: bg, transformOrigin: "top center" } : { transformOrigin: "top center" }}
      className={`group mb-4 break-inside-avoid rounded-lg border px-4 pt-4 transition-shadow ${bg ? "border-transparent text-white" : "border-border bg-card text-card-foreground"} hover:shadow-[0_1px_2px_0_rgba(60,64,67,.3),0_1px_3px_1px_rgba(60,64,67,.15)]`}>
      {title && (
        onTitleClick ? (
          <h3 className="mb-3 break-words text-base font-medium">
            <button type="button" onClick={onTitleClick} className="text-left hover:underline" title="Editar">
              {title}
            </button>
          </h3>
        ) : (
          <h3 className="mb-3 break-words text-base font-medium">{title}</h3>
        )
      )}
      <div className="space-y-1">{children}</div>
      <div className="mt-2 flex items-center gap-1 pb-2 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
        {actions}
        <button type="button" onClick={onDelete} aria-label="Excluir" className="ml-auto rounded-full p-2 text-muted-foreground hover:bg-muted">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
}

// Linha "Rótulo: valor" dentro do cartão, com botão de copiar no hover.
function KeepLine({ label, value, masked }: { label: string; value: string; masked?: boolean }) {
  if (!value) return null;
  return (
    <div className="group/line flex items-start gap-2 text-sm">
      <span className="min-w-0 flex-1 break-all">
        {label}: {masked ? "••••••••" : value}
      </span>
      <button
        type="button"
        onClick={() => { navigator.clipboard.writeText(value); toast.success(`${label} copiado`); }}
        className="text-muted-foreground transition-opacity hover:text-foreground md:opacity-0 md:group-hover/line:opacity-100"
        aria-label={`Copiar ${label}`}
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// Cofre vermelho: corpo, porta com roda de trava e puxador.
function VaultLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="2" y="3" width="28" height="23" rx="3.5" fill="#dc2626" />
      <rect x="5" y="6" width="22" height="17" rx="2" fill="#991b1b" />
      <rect x="7" y="8" width="18" height="13" rx="1.5" fill="#b91c1c" />
      <circle cx="16" cy="14.5" r="4.6" fill="#fecaca" />
      <circle cx="16" cy="14.5" r="2.2" fill="#dc2626" />
      <path d="M16 9.4v2.2M16 17.4v2.2M10.9 14.5h2.2M18.9 14.5h2.2" stroke="#fecaca" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="6" y="26" width="4" height="3" rx="1" fill="#7f1d1d" />
      <rect x="22" y="26" width="4" height="3" rx="1" fill="#7f1d1d" />
    </svg>
  );
}

// Moldura do Keep: barra superior com busca, menu lateral (Notas / Tutoriais) e área de notas.
function KeepShell({ tab, onTab, query, onQuery, children }: {
  tab: string;
  onTab: (t: string) => void;
  query: string;
  onQuery: (q: string) => void;
  children: React.ReactNode;
}) {
  const nav = [
    { key: "cofre", label: "Notas", Icon: Lightbulb },
    { key: "tutoriais", label: "Tutoriais", Icon: BookOpen },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-3 pr-12 sm:h-16 sm:gap-4 sm:px-4">
        <div className="flex shrink-0 items-center gap-2 xl:w-80">
          <VaultLogo className="h-8 w-8 shrink-0" />
          <span className="hidden whitespace-nowrap text-xl text-muted-foreground xl:inline">Cofre do Hipocampo - TI</span>
        </div>
        <div className="flex h-12 w-full max-w-[720px] items-center gap-3 rounded-lg bg-muted px-4 focus-within:bg-card focus-within:shadow-[0_1px_1px_0_rgba(65,69,73,.3),0_1px_3px_1px_rgba(65,69,73,.15)]">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Pesquisar"
            className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav className="flex shrink-0 gap-1 p-2 sm:w-16 sm:flex-col sm:items-center sm:px-2 sm:pt-2 lg:w-64 lg:items-stretch lg:pl-0">
          {nav.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => onTab(key)}
              title={label}
              aria-label={label}
              className={`flex h-12 items-center gap-4 rounded-full px-5 text-sm font-medium sm:w-12 sm:justify-center sm:px-0 lg:w-auto lg:justify-start lg:gap-6 lg:rounded-l-none lg:px-6 ${
                tab === key ? "bg-red-600/25 text-red-100" : "hover:bg-muted"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" /> <span className="sm:hidden lg:inline">{label}</span>
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

// Campo de palavra-chave com botão para mostrar/ocultar o texto.
function PasswordInput({ id, value, onChange, onKeyDown, autoFocus }: {
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        autoFocus={autoFocus}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
        aria-label={visible ? "Ocultar palavra-chave" : "Mostrar palavra-chave"}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}


type Phase = "loading" | "setup" | "unlock" | "unlocked";

// Diálogo de edição. Mostra o formulário certo para cada tipo de item.
// Recebe a chave pelo "key" do pai, então os campos começam com os valores do item.
function VaultEditDialog({ draft, busy, onClose, onSave }: {
  draft: VaultEditDraft | null;
  busy: boolean;
  onClose: () => void;
  onSave: (title: string, content: string) => void | Promise<void>;
}) {
  const [title, setTitle] = useState(draft?.title ?? "");
  const [login, setLogin] = useState(draft?.login ?? "");
  const [senha, setSenha] = useState(draft?.senha ?? "");
  const [caminho, setCaminho] = useState(draft?.caminho ?? "");
  const [text, setText] = useState(draft?.text ?? "");
  const editorRef = useRef<HTMLDivElement>(null);

  const handleSave = () => {
    if (!draft) return;
    if (draft.kind === "credential") {
      void onSave(title, encodeCredential({ login, senha, caminho }));
    } else if (draft.kind === "rich") {
      const { tipo: _tipo, ...rest } = draft.base ?? { tipo: "nota" as const, html: "" };
      void onSave(title, encodeNote({ ...rest, html: sanitizeHtml(editorRef.current?.innerHTML ?? "") }));
    } else {
      void onSave(title, text);
    }
  };

  return (
    <Dialog open={!!draft} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar item do cofre</DialogTitle>
        </DialogHeader>
        {draft && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="vault-edit-title">Título</Label>
              <Input id="vault-edit-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            {draft.kind === "credential" && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="vault-edit-login">Login</Label>
                  <Input id="vault-edit-login" value={login} onChange={(e) => setLogin(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="vault-edit-senha">Senha</Label>
                  <PasswordInput id="vault-edit-senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="vault-edit-caminho">Caminho</Label>
                  <Input id="vault-edit-caminho" value={caminho} onChange={(e) => setCaminho(e.target.value)} />
                </div>
              </>
            )}

            {draft.kind === "rich" && (
              <div className="space-y-1">
                <Label>Conteúdo</Label>
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(draft.html) }}
                  className="min-h-[8rem] rounded-md border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            )}

            {draft.kind === "text" && (
              <div className="space-y-1">
                <Label htmlFor="vault-edit-text">Conteúdo</Label>
                <Textarea id="vault-edit-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} disabled={busy}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HippocampusVaultDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [tab, setTab] = useState("cofre");
  const [query, setQuery] = useState("");
  const [keyword, setKeyword] = useState(""); // validada, fica só em memória
  const [input, setInput] = useState("");
  const [confirmInput, setConfirmInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [editDraft, setEditDraft] = useState<VaultEditDraft | null>(null);
  const [title, setTitle] = useState("");
  const [changing, setChanging] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [confirmNewKey, setConfirmNewKey] = useState("");
  const { user } = useAuth();
  const isOwner = (user?.email ?? "").trim().toLowerCase() === VAULT_OWNER_EMAIL;
  // Modal largo só com o cofre aberto; antes disso fica o modal pequeno da palavra-chave.
  const wide = phase === "unlocked";

  useEffect(() => {
    if (!open) {
      setPhase("loading");
      setTab("cofre");
      setQuery("");
      setKeyword("");
      setInput("");
      setConfirmInput("");
      setItems([]);
      setRevealed({});
      setError(null);
      setTitle("");
      setChanging(false);
      setNewKey("");
      setConfirmNewKey("");
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await db.rpc("hippocampus_vault_status");
      if (cancelled) return;
      if (error) {
        setError(error.message);
        setPhase("unlock");
        return;
      }
      setPhase(data ? "unlock" : "setup");
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Fecha o cofre 5 minutos depois de aberto: apaga a palavra-chave e os itens da memória.
  useEffect(() => {
    if (phase !== "unlocked") return;
    const timer = setTimeout(() => {
      setKeyword("");
      setItems([]);
      setRevealed({});
      setTitle("");
      setInput("");
      setChanging(false);
      setNewKey("");
      setConfirmNewKey("");
      setTab("cofre");
      setQuery("");
      setPhase("unlock");
      setError("O cofre fechou automaticamente após 5 minutos. Abra novamente.");
    }, 5 * 60 * 1000);
    return () => clearTimeout(timer);
  }, [phase]);

  // Avisa dos lembretes vencidos enquanto o cofre está aberto.
  const notifiedReminders = useRef(new Set<string>());
  useEffect(() => {
    if (phase !== "unlocked") return;
    const check = () => {
      const now = Date.now();
      items.forEach((it) => {
        const n = decodeNote(it.content);
        if (n?.lembrete && new Date(n.lembrete).getTime() <= now && !notifiedReminders.current.has(it.id)) {
          notifiedReminders.current.add(it.id);
          toast(`Lembrete: ${it.title || htmlToText(n.html).slice(0, 60) || "nota do cofre"}`);
        }
      });
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [phase, items]);

  const loadItems = async (kw: string) => {
    const { data, error } = await db.rpc("hippocampus_vault_list", { p_keyword: kw });
    if (error) throw error;
    setItems((data ?? []) as VaultItem[]);
  };

  const unlock = async (kw: string) => {
    await loadItems(kw);
    setKeyword(kw);
    setInput("");
    setConfirmInput("");
    setPhase("unlocked");
  };

  const handleSetup = async () => {
    setError(null);
    if (input.trim().length < 4) return setError("Use pelo menos 4 caracteres.");
    if (input !== confirmInput) return setError("As palavras-chave não conferem.");
    setBusy(true);
    try {
      const { error } = await db.rpc("hippocampus_vault_set_keyword", { p_keyword: input });
      if (error) throw error;
      await unlock(input);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    setError(null);
    if (!input) return;
    setBusy(true);
    try {
      await unlock(input);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (n: Omit<VaultNote, "tipo">) => {
    const payload = encodeNote(n);
    try {
      const { error } = await db.rpc("hippocampus_vault_add", { p_keyword: keyword, p_title: title, p_content: payload });
      if (error) throw error;
      setTitle("");
      const before = new Set(items.map((i) => i.id));
      const { data: list, error: listErr } = await db.rpc("hippocampus_vault_list", { p_keyword: keyword });
      if (listErr) throw listErr;
      const fresh = ((list ?? []) as VaultItem[]).filter((i) => !before.has(i.id)).map((i) => i.id);
      setFreshIds(new Set(fresh));
      setItems((list ?? []) as VaultItem[]);
      toast.success("Guardado no cofre");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este item do cofre? Ele some para os quatro.")) return;
    try {
      const { error } = await db.rpc("hippocampus_vault_delete", { p_keyword: keyword, p_id: id });
      if (error) throw error;
      await loadItems(keyword);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openEdit = (it: VaultItem) => {
    const cred = decodeCredential(it.content);
    const rich = decodeNote(it.content);
    setEditDraft({
      id: it.id,
      kind: cred ? "credential" : rich ? "rich" : "text",
      title: it.title ?? "",
      login: cred?.login ?? "",
      senha: cred?.senha ?? "",
      caminho: cred?.caminho ?? "",
      text: cred || rich ? "" : it.content,
      html: rich?.html ?? "",
      base: rich,
    });
  };

  const handleSaveEdit = async (title: string, content: string) => {
    if (!editDraft) return;
    setBusy(true);
    try {
      const { error } = await db.rpc("hippocampus_vault_update", {
        p_keyword: keyword,
        p_id: editDraft.id,
        p_title: title,
        p_content: content,
      });
      if (error) throw error;
      await loadItems(keyword);
      setEditDraft(null);
      toast.success("Item atualizado");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeKeyword = async () => {
    setError(null);
    if (newKey.trim().length < 4) return setError("Use pelo menos 4 caracteres.");
    if (newKey !== confirmNewKey) return setError("As palavras-chave não conferem.");
    setBusy(true);
    try {
      const { error } = await db.rpc("hippocampus_vault_change_keyword", { p_old: keyword, p_new: newKey });
      if (error) throw error;
      setKeyword(newKey);
      setChanging(false);
      setNewKey("");
      setConfirmNewKey("");
      toast.success("Palavra-chave alterada");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };


  const q = query.trim().toLowerCase();
  const visibleItems = q
    ? items.filter((it) => {
        const c = decodeCredential(it.content);
        const n = decodeNote(it.content);
        const hay = c ? `${c.login} ${c.caminho}` : n ? `${htmlToText(n.html)} ${n.marcador ?? ""}` : it.content;
        return `${it.title ?? ""} ${hay}`.toLowerCase().includes(q);
      })
    : items;

  if (wide) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-w-none flex-col gap-0 overflow-hidden border-border bg-background p-0 text-foreground w-[calc(100vw-1rem)] h-[calc(100dvh-1rem)] sm:w-[calc(100vw-3rem)] sm:h-[calc(100dvh-3rem)]">
          <DialogTitle className="sr-only">Cofre do Hipocampo</DialogTitle>
          <KeepShell tab={tab} onTab={setTab} query={query} onQuery={setQuery}>
            {tab === "cofre" ? (
              <div className="space-y-8">
                <VaultNoteComposer title={title} onTitle={setTitle} onSave={handleAdd} />

                {visibleItems.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">{q ? "Nenhum resultado." : "O cofre está vazio."}</p>
                ) : (
                  <div style={{ columnWidth: 240, columnGap: 16 }}>
                    {visibleItems.map((it) => {
                      const show = !!revealed[it.id];
                      const cred = decodeCredential(it.content);
                      const rich = decodeNote(it.content);
                      return (
                        <KeepCard
                          key={it.id}
                          title={it.title || "Sem título"}
                          bg={noteColorBg(rich?.cor)}
                          fresh={freshIds.has(it.id)}
                          onDelete={() => handleDelete(it.id)}
                          onTitleClick={() => openEdit(it)}
                          actions={
                            <button
                              type="button"
                              onClick={() => setRevealed((r) => ({ ...r, [it.id]: !show }))}
                              aria-label={show ? "Ocultar" : "Revelar"}
                              className="rounded-full p-2 text-muted-foreground hover:bg-muted"
                            >
                              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          }
                        >
                          {cred ? (
                            <>
                              <KeepLine label="Login" value={cred.login} />
                              <KeepLine label="Senha" value={cred.senha} masked={!show} />
                              <KeepLine label="Caminho" value={cred.caminho} />
                            </>
                          ) : rich ? (
                            <>
                              {rich.html && (show ? (
                                <div
                                  className="break-words text-sm [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold"
                                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(rich.html) }}
                                />
                              ) : (
                                <div className="text-sm">••••••••••••</div>
                              ))}
                              {show && rich.imagens && rich.imagens.length > 0 && (
                                <div className="space-y-2 pt-1">
                                  {rich.imagens.map((src, i) => <img key={i} src={src} alt="" className="w-full rounded" />)}
                                </div>
                              )}
                              {(rich.marcador || rich.lembrete) && (
                                <div className="flex flex-wrap gap-1 pt-2 text-xs">
                                  {rich.marcador && <span className="rounded-full bg-black/25 px-2 py-0.5">{rich.marcador}</span>}
                                  {rich.lembrete && (
                                    <span className="rounded-full bg-black/25 px-2 py-0.5">
                                      ⏰ {new Date(rich.lembrete).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="whitespace-pre-wrap break-words text-sm">{show ? it.content : "••••••••••••"}</div>
                          )}
                        </KeepCard>
                      );
                    })}
                  </div>
                )}

                {isOwner && (
                  <div className="border-t border-border pt-4">
                    {!changing ? (
                      <div className="flex justify-end">
                        <Button size="sm" variant="outline" onClick={() => { setChanging(true); setError(null); }}>
                          Alterar palavra-chave
                        </Button>
                      </div>
                    ) : (
                      <div className="mx-auto w-full max-w-md space-y-3 rounded-lg border border-border p-3">
                        <div className="space-y-2">
                          <Label htmlFor="vault-new-key-change">Nova palavra-chave</Label>
                          <PasswordInput id="vault-new-key-change" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="vault-confirm-new-key">Confirmar nova palavra-chave</Label>
                          <PasswordInput id="vault-confirm-new-key" value={confirmNewKey} onChange={(e) => setConfirmNewKey(e.target.value)} />
                        </div>
                        {error && <p className="text-sm text-destructive">{error}</p>}
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => { setChanging(false); setNewKey(""); setConfirmNewKey(""); setError(null); }}>
                            Cancelar
                          </Button>
                          <Button size="sm" onClick={handleChangeKeyword} disabled={busy}>Salvar nova palavra-chave</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <VaultTutorials query={query} />
            )}
          </KeepShell>
        </DialogContent>
        <VaultEditDialog
          key={editDraft?.id ?? "closed"}
          draft={editDraft}
          busy={busy}
          onClose={() => setEditDraft(null)}
          onSave={handleSaveEdit}
        />
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <Lock className="h-5 w-5" /> Cofre do Hipocampo
          </DialogTitle>
        </DialogHeader>

        {phase === "loading" && <p className="text-sm text-muted-foreground">Carregando...</p>}

        {phase === "setup" && (
          <div className="mx-auto w-full max-w-md space-y-4">
            <p className="text-sm text-muted-foreground">
              O cofre ainda não tem palavra-chave. Defina uma agora: ela fica guardada no banco (como hash) e será pedida sempre que o cofre for aberto.
            </p>
            <div className="space-y-2">
              <Label htmlFor="vault-new-key">Palavra-chave</Label>
              <PasswordInput id="vault-new-key" value={input} onChange={(e) => setInput(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vault-confirm-key">Confirmar palavra-chave</Label>
              <PasswordInput id="vault-confirm-key" value={confirmInput} onChange={(e) => setConfirmInput(e.target.value)} />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button onClick={handleSetup} disabled={busy}>Definir palavra-chave</Button>
            </DialogFooter>
          </div>
        )}

        {phase === "unlock" && (
          <div className="mx-auto w-full max-w-md space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vault-key">Palavra-chave</Label>
              <PasswordInput
                id="vault-key"
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleUnlock(); }}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button onClick={handleUnlock} disabled={busy || !input}>Abrir cofre</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
