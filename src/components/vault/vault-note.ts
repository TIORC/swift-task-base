// Nota rica do cofre: guardada como JSON no campo de conteúdo (o banco não muda).
// Notas antigas (texto livre ou credencial) continuam sendo lidas pelo componente do cofre.
export interface VaultNote {
  tipo: "nota";
  html: string;
  cor?: string; // chave de NOTE_COLORS
  marcador?: string;
  lembrete?: string; // ISO
  imagens?: string[]; // data URLs (já reduzidas)
}

// Paleta escura do Keep.
export const NOTE_COLORS: { key: string; label: string; bg: string | null }[] = [
  { key: "padrao", label: "Padrão", bg: null },
  { key: "coral", label: "Coral", bg: "#77172e" },
  { key: "pessego", label: "Pêssego", bg: "#692b17" },
  { key: "areia", label: "Areia", bg: "#7c4a03" },
  { key: "menta", label: "Menta", bg: "#264d3b" },
  { key: "salvia", label: "Sálvia", bg: "#0c625d" },
  { key: "neblina", label: "Neblina", bg: "#256377" },
  { key: "tempestade", label: "Tempestade", bg: "#284255" },
  { key: "anoitecer", label: "Anoitecer", bg: "#472e5b" },
  { key: "flor", label: "Flor", bg: "#6c394f" },
  { key: "argila", label: "Argila", bg: "#4b443a" },
  { key: "giz", label: "Giz", bg: "#232427" },
];

export const noteColorBg = (key?: string) => NOTE_COLORS.find((c) => c.key === key)?.bg ?? null;

export const encodeNote = (n: Omit<VaultNote, "tipo">) => JSON.stringify({ tipo: "nota", ...n });

export const decodeNote = (raw: string): VaultNote | null => {
  try {
    const d = JSON.parse(raw);
    if (d && d.tipo === "nota") {
      return {
        tipo: "nota",
        html: String(d.html ?? ""),
        cor: d.cor ? String(d.cor) : undefined,
        marcador: d.marcador ? String(d.marcador) : undefined,
        lembrete: d.lembrete ? String(d.lembrete) : undefined,
        imagens: Array.isArray(d.imagens)
          ? d.imagens.filter((s: unknown) => typeof s === "string" && s.startsWith("data:image/"))
          : [],
      };
    }
  } catch {
    // não é nota rica
  }
  return null;
};

const ALLOWED_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "H1", "H2", "DIV", "P", "BR", "SPAN"]);

// Mantém só formatação básica e remove atributos, scripts e qualquer outra tag.
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED"].includes(el.tagName)) {
            el.remove();
            return;
          }
          walk(el);
          el.replaceWith(...Array.from(el.childNodes));
          return;
        }
        Array.from(el.attributes).forEach((a) => el.removeAttribute(a.name));
        walk(el);
      } else if (child.nodeType !== Node.TEXT_NODE) {
        child.remove();
      }
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export const htmlToText = (html: string) => {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  return doc.body.textContent ?? "";
};

// Reduz a imagem (lado maior 900px, JPEG) para caber no campo de conteúdo.
export function fileToSmallDataUrl(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Não foi possível ler a imagem"));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Arquivo de imagem inválido"));
    };
    img.src = url;
  });
}
