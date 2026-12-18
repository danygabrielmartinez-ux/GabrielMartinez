/**
 * Video-análisis por momentos del juego: configuración de las fases (cajas),
 * formato de tiempos y validación de los datos guardados.
 */
import { FIELD_H, FIELD_W } from './formations';
import { MOMENT_PHASES, type MomentPhase, type VideoEvent, type VideoLibrary, type VideoSession } from './types';

export interface PhaseInfo {
  id: MomentPhase;
  title: string;
  subtitle: string;
  color: string;
}

export const PHASES: PhaseInfo[] = [
  { id: 'inicio_propio', title: 'Salidas desde arco propio', subtitle: 'Inicio y progresión desde nuestro arco', color: '#00F0FF' },
  { id: 'inicio_rival', title: 'Presión a salida rival', subtitle: 'Saltos de presión y recuperación', color: '#FF2A85' },
  { id: 'ofensiva', title: 'Fase ofensiva', subtitle: 'Ataque y finalización', color: '#39FF14' },
  { id: 'defensiva', title: 'Fase defensiva', subtitle: 'Bloque, coberturas y recuperación', color: '#FFB020' },
  { id: 'abp', title: 'Acciones a balón parado (ABP)', subtitle: 'Córners, tiros libres y saques de banda', color: '#B57BFF' },
];

export const PHASE_BY_ID = Object.fromEntries(PHASES.map((p) => [p.id, p])) as Record<MomentPhase, PhaseInfo>;

/** Clave con la que se reconoce un video al volver a abrirlo. */
export const videoKey = (f: { name: string; size: number }) => `${f.name}|${f.size}`;

/** 75.4 → "1:15" · con décimas → "1:15.4" · más de una hora → "1:02:03". */
export function fmtTime(t: number, tenths = false): string {
  if (!Number.isFinite(t) || t < 0) t = 0;
  const whole = Math.floor(t + 1e-6);
  const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), s = whole % 60;
  const d = Math.floor((t - whole) * 10 + 1e-6);
  const ss = String(s).padStart(2, '0') + (tenths ? `.${d}` : '');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Acepta "12:34", "12:34.5", "1:02:03", "754" (segundos) o "12m34s". null si no se entiende. */
export function parseTime(text: string): number | null {
  const s = text.trim().replace(',', '.').toLowerCase();
  if (!s) return null;
  const ms = s.match(/^(\d+)\s*m\s*(\d+(?:\.\d+)?)?\s*s?$/);
  if (ms) return +ms[1] * 60 + (ms[2] ? +ms[2] : 0);
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(s)) return null;
  const parts = s.split(':').map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  const t = parts.reduce((acc, p) => acc * 60 + p, 0);
  return Math.round(t * 10) / 10;
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const isPhase = (p: unknown): p is MomentPhase => MOMENT_PHASES.includes(p as MomentPhase);

/** Limpia lo que viene del almacenamiento o de un respaldo importado. */
export function sanitizeVideo(input: unknown): Record<string, VideoLibrary> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const out: Record<string, VideoLibrary> = {};
  for (const [own, lib] of Object.entries(input as Record<string, unknown>)) {
    if (!lib || typeof lib !== 'object') continue;
    const clean: VideoLibrary = {};
    for (const [key, raw] of Object.entries(lib as Record<string, Partial<VideoSession>>)) {
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.events)) continue;
      const events: VideoEvent[] = raw.events
        .filter((e): e is VideoEvent => !!e && typeof e === 'object' && isPhase(e.phase) && Number.isFinite(e.t) && Number.isFinite(e.x) && Number.isFinite(e.y))
        .map((e) => ({
          id: String(e.id || Math.random().toString(36).slice(2, 9)),
          phase: e.phase,
          x: clamp(e.x, 0, FIELD_W),
          y: clamp(e.y, 0, FIELD_H),
          t: Math.max(0, e.t),
          note: typeof e.note === 'string' ? e.note : '',
          createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
        }));
      clean[key] = {
        key,
        name: typeof raw.name === 'string' ? raw.name : key.split('|')[0],
        size: Number(raw.size) || 0,
        duration: Number.isFinite(raw.duration) ? raw.duration : undefined,
        events,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
    out[own] = clean;
  }
  return out;
}
