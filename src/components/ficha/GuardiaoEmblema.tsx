import { cn } from "@/lib/utils";

// Emblema da conquista "Guardião da Guilda": escudo dourado com duas figuras unidas
// (colaboração) sob um sinal de proteção. Tudo em SVG, sem imagem externa.
export function GuardiaoEmblema({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn("h-full w-full", className)}
    >
      <defs>
        <linearGradient id="guardiao-ouro" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="guardiao-brilho" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#fffbeb" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Escudo */}
      <path
        d="M24 3 L41 9 V22 C41 33 34 41 24 45 C14 41 7 33 7 22 V9 Z"
        fill="url(#guardiao-ouro)"
        stroke="#78350f"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M24 3 L41 9 V22 C41 33 34 41 24 45 C14 41 7 33 7 22 V9 Z" fill="url(#guardiao-brilho)" />

      {/* Borda interna */}
      <path
        d="M24 7.5 L37 12.5 V22 C37 31 31.5 37 24 40.5 C16.5 37 11 31 11 22 V12.5 Z"
        fill="none"
        stroke="#78350f"
        strokeOpacity="0.5"
        strokeWidth="1"
      />

      {/* Duas figuras unidas: colaboração */}
      <circle cx="18.5" cy="19" r="3.4" fill="#422006" />
      <circle cx="29.5" cy="19" r="3.4" fill="#422006" />
      <path
        d="M12.5 31 Q14 25 18.5 25 Q21.5 25 24 27.5 Q26.5 25 29.5 25 Q34 25 35.5 31 Z"
        fill="#422006"
      />

      {/* Sinal de proteção sobre as figuras */}
      <path d="M24 12.5 L25.2 14.6 L27.5 14.9 L25.8 16.4 L26.2 18.6 L24 17.5 L21.8 18.6 L22.2 16.4 L20.5 14.9 L22.8 14.6 Z" fill="#fef3c7" />
    </svg>
  );
}
