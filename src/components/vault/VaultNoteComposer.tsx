import { useRef, useState } from "react";
import {
  Baseline, Palette, BellPlus, Image as ImageIcon, MoreVertical, Undo2, Redo2, Pin,
  Bold, Italic, Underline, RemoveFormatting, Check, Clock, X, Tag, PenLine,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { NOTE_COLORS, noteColorBg, sanitizeHtml, htmlToText, fileToSmallDataUrl, type VaultNote } from "./vault-note";

const SHADOW = "shadow-[0_1px_2px_0_rgba(60,64,67,.3),0_2px_6px_2px_rgba(60,64,67,.15)]";
const MAX_IMAGES = 4;

const fmtReminder = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// Mesmo Date com a hora trocada (hoje 18:00, amanhã 08:00, segunda 08:00).
const at = (base: Date, days: number, hour: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};

function ToolBtn({ label, active, disabled, onClick, children }: {
  label: string; active?: boolean; disabled?: boolean; onClick?: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // não tira a seleção do editor
      onClick={onClick}
      className={`rounded-full p-2 text-red-100 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent ${active ? "bg-white/15" : ""}`}
    >
      {children}
    </button>
  );
}

const menuItem = "w-full rounded px-3 py-2 text-left text-sm text-foreground hover:bg-muted";

// Painel de desenho: o traço vira uma imagem anexada à nota.
function DrawingPad({ onDone, onCancel }: { onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ref.current!.getContext("2d")!;
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = pos(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const reset = () => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
  };

  return (
    <div className="mx-4 mb-2 rounded-md bg-white p-2">
      <canvas
        ref={(el) => {
          (ref as React.MutableRefObject<HTMLCanvasElement | null>).current = el;
          if (el && !el.dataset.init) { el.dataset.init = "1"; el.width = 560; el.height = 280; reset(); }
        }}
        className="h-auto w-full touch-none rounded border border-neutral-300"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={() => { drawing.current = false; }}
      />
      <div className="mt-2 flex justify-end gap-2 text-sm text-neutral-900">
        <button type="button" onClick={reset} className="rounded px-3 py-1 hover:bg-neutral-100">Limpar</button>
        <button type="button" onClick={onCancel} className="rounded px-3 py-1 hover:bg-neutral-100">Cancelar</button>
        <button type="button" onClick={() => onDone(ref.current!.toDataURL("image/png"))} className="rounded bg-red-700 px-3 py-1 text-white hover:bg-red-600">
          Adicionar à nota
        </button>
      </div>
    </div>
  );
}

export function VaultNoteComposer({ title, onTitle, onSave }: {
  title: string;
  onTitle: (v: string) => void;
  onSave: (note: Omit<VaultNote, "tipo">) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [cor, setCor] = useState("padrao");
  const [marcador, setMarcador] = useState("");
  const [lembrete, setLembrete] = useState<string | undefined>();
  const [imagens, setImagens] = useState<string[]>([]);
  const [showFormat, setShowFormat] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [customDate, setCustomDate] = useState("");
  const [empty, setEmpty] = useState(true);
  const editor = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [labelEditing, setLabelEditing] = useState(false);

  const bg = noteColorBg(cor);
  const cmd = (name: string, value?: string) => {
    editor.current?.focus();
    document.execCommand(name, false, value);
    setEmpty(!(editor.current?.textContent ?? "").trim());
  };

  const reset = () => {
    setCor("padrao"); setMarcador(""); setLembrete(undefined); setImagens([]);
    setShowFormat(false); setDrawing(false); setCustomDate(""); setEmpty(true); setLabelEditing(false);
    onTitle("");
  };

  const close = async () => {
    const html = sanitizeHtml(editor.current?.innerHTML ?? "");
    const hasText = !!htmlToText(html).trim();
    if (title.trim() || hasText || imagens.length) {
      await onSave({
        html: hasText ? html : "",
        cor: cor === "padrao" ? undefined : cor,
        marcador: marcador.trim() || undefined,
        lembrete,
        imagens: imagens.length ? imagens : undefined,
      });
    }
    reset();
    setOpen(false);
  };

  const addImage = async (files: FileList | null) => {
    if (!files) return;
    try {
      const next = [...imagens];
      for (const f of Array.from(files)) {
        if (next.length >= MAX_IMAGES) { toast.error(`No máximo ${MAX_IMAGES} imagens por nota`); break; }
        next.push(await fileToSmallDataUrl(f));
      }
      setImagens(next);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mx-auto flex h-12 w-full max-w-[600px] items-center rounded-lg bg-red-950 px-4 text-left text-[15px] font-medium text-red-100 ${SHADOW}`}
      >
        Criar uma nota...
      </button>
    );
  }

  const now = new Date();
  const laterToday = at(now, 0, 18);
  const reminderOptions = [
    ...(laterToday > now ? [{ label: "Ainda hoje, mais tarde", date: laterToday, hint: "18:00" }] : []),
    { label: "Amanhã", date: at(now, 1, 8), hint: "08:00" },
    { label: "Próxima semana", date: at(now, ((8 - now.getDay()) % 7) || 7, 8), hint: "seg., 08:00" },
  ];
  const pickReminder = (d: Date) => { setLembrete(d.toISOString()); setReminderOpen(false); };

  return (
    <div
      className={`mx-auto w-full max-w-[600px] rounded-lg text-white ${SHADOW} ${bg ? "" : "bg-red-950"}`}
      style={bg ? { backgroundColor: bg } : undefined}
    >
      <div className="flex items-center pr-3">
        <input
          autoFocus
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          placeholder="Título"
          className="w-full bg-transparent px-4 pb-1 pt-3 text-base font-medium outline-none placeholder:text-red-200"
        />
        <Pin className="mt-2 h-5 w-5 shrink-0 text-red-200" aria-hidden />
      </div>

      <div className="relative px-4 pb-2">
        {empty && <span className="pointer-events-none absolute left-4 top-1.5 text-sm text-red-200">Criar uma nota...</span>}
        <div
          ref={editor}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={() => setEmpty(!(editor.current?.textContent ?? "").trim())}
          className="min-h-[72px] max-h-[30vh] md:max-h-[40vh] overflow-y-auto break-words py-1.5 text-sm outline-none [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold"
        />
      </div>

      {(imagens.length > 0 || marcador || lembrete) && (
        <div className="space-y-2 px-4 pb-2">
          {imagens.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {imagens.map((src, i) => (
                <div key={i} className="relative">
                  <img src={src} alt="" className="h-20 w-20 rounded object-cover" />
                  <button
                    type="button"
                    aria-label="Remover imagem"
                    onClick={() => setImagens((p) => p.filter((_, j) => j !== i))}
                    className="absolute -right-1 -top-1 rounded-full bg-black/70 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            {marcador && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1">
                <Tag className="h-3 w-3" /> {marcador}
                <button type="button" aria-label="Remover marcador" onClick={() => setMarcador("")}><X className="h-3 w-3" /></button>
              </span>
            )}
            {lembrete && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1">
                <Clock className="h-3 w-3" /> {fmtReminder(lembrete)}
                <button type="button" aria-label="Remover lembrete" onClick={() => setLembrete(undefined)}><X className="h-3 w-3" /></button>
              </span>
            )}
          </div>
        </div>
      )}

      {drawing && (
        <DrawingPad
          onCancel={() => setDrawing(false)}
          onDone={(url) => {
            if (imagens.length >= MAX_IMAGES) toast.error(`No máximo ${MAX_IMAGES} imagens por nota`);
            else setImagens((p) => [...p, url]);
            setDrawing(false);
          }}
        />
      )}

      {showFormat && (
        <div className="mx-3 mb-2 flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-md bg-card px-2 py-1 text-card-foreground">
          {[
            { l: "Título 1", t: "H1", run: () => cmd("formatBlock", "h1") },
            { l: "Título 2", t: "H2", run: () => cmd("formatBlock", "h2") },
            { l: "Texto normal", t: "Aa", run: () => cmd("formatBlock", "div") },
          ].map((b) => (
            <button key={b.l} type="button" title={b.l} aria-label={b.l} onMouseDown={(e) => e.preventDefault()} onClick={b.run}
              className="rounded px-3 py-1.5 text-sm font-semibold hover:bg-muted">{b.t}</button>
          ))}
          <span className="mx-1 h-5 w-px bg-border" />
          <button type="button" title="Negrito" aria-label="Negrito" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("bold")} className="rounded p-2 hover:bg-muted"><Bold className="h-4 w-4" /></button>
          <button type="button" title="Itálico" aria-label="Itálico" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("italic")} className="rounded p-2 hover:bg-muted"><Italic className="h-4 w-4" /></button>
          <button type="button" title="Sublinhado" aria-label="Sublinhado" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("underline")} className="rounded p-2 hover:bg-muted"><Underline className="h-4 w-4" /></button>
          <button type="button" title="Limpar formatação" aria-label="Limpar formatação" onMouseDown={(e) => e.preventDefault()} onClick={() => { cmd("removeFormat"); cmd("formatBlock", "div"); }} className="rounded p-2 hover:bg-muted"><RemoveFormatting className="h-4 w-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-0.5 px-2 pb-2">
        <ToolBtn label="Opções de formatação" active={showFormat} onClick={() => setShowFormat((v) => !v)}><Baseline className="h-[18px] w-[18px]" /></ToolBtn>

        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Cor do fundo" title="Cor do fundo" className="rounded-full p-2 text-red-100 hover:bg-white/10"><Palette className="h-[18px] w-[18px]" /></button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-auto p-3">
            <div className="grid grid-cols-6 gap-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() => setCor(c.key)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${cor === c.key ? "border-purple-500" : "border-border"}`}
                  style={{ backgroundColor: c.bg ?? "#450a0a" }}
                >
                  {cor === c.key && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Popover open={reminderOpen} onOpenChange={setReminderOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Lembrar depois" title="Lembrar depois" className="rounded-full p-2 text-red-100 hover:bg-white/10"><BellPlus className="h-[18px] w-[18px]" /></button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-72 p-0">
            <p className="px-4 pb-2 pt-3 text-sm font-medium">Lembrar depois</p>
            <p className="px-4 pb-2 text-xs text-muted-foreground">O aviso aparece aqui enquanto o cofre estiver aberto.</p>
            {reminderOptions.map((o) => (
              <button key={o.label} type="button" onClick={() => pickReminder(o.date)} className="flex w-full justify-between px-4 py-2 text-sm hover:bg-muted">
                <span>{o.label}</span><span className="text-muted-foreground">{o.hint}</span>
              </button>
            ))}
            <div className="border-t p-3">
              <p className="mb-2 flex items-center gap-2 text-sm"><Clock className="h-4 w-4" /> Escolher data e hora</p>
              <input type="datetime-local" value={customDate} onChange={(e) => setCustomDate(e.target.value)} className="w-full rounded border bg-background px-2 py-1 text-sm" />
              <button
                type="button"
                disabled={!customDate}
                onClick={() => pickReminder(new Date(customDate))}
                className="mt-2 w-full rounded bg-red-700 py-1.5 text-sm text-white disabled:opacity-40"
              >
                Salvar
              </button>
            </div>
          </PopoverContent>
        </Popover>

        <ToolBtn label="Adicionar imagem" onClick={() => fileInput.current?.click()}><ImageIcon className="h-[18px] w-[18px]" /></ToolBtn>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addImage(e.target.files); e.target.value = ""; }} />

        <Popover open={moreOpen} onOpenChange={(v) => { setMoreOpen(v); if (!v) setLabelEditing(false); }}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Mais" title="Mais" className="rounded-full p-2 text-red-100 hover:bg-white/10"><MoreVertical className="h-[18px] w-[18px]" /></button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-60 p-1">
            {labelEditing ? (
              <form
                className="flex gap-2 p-2"
                onSubmit={(e) => { e.preventDefault(); setLabelEditing(false); setMoreOpen(false); }}
              >
                <input
                  autoFocus
                  value={marcador}
                  onChange={(e) => setMarcador(e.target.value)}
                  placeholder="Nome do marcador"
                  maxLength={30}
                  className="min-w-0 flex-1 rounded border bg-background px-2 py-1 text-sm"
                />
                <button type="submit" className="rounded bg-red-700 px-3 text-sm text-white">OK</button>
              </form>
            ) : (
              <>
                <button type="button" className={menuItem} onClick={() => setLabelEditing(true)}>
                  <Tag className="mr-2 inline h-4 w-4" />{marcador ? "Editar marcador" : "Adicionar marcador"}
                </button>
                <button type="button" className={menuItem} onClick={() => { setDrawing(true); setMoreOpen(false); }}>
                  <PenLine className="mr-2 inline h-4 w-4" />Adicionar desenho
                </button>
              </>
            )}
          </PopoverContent>
        </Popover>

        <ToolBtn label="Desfazer" onClick={() => cmd("undo")}><Undo2 className="h-[18px] w-[18px]" /></ToolBtn>
        <ToolBtn label="Refazer" onClick={() => cmd("redo")}><Redo2 className="h-[18px] w-[18px]" /></ToolBtn>

        <button type="button" onClick={close} className="ml-auto rounded px-6 py-2 text-sm font-medium text-white hover:bg-white/10">
          Fechar
        </button>
      </div>
    </div>
  );
}
