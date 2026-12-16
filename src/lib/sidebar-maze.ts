// Geometria do labirinto da sidebar: muralhas e o caminho do Pac-Man. Puro, sem React, para poder ser testado.

export const GRID = 14; // mesmo espaçamento dos pontinhos em index.css
const PITCH = GRID * 4; // distância entre corredores
const FIRST = GRID * 1 + GRID / 2; // 1º corredor, alinhado a uma linha/coluna de pontos
export const WALL_GAP = 12; // folga entre o centro do corredor e a muralha
export const SIZE = 22;
export const SPEED = 200; // px/s: bem mais rápido que antes
export const GHOST_LAG = 0.1; // fração do ciclo que o fantasma espera para sair
export const WALL = "hsl(228 90% 60%)";
export const SIDEBAR_BG = "hsl(0 0% 3%)";

export const lane = (i: number) => FIRST + i * PITCH;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Block { x: number; y: number; w: number; h: number }
export type Pt = { x: number; y: number };

export function buildMaze(width: number, height: number) {
  const cols = Math.max(2, Math.floor((width - FIRST) / PITCH) + 1);
  const rows = Math.max(2, Math.floor((height - FIRST) / PITCH) + 1);
  const rand = rng(7);

  // Um bloco por célula entre corredores (alguns vazios, outros finos): os corredores ficam sempre livres.
  const blocks: Block[] = [];
  const cell = PITCH - WALL_GAP * 2;
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const x = lane(c) + WALL_GAP, y = lane(r) + WALL_GAP;
      if (x + 6 > width || y + 6 > height || x + cell < 0 || y + cell < 0) continue;
      const k = rand();
      if (k < 0.14) continue;
      if (k < 0.58) blocks.push({ x, y, w: cell, h: cell });
      else if (k < 0.8) blocks.push({ x, y: y + (cell - 14) / 2, w: cell, h: 14 });
      else blocks.push({ x: x + (cell - 14) / 2, y, w: 14, h: cell });
    }
  }

  // Caminho: sai pela esquerda, anda pelos corredores e sai pela direita.
  let c = 0, r = Math.min(1, rows - 1);
  const pts: Pt[] = [{ x: -SIZE, y: lane(r) }, { x: lane(c), y: lane(r) }];
  let dir: [number, number] = [1, 0];
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const steps = Math.max(18, rows * 5);
  for (let i = 0; i < steps; i++) {
    const options = dirs.filter(([dx, dy]) => {
      const nc = c + dx, nr = r + dy;
      return nc >= 0 && nc < cols && nr >= 0 && nr < rows && !(dx === -dir[0] && dy === -dir[1]);
    });
    if (!options.length) break;
    const straight = options.find(([dx, dy]) => dx === dir[0] && dy === dir[1]);
    const next = straight && rand() < 0.45 ? straight : options[Math.floor(rand() * options.length)];
    c += next[0]; r += next[1];
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const collinear = prev && (prev.x === last.x) === (last.x === lane(c)) && (prev.y === last.y) === (last.y === lane(r)) && ((last.x - prev.x) * (lane(c) - last.x) + (last.y - prev.y) * (lane(r) - last.y)) > 0;
    if (collinear) pts[pts.length - 1] = { x: lane(c), y: lane(r) };
    else pts.push({ x: lane(c), y: lane(r) });
    dir = next;
  }
  pts.push({ x: width + SIZE, y: lane(r) });
  return { blocks, pts };
}

// Distâncias acumuladas e direção de cada trecho.
export function describe(pts: Pt[]) {
  const dist = [0];
  const heading: ("r" | "l" | "d" | "u")[] = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y;
    dist.push(dist[i - 1] + Math.abs(dx) + Math.abs(dy));
    heading.push(dx > 0 ? "r" : dx < 0 ? "l" : dy > 0 ? "d" : "u");
  }
  return { dist, total: dist[dist.length - 1] || 1, heading };
}

