/**
 * Modo Campo: convierte un ejercicio o una sesión en una lista de tramos cronometrados
 * (trabajo / pausa / bloque libre) y ofrece sonidos para el cronómetro.
 */
import { generar } from './motor';
import { ROL_INFO } from './sesiones';
import { tituloDe } from './biblioteca';
import type { Ejercicio, RolBloque, Sesion } from './types';

export type TipoTramo = 'trabajo' | 'pausa' | 'libre';

export interface Tramo {
  tipo: TipoTramo;
  seg: number;
  serie?: number;
  series?: number;
  bloque: number;               // índice del bloque (0 si es un ejercicio suelto)
  rol?: RolBloque;
  titulo: string;               // título del ejercicio o texto del bloque libre
  ejercicio?: Ejercicio;        // para mostrar reglas, consignas y pizarra
}

function tramosDe(e: Ejercicio, bloque: number, rol?: RolBloque): Tramo[] {
  const est = e.estructura ?? generar(e).estructura!;
  const out: Tramo[] = [];
  const titulo = tituloDe(e);
  for (let i = 1; i <= est.series; i++) {
    out.push({ tipo: 'trabajo', seg: est.trabajoSeg, serie: i, series: est.series, bloque, rol, titulo, ejercicio: e });
    if (i < est.series && est.pausaSeg > 0) out.push({ tipo: 'pausa', seg: est.pausaSeg, serie: i, series: est.series, bloque, rol, titulo, ejercicio: e });
  }
  return out;
}

export const tramosEjercicio = (e: Ejercicio): Tramo[] => tramosDe(e, 0);

export function tramosSesion(s: Sesion, ejercicios: Ejercicio[]): Tramo[] {
  const orden: RolBloque[] = ['activacion', 'principal', 'reducido', 'vuelta_calma'];
  const bloques = orden.flatMap((r) => s.bloques.filter((b) => b.rol === r));
  return bloques.flatMap((b, i) => {
    const e = b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : null;
    if (e) return tramosDe(e, i, b.rol);
    return [{ tipo: 'libre' as const, seg: b.minutos * 60, bloque: i, rol: b.rol, titulo: b.texto?.trim() || ROL_INFO[b.rol].label }];
  });
}

export const fmtReloj = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ── sonido ────────────────────────────────────────────────────────────────

let ctx: AudioContext | null = null;

/** Hay que llamarlo desde un toque del usuario (los navegadores bloquean el audio si no). */
export function prepararAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* sin audio */ }
}

export function pitido(frec = 880, dur = 0.12, vol = 0.35) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square'; o.frequency.value = frec;
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur + 0.02);
}

/** Silbato de cambio de fase: dos tonos para empezar a trabajar, uno largo para la pausa. */
export function silbato(tipo: TipoTramo) {
  if (tipo === 'trabajo') { pitido(1320, 0.18); setTimeout(() => pitido(1320, 0.35), 230); }
  else pitido(660, 0.6);
  try { navigator.vibrate?.(tipo === 'trabajo' ? [200, 100, 300] : [500]); } catch { /* sin vibración */ }
}
