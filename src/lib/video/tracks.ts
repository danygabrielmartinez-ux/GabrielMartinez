/**
 * Jugadores seguidos en el video.
 * Las posiciones se guardan cada STEP segundos como el punto de apoyo (pies) del jugador,
 * en coordenadas de imagen normalizadas (0..1). Con la homografía se convierten a metros.
 * Se guardan en IndexedDB (pueden ser varios MB), por sistema y por video.
 */
import type { Pt } from '../types';

export const STEP = 0.1;   // 10 posiciones por segundo

export type TrackTeam = 'own' | 'rival';

/** [u, v, manual (1) o automático (0)] */
export type Sample = [number, number, 0 | 1];

export interface TrackedPlayer {
  id: string;
  team: TrackTeam;
  num: number;
  /** multiplicador del tamaño de la caja de seguimiento */
  size: number;
  samples: Record<number, Sample>;
  /** paso en el que el seguimiento automático perdió al jugador */
  lostAt?: number;
}

export const stepOf = (t: number) => Math.round(t / STEP);

export function posAt(pl: TrackedPlayer, t: number): (Pt & { manual: boolean }) | null {
  const k = t / STEP;
  const a = Math.floor(k + 1e-6), b = a + 1;
  const sa = pl.samples[a], sb = pl.samples[b];
  if (sa && sb) {
    const f = k - a;
    return { x: sa[0] + (sb[0] - sa[0]) * f, y: sa[1] + (sb[1] - sa[1]) * f, manual: false };
  }
  if (sa && k - a < 0.51) return { x: sa[0], y: sa[1], manual: sa[2] === 1 };
  if (sb && b - k < 0.51) return { x: sb[0], y: sb[1], manual: sb[2] === 1 };
  return null;
}

/** Posiciones de los últimos `secs` segundos (para dibujar la estela). */
export function trail(pl: TrackedPlayer, t: number, secs = 1.5): Pt[] {
  const k = Math.floor(t / STEP), n = Math.round(secs / STEP);
  const out: Pt[] = [];
  for (let i = k - n; i <= k; i++) {
    const s = pl.samples[i];
    if (s) out.push({ x: s[0], y: s[1] });
  }
  return out;
}

export const sampleRange = (pl: TrackedPlayer) => {
  const ks = Object.keys(pl.samples).map(Number);
  return ks.length ? { from: Math.min(...ks), to: Math.max(...ks), n: ks.length } : null;
};

// ── IndexedDB ────────────────────────────────────────────────
const DB = 'modelo-de-juego', STORE = 'tracks';

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function loadTracks(key: string): Promise<TrackedPlayer[]> {
  try {
    const db = await openDb();
    return await new Promise((res) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => res(Array.isArray(q.result) ? q.result : []);
      q.onerror = () => res([]);
    });
  } catch {
    return [];
  }
}

export async function saveTracks(key: string, players: TrackedPlayer[]): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise((res) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(players, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  } catch {
    return false;
  }
}
