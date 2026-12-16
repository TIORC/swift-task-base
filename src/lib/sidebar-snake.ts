// Cobrinha automática do fundo da sidebar: anda na grade dos pontinhos, vai atrás da maçã e cresce.
// Lógica pura (sem React) para poder ser testada.

export type Cell = { x: number; y: number };
export interface SnakeState { cols: number; rows: number; body: Cell[]; food: Cell }

export const MAX_LENGTH = 16;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

function placeFood(cols: number, rows: number, body: Cell[], rand: () => number): Cell {
  for (let i = 0; i < 200; i++) {
    const c = { x: Math.floor(rand() * cols), y: Math.floor(rand() * rows) };
    if (!body.some((b) => same(b, c))) return c;
  }
  return { x: 0, y: 0 };
}

export function newSnake(cols: number, rows: number, rand: () => number = Math.random): SnakeState {
  const y = Math.floor(rows / 2);
  const body = [{ x: 3, y }, { x: 2, y }, { x: 1, y }];
  return { cols, rows, body, food: placeFood(cols, rows, body, rand) };
}

export function stepSnake(s: SnakeState, rand: () => number = Math.random): SnakeState {
  const head = s.body[0];
  const moves = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
    .map((d) => ({ x: head.x + d.x, y: head.y + d.y }))
    .filter((c) => c.x >= 0 && c.x < s.cols && c.y >= 0 && c.y < s.rows)
    // O rabo sai do lugar no mesmo passo, então pode ser ocupado (exceto se comer e crescer).
    .filter((c) => !s.body.slice(0, -1).some((b) => same(b, c)));
  if (!moves.length) return newSnake(s.cols, s.rows, rand);

  const dist = (c: Cell) => Math.abs(c.x - s.food.x) + Math.abs(c.y - s.food.y);
  const best = Math.min(...moves.map(dist));
  const choices = moves.filter((c) => dist(c) === best);
  const next = choices[Math.floor(rand() * choices.length)];

  const eats = same(next, s.food);
  const body = [next, ...s.body];
  if (!eats) body.pop();
  if (eats && body.length >= MAX_LENGTH) return newSnake(s.cols, s.rows, rand);
  return { cols: s.cols, rows: s.rows, body, food: eats ? placeFood(s.cols, s.rows, body, rand) : s.food };
}
