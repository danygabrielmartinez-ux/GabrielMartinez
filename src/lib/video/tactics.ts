/**
 * Lectura táctica a partir de posiciones reales (metros).
 * - Arquero: el más retrasado si está cerca de su arco y separado del resto.
 * - Líneas: agrupamiento óptimo en profundidad (Jenks / k-medias 1D) en 2, 3 o 4 líneas.
 * - Sistema: cantidad de jugadores por línea, de atrás hacia adelante (p. ej. 4-4-2).
 */
import type { Pt } from '../types';

export interface TPlayer extends Pt { id: string; num: number }

export interface Line {
  name: string;
  players: TPlayer[];      // ordenados a lo ancho (y)
  depth: number;           // profundidad media (m desde el arco propio)
}

export interface Shape {
  gk: TPlayer | null;
  lines: Line[];
  system: string | null;   // null si faltan jugadores
  outfield: number;
  length: number;          // m entre el último defensor y el jugador más adelantado
  width: number;           // m entre los dos jugadores más abiertos
  blockHeight: number;     // m entre el arco propio y la línea defensiva
  gaps: { from: string; to: string; m: number }[];
}

const NAMES: Record<number, string[]> = {
  1: ['Bloque'],
  2: ['Defensiva', 'Ofensiva'],
  3: ['Defensiva', 'Mediocampo', 'Delantera'],
  4: ['Defensiva', 'Media defensiva', 'Media ofensiva', 'Delantera'],
};

const MIN_LINE_GAP = 6;      // m: dos líneas más cerca que esto se consideran una sola

/** Partición óptima de valores ordenados en k grupos contiguos (mínima suma de cuadrados). */
function jenks(v: number[], k: number): { cuts: number[]; cost: number } {
  const n = v.length;
  const pre = [0], pre2 = [0];
  for (const x of v) { pre.push(pre[pre.length - 1] + x); pre2.push(pre2[pre2.length - 1] + x * x); }
  const sse = (i: number, j: number) => { // [i, j)
    const s = pre[j] - pre[i], s2 = pre2[j] - pre2[i], m = j - i;
    return s2 - (s * s) / m;
  };
  const D = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity));
  const B = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
  D[0][0] = 0;
  for (let c = 1; c <= k; c++)
    for (let j = c; j <= n; j++)
      for (let i = c - 1; i < j; i++) {
        const val = D[c - 1][i] + sse(i, j);
        if (val < D[c][j]) { D[c][j] = val; B[c][j] = i; }
      }
  const cuts: number[] = [];
  let j = n;
  for (let c = k; c > 0; c--) { cuts.unshift(j); j = B[c][j]; }
  return { cuts, cost: D[k][n] };
}

export function teamShape(players: TPlayer[], depthOf: (p: Pt) => number, expectGK = true): Shape {
  const sorted = [...players].sort((a, b) => depthOf(a) - depthOf(b));
  let gk: TPlayer | null = null;
  if (expectGK && sorted.length >= 2) {
    const d0 = depthOf(sorted[0]), d1 = depthOf(sorted[1]);
    if ((d0 < 25 && d1 - d0 > 5) || d1 - d0 > 12) gk = sorted.shift()!;
  }
  const field = sorted;
  const depths = field.map(depthOf);
  const n = field.length;

  let k = 1;
  let best = { cuts: [n], cost: 0 };
  if (n >= 3) {
    const base = jenks(depths, 1);
    let prevCost = base.cost;
    best = base;
    for (let kk = 2; kk <= Math.min(4, n); kk++) {
      const r = jenks(depths, kk);
      // medias por grupo y separación mínima entre líneas consecutivas
      let start = 0, ok = true, prevMean = -Infinity;
      for (const c of r.cuts) {
        const m = depths.slice(start, c).reduce((a, b) => a + b, 0) / (c - start);
        if (m - prevMean < MIN_LINE_GAP) ok = false;
        prevMean = m;
        start = c;
      }
      // la línea adicional tiene que explicar una parte importante de la dispersión
      if (ok && r.cost <= prevCost * 0.55) { best = r; k = kk; prevCost = r.cost; } else break;
    }
  }

  const lines: Line[] = [];
  let start = 0;
  best.cuts.forEach((c, i) => {
    const ps = field.slice(start, c);
    lines.push({
      name: NAMES[best.cuts.length]?.[i] ?? `Línea ${i + 1}`,
      players: [...ps].sort((a, b) => a.y - b.y),
      depth: ps.reduce((a, p) => a + depthOf(p), 0) / ps.length,
    });
    start = c;
  });

  const ys = field.map((p) => p.y);
  const gaps = lines.slice(1).map((l, i) => ({ from: lines[i].name, to: l.name, m: l.depth - lines[i].depth }));
  return {
    gk,
    lines: n ? lines : [],
    system: n >= 7 && k >= 2 ? lines.map((l) => l.players.length).join('-') : null,
    outfield: n,
    length: n ? depths[n - 1] - depths[0] : 0,
    width: n ? Math.max(...ys) - Math.min(...ys) : 0,
    blockHeight: lines.length ? lines[0].depth : 0,
    gaps,
  };
}

/** El valor más frecuente (para estabilizar el sistema detectado en el último segundo). */
export function mode<T>(vals: T[]): T | null {
  const c = new Map<T, number>();
  let best: T | null = null, bn = 0;
  for (const v of vals) {
    if (v === null || v === undefined) continue;
    const n = (c.get(v) ?? 0) + 1;
    c.set(v, n);
    if (n > bn) { bn = n; best = v; }
  }
  return best;
}

/** Rivales ubicados en el espacio entre dos líneas propias (en profundidad y dentro del ancho del bloque). */
export function playersBetween(a: Line, b: Line, others: TPlayer[], depthOf: (p: Pt) => number): TPlayer[] {
  const all = [...a.players, ...b.players];
  const y0 = Math.min(...all.map((p) => p.y)) - 3, y1 = Math.max(...all.map((p) => p.y)) + 3;
  return others.filter((p) => {
    const d = depthOf(p);
    return d > a.depth + 1 && d < b.depth - 1 && p.y > y0 && p.y < y1;
  });
}
