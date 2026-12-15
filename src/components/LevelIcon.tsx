import { useId, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";

// Ícones próprios dos níveis (1 = Ferro … 8 = Desafiante), cada um com aura luminosa.
// Desenhados em viewBox 24x24. Animação: entrada com mola, aura respirando,
// símbolo flutuando e um leve balanço no hover. Respeita prefers-reduced-motion.

interface Tier {
  cor: string;
  borda: string;
  aura: string;
  forma: ReactNode;
}

const TIERS: Tier[] = [
  // 1 · Ferro — engrenagem
  {
    cor: "#94a3b8",
    borda: "#475569",
    aura: "#94a3b8",
    forma: (
      <>
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="#94a3b8" strokeWidth="2.6" strokeDasharray="2.4 2.2" />
        <circle cx="12" cy="12" r="6.5" />
        <circle cx="12" cy="12" r="2.6" fill="#0f172a" />
      </>
    ),
  },
  // 2 · Bronze — escudo
  {
    cor: "#d97706",
    borda: "#78350f",
    aura: "#f59e0b",
    forma: <path d="M12 2.5 L19.5 5.5 V11.5 C19.5 16.5 16.5 20 12 21.5 C7.5 20 4.5 16.5 4.5 11.5 V5.5 Z" />,
  },
  // 3 · Prata — estrela de quatro pontas
  {
    cor: "#e2e8f0",
    borda: "#64748b",
    aura: "#cbd5e1",
    forma: <path d="M12 1.5 L14.6 9.4 L22.5 12 L14.6 14.6 L12 22.5 L9.4 14.6 L1.5 12 L9.4 9.4 Z" />,
  },
  // 4 · Ouro — coroa
  {
    cor: "#facc15",
    borda: "#a16207",
    aura: "#fde047",
    forma: (
      <>
        <path d="M2.5 8 L7.5 12.5 L12 4.5 L16.5 12.5 L21.5 8 L19.5 18.5 H4.5 Z" />
        <rect x="4.5" y="18.5" width="15" height="2.5" rx="0.6" />
      </>
    ),
  },
  // 5 · Platina — cristal hexagonal
  {
    cor: "#67e8f9",
    borda: "#0e7490",
    aura: "#22d3ee",
    forma: (
      <>
        <path d="M12 1.5 L21 6.75 V17.25 L12 22.5 L3 17.25 V6.75 Z" />
        <path d="M3 6.75 L12 12 L21 6.75 M12 12 V22.5" fill="none" stroke="#0e7490" strokeWidth="0.9" />
      </>
    ),
  },
  // 6 · Diamante — gema facetada
  {
    cor: "#60a5fa",
    borda: "#1e3a8a",
    aura: "#3b82f6",
    forma: (
      <>
        <path d="M6 3.5 H18 L22.5 9 L12 21.5 L1.5 9 Z" />
        <path d="M1.5 9 H22.5 M9 3.5 L12 9 L15 3.5 M12 9 V21.5" fill="none" stroke="#1e3a8a" strokeWidth="0.9" />
      </>
    ),
  },
  // 7 · Mestre — raio
  {
    cor: "#c084fc",
    borda: "#6b21a8",
    aura: "#a855f7",
    forma: <path d="M13.5 1.5 L3.5 14 H10.5 L9.5 22.5 L20.5 9.5 H13.5 Z" />,
  },
  // 8 · Desafiante — coroa com joia
  {
    cor: "#f43f5e",
    borda: "#881337",
    aura: "#fb7185",
    forma: (
      <>
        <path d="M1.5 17 L3.5 5.5 L8.5 11 L12 3.5 L15.5 11 L20.5 5.5 L22.5 17 Z" />
        <rect x="1.5" y="17.5" width="21" height="3.5" rx="0.8" />
        <circle cx="12" cy="13.5" r="1.8" fill="#fff1f2" />
      </>
    ),
  },
];

const ORIGEM: CSSProperties = { transformBox: "fill-box", transformOrigin: "center" };

// Entrada em sequência para listas de níveis (motion.div variants={LISTA_NIVEIS} initial="hidden" animate="show").
export const LISTA_NIVEIS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};
export const ITEM_NIVEL: Variants = {
  hidden: { opacity: 0, x: -10 },
  show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

export function LevelIcon({ level, size = 24, className }: { level: number; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const reduzir = useReducedMotion();
  const t = TIERS[Math.min(Math.max(level, 1), TIERS.length) - 1];
  const glow = `drop-shadow(0 0 2px ${t.aura}) drop-shadow(0 0 5px ${t.aura})`;
  const loop = <T,>(extra: T): T | undefined => (reduzir ? undefined : extra);

  return (
    <motion.svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`Nível ${level}`}
      style={{ overflow: "visible", flexShrink: 0 }}
      whileHover={reduzir ? undefined : { scale: 1.15, rotate: [0, -6, 6, 0] }}
      transition={{ type: "spring", stiffness: 320, damping: 14 }}
    >
      <defs>
        <radialGradient id={`aura-${id}`}>
          <stop offset="0%" stopColor={t.aura} stopOpacity="0.55" />
          <stop offset="60%" stopColor={t.aura} stopOpacity="0.15" />
          <stop offset="100%" stopColor={t.aura} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Aura: respira continuamente */}
      <motion.circle
        cx="12"
        cy="12"
        r="12"
        fill={`url(#aura-${id})`}
        style={ORIGEM}
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
      <motion.circle
        cx="12"
        cy="12"
        r="11"
        fill="none"
        stroke={t.aura}
        strokeOpacity="0.35"
        strokeWidth="0.6"
        style={ORIGEM}
        animate={loop({ scale: [0.92, 1.06, 0.92], opacity: [0.35, 0.8, 0.35] })}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Símbolo: entra com mola e flutua */}
      <motion.g
        initial={{ scale: 0, rotate: -35, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
        style={ORIGEM}
      >
        <motion.g
          animate={loop({ y: [0, -1.2, 0] })}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <g fill={t.cor} stroke={t.borda} strokeWidth="0.8" strokeLinejoin="round" style={{ filter: glow }}>
            {t.forma}
          </g>
        </motion.g>
      </motion.g>
    </motion.svg>
  );
}
