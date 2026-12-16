/**
 * Recorre el video paso a paso (cada STEP s) y sigue a todos los jugadores marcados.
 * Corre en el navegador; el video se "busca" cuadro por cuadro en un lienzo oculto.
 */
import type { Pt } from '../types';
import { applyH, type Mat3 } from './homography';
import { makeTemplate, refreshTemplate, stepTrack, type TrackState } from './tracker';
import { STEP, posAt, stepOf, type TrackedPlayer } from './tracks';

const MAX_W = 1920;          // resolución máxima de trabajo
const GOOD = 0.5;            // similitud normal
const WEAK = 0.25;           // similitud dudosa (p. ej. al pisar una línea blanca): se acepta sin aprender
const MAX_WEAK = 6;          // pasos seguidos dudosos/sin coincidencia antes de darlo por perdido (0,6 s)
const REFRESH = 0.75;        // por encima, se actualiza su apariencia
const MAX_SPEED = 9;         // m/s (sprint)
const OUT_M = 3;             // metros fuera de las líneas a partir de los cuales la posición no es creíble

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

/** Escala local (px del cuadro de trabajo por metro) en un punto de apoyo. */
export function pxPerMeter(foot: Pt, img2pitch: Mat3, pitch2img: Mat3, cw: number, ch: number): number {
  const g = applyH(img2pitch, foot);
  if (!g) return 10;
  const a = applyH(pitch2img, { x: g.x + 1, y: g.y });
  const b = applyH(pitch2img, { x: g.x, y: g.y + 1 });
  if (!a || !b) return 10;
  const sx = Math.hypot((a.x - foot.x) * cw, (a.y - foot.y) * ch);
  const sy = Math.hypot((b.x - foot.x) * cw, (b.y - foot.y) * ch);
  return Math.max(1, (sx + sy) / 2);
}

/** Tamaño de la caja de un jugador (px de trabajo), según la escala local y su multiplicador. */
export function boxSize(s: number, mult: number) {
  const w = Math.round(Math.min(70, Math.max(8, s * 0.9 * mult)));
  const h = Math.round(Math.min(170, Math.max(18, w * 2.4)));
  return { w, h };
}

export interface RunOptions {
  video: HTMLVideoElement;
  players: TrackedPlayer[];        // se modifican en el lugar (copia del estado)
  fromT: number;
  toT: number;
  img2pitch: Mat3;
  pitch2img: Mat3;
  field?: { L: number; W: number };   // medidas de la cancha (m): fuera de ella el seguimiento se considera dudoso
  onProgress: (k: number, k0: number, k1: number, players: TrackedPlayer[]) => void;
  shouldStop: () => boolean;
}

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((res) => {
    if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return res();
    const done = () => { clearTimeout(to); res(); };
    const to = setTimeout(() => { v.removeEventListener('seeked', done); res(); }, 3000);
    v.addEventListener('seeked', done, { once: true });
    v.currentTime = t;
  });
}

