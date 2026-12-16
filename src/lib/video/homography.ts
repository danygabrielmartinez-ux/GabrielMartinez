/**
 * Homografía plana (DLT normalizado): convierte un punto de la imagen del video
 * (u, v normalizados 0..1) en coordenadas reales de la cancha (metros), y viceversa.
 * Sin dependencias: autovalores por Jacobi sobre AᵀA.
 */
import type { Pt } from '../types';

export type Mat3 = number[]; // 9 valores, por filas

export function applyH(H: Mat3, p: Pt): Pt | null {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  if (Math.abs(w) < 1e-12) return null;
  return { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w };
}

/** Igual que applyH pero indica si el punto queda "detrás" de la cámara (w ≤ 0). */
export function applyHw(H: Mat3, p: Pt): { p: Pt; w: number } {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  return { p: { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w }, w };
}

export function invert3(m: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) return null;
  const inv = [
    A, -(b * i - c * h), b * f - c * e,
    B, a * i - c * g, -(a * f - c * d),
    C, -(a * h - b * g), a * e - b * d,
  ];
  return inv.map((v) => v / det);
}

const mul3 = (a: Mat3, b: Mat3): Mat3 => {
  const r = new Array(9).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
  return r;
};

/** Transformación de normalización de Hartley: centroide en 0, distancia media √2. */
function normalizer(pts: Pt[]): Mat3 {
  const n = pts.length;
  const cx = pts.reduce((s, p) => s + p.x, 0) / n;
  const cy = pts.reduce((s, p) => s + p.y, 0) / n;
  const d = pts.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / n || 1;
  const k = Math.SQRT2 / d;
  return [k, 0, -k * cx, 0, k, -k * cy, 0, 0, 1];
}

/** Autovector del menor autovalor de una matriz simétrica (Jacobi). */
function smallestEigenvector(S: number[][]): number[] {
  const n = S.length;
  const a = S.map((r) => r.slice());
  const v: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-30) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p], akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k], aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k][p], vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  let best = 0;
  for (let i = 1; i < n; i++) if (a[i][i] < a[best][best]) best = i;
  return v.map((r) => r[best]);
}

/** Homografía que lleva src[i] → dst[i]. Requiere ≥ 4 pares. */
export function solveHomography(src: Pt[], dst: Pt[]): Mat3 | null {
  if (src.length < 4 || src.length !== dst.length) return null;
  const Ts = normalizer(src), Td = normalizer(dst);
  const s = src.map((p) => applyH(Ts, p)!), d = dst.map((p) => applyH(Td, p)!);
  const AtA = Array.from({ length: 9 }, () => new Array(9).fill(0));
  const addRow = (r: number[]) => {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) AtA[i][j] += r[i] * r[j];
  };
  for (let i = 0; i < s.length; i++) {
    const { x: u, y: v } = s[i], { x, y } = d[i];
    addRow([-u, -v, -1, 0, 0, 0, u * x, v * x, x]);
    addRow([0, 0, 0, -u, -v, -1, u * y, v * y, y]);
  }
  const h = smallestEigenvector(AtA);
  const Tdi = invert3(Td);
  if (!Tdi) return null;
  const H = mul3(Tdi, mul3(h, Ts));
  const k = Math.abs(H[8]) > 1e-12 ? H[8] : 1;
  const out = H.map((x) => x / k);
  return out.every(Number.isFinite) ? out : null;
}

const area2 = (a: Pt, b: Pt, c: Pt) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;

/** ¿Hay al menos 4 puntos de los cuales ningún trío es (casi) colineal? (en metros de cancha) */
export function wellPosed(pitchPts: Pt[], minArea = 4): boolean {
  const n = pitchPts.length;
  if (n < 4) return false;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++) {
        if (area2(pitchPts[a], pitchPts[b], pitchPts[c]) < minArea) continue;
        for (let d = c + 1; d < n; d++) {
          const P = [pitchPts[a], pitchPts[b], pitchPts[c], pitchPts[d]];
          if (area2(P[0], P[1], P[3]) >= minArea && area2(P[0], P[2], P[3]) >= minArea && area2(P[1], P[2], P[3]) >= minArea) return true;
        }
      }
  return false;
}

/** Error de reproyección en metros, por punto (imagen → cancha). */
export function reprojectionErrors(H: Mat3, img: Pt[], pitch: Pt[]): number[] {
  return img.map((p, i) => {
    const q = applyH(H, p);
    return q ? Math.hypot(q.x - pitch[i].x, q.y - pitch[i].y) : Infinity;
  });
}