export async function runTracking(o: RunOptions): Promise<{ lost: number; steps: number }> {
  const v = o.video;
  v.pause();
  const k = Math.min(1, MAX_W / v.videoWidth);
  const cw = Math.round(v.videoWidth * k), ch = Math.round(v.videoHeight * k);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  const grab = () => {
    g.drawImage(v, 0, 0, cw, ch);
    return g.getImageData(0, 0, cw, ch);
  };

  const k0 = stepOf(o.fromT);
  const k1 = Math.min(stepOf(o.toT), Math.floor((v.duration - 0.01) / STEP));
  await seek(v, k0 * STEP);
  let img = grab();

  interface Live { pl: TrackedPlayer; st: TrackState; h: number; s: number; score: number; weak: number }
  let live: Live[] = [];

  const start = (pl: TrackedPlayer, foot: Pt): Live | null => {
    const s = pxPerMeter(foot, o.img2pitch, o.pitch2img, cw, ch);
    const { w, h } = boxSize(s, pl.size);
    const cx = foot.x * cw, cy = foot.y * ch - h / 2;
    const tpl = makeTemplate(img, cx, cy, w, h);
    return tpl ? { pl, st: { cx, cy, vx: 0, vy: 0, tpl }, h, s, score: 1, weak: 0 } : null;
  };

  for (const pl of o.players) {
    const p = posAt(pl, k0 * STEP);
    if (!p) continue;
    if (!pl.samples[k0]) pl.samples[k0] = [r4(p.x), r4(p.y), 0];
    const L = start(pl, { x: pl.samples[k0][0], y: pl.samples[k0][1] });
    if (L) { delete pl.lostAt; live.push(L); }
  }

  const markLost = (L: Live, k: number) => {
    L.pl.lostAt = k;
    // las posiciones automáticas viejas a partir de aquí ya no valen (hasta la próxima corrección manual)
    for (let j = k; j <= k1; j++) {
      const s = L.pl.samples[j];
      if (s && s[2] === 1) break;
      delete L.pl.samples[j];
    }
  };

  let lost = 0, steps = 0;
  for (let kk = k0 + 1; kk <= k1 && live.length; kk++) {
    if (o.shouldStop()) break;
    await seek(v, kk * STEP);
    img = grab();
    steps++;
    const next: Live[] = [];
    for (const L of live) {
      const man = L.pl.samples[kk];
      if (man && man[2] === 1) {           // corrección manual del usuario: se respeta y se reinicia
        const R = start(L.pl, { x: man[0], y: man[1] });
        if (R) next.push(R);
        continue;
      }
      const radius = L.s * MAX_SPEED * STEP + 3;
      const res = stepTrack(img, L.st, radius);
      if (o.field) {
        // si el punto de apoyo cae fuera de la cancha (tribuna, carteles), no es el jugador
        const g = applyH(o.img2pitch, { x: res.cx / cw, y: (res.cy + L.h / 2) / ch });
        const F = o.field;
        if (!g || g.x < -OUT_M || g.x > F.L + OUT_M || g.y < -OUT_M || g.y > F.W + OUT_M) res.score = -1;
      }
      L.score = res.score;
      if (res.score >= WEAK) {
        L.weak = res.score >= GOOD ? 0 : L.weak + 1;
        L.st.vx = 0.5 * L.st.vx + 0.5 * (res.cx - L.st.cx);
        L.st.vy = 0.5 * L.st.vy + 0.5 * (res.cy - L.st.cy);
        L.st.cx = res.cx;
        L.st.cy = res.cy;
      } else {
        // sin coincidencia: sigue la trayectoria prevista, frenando
        L.weak++;
        L.st.cx += L.st.vx;
        L.st.cy += L.st.vy;
        L.st.vx *= 0.7;
        L.st.vy *= 0.7;
      }
      if (L.weak > MAX_WEAK) { markLost(L, kk - MAX_WEAK); lost++; continue; }
      if (res.score > REFRESH) refreshTemplate(img, L.st);
      L.pl.samples[kk] = [r4(L.st.cx / cw), r4((L.st.cy + L.h / 2) / ch), 0];
      next.push(L);
    }
    // dos jugadores del mismo equipo pegados: el de menor similitud probablemente se "cambió" de jugador
    for (let i = 0; i < next.length; i++)
      for (let j = i + 1; j < next.length; j++) {
        const A = next[i], B = next[j];
        if (A.pl.team !== B.pl.team || A.pl.lostAt !== undefined || B.pl.lostAt !== undefined) continue;
        if (Math.hypot(A.st.cx - B.st.cx, A.st.cy - B.st.cy) < A.st.tpl.w * 0.45) {
          const W = A.score < B.score ? A : B;
          markLost(W, kk);
          lost++;
        }
      }
    live = next.filter((L) => L.pl.lostAt === undefined);
    o.onProgress(kk, k0, k1, o.players);
  }
  return { lost, steps };
}
