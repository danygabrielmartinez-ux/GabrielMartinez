/**
 * Variantes en un clic: modifican el ejercicio con UN cambio por clic, siguiendo un orden
 * pensado para el entrenamiento. Si se repite el clic, se pasa al siguiente recurso.
 *
 * - Complejidad +/− : cambia la dificultad táctica/cognitiva (toques, superioridad, espacio, tiempo).
 * - Progresión/Regresión física : cambia la carga (series, trabajo, pausa, densidad) según el MD.
 */
import { generar, duracionSeg } from './motor';
import { METODOLOGIA } from './metodologia';
import { reparto } from './biblioteca';
import { uid } from '../geometry';
import { fmtSeg } from './metodologia';
import type { ConfigEjercicio, Ejercicio, Regla } from './types';

export type TipoVariante = 'complejidad+' | 'complejidad-' | 'fisica+' | 'fisica-';

export const VARIANTES: Record<TipoVariante, { label: string; corto: string; desc: string; color: string }> = {
  'complejidad-': { label: 'Menos complejidad', corto: '− Complejidad', desc: 'Más toques, más superioridad, más espacio o más tiempo', color: '#39FF14' },
  'complejidad+': { label: 'Más complejidad', corto: '+ Complejidad', desc: 'Menos toques, menos superioridad, menos espacio o menos tiempo', color: '#FF2A85' },
  'fisica-': { label: 'Regresión física', corto: 'Regresión física', desc: 'Menos carga: menos series, menos trabajo o más pausa', color: '#00F0FF' },
  'fisica+': { label: 'Progresión física', corto: 'Progresión física', desc: 'Más carga: más series, más trabajo o menos pausa', color: '#FFB020' },
};

export interface ResultadoVariante { ejercicio: Ejercicio; cambio: string }

type Paso = (e: Ejercicio) => ResultadoVariante | null;

// ── utilidades ────────────────────────────────────────────────────────────

const conConfig = (e: Ejercicio, patch: Partial<ConfigEjercicio>): Ejercicio => ({ ...e, config: { ...e.config, ...patch } });

function escalarEspacio(e: Ejercicio, factorArea: number): ResultadoVariante | null {
  const { largo, ancho } = e.config.espacio;
  const f = Math.sqrt(factorArea);
  const nl = Math.min(120, Math.max(5, Math.round(largo * f)));
  const na = Math.min(90, Math.max(5, Math.round(ancho * f)));
  if (nl === largo && na === ancho) return null;
  return {
    ejercicio: conConfig(e, { espacio: { preset: 'personalizado', largo: nl, ancho: na } }),
    cambio: `Espacio ${largo}×${ancho} → ${nl}×${na} m`,
  };
}

const textoToques = (n: number | undefined, conComodines: boolean) =>
  n === undefined
    ? `Equipos con toques libres${conComodines ? '; comodines a 2 toques' : ''}`
    : `Equipos a ${n} toque${n > 1 ? 's' : ''}${conComodines ? `; comodines a ${Math.max(1, n - 1)} toque${n - 1 > 1 ? 's' : ''}` : ''}`;

function cambiarToques(e: Ejercicio, delta: -1 | 1): ResultadoVariante | null {
  const i = e.reglas.findIndex((r) => r.tipo === 'toques');
  const actual = i >= 0 ? e.reglas[i].toques : undefined;          // undefined = libres
  let nuevo: number | undefined;
  if (delta < 0) {
    if (actual === 1) return null;
    nuevo = actual === undefined ? 3 : actual - 1;
  } else {
    if (actual === undefined) return null;
    nuevo = actual >= 3 ? undefined : actual + 1;
  }
  const regla: Regla = { id: i >= 0 ? e.reglas[i].id : 'r_' + uid(), tipo: 'toques', texto: textoToques(nuevo, e.config.comodines > 0), toques: nuevo };
  const reglas = i >= 0 ? e.reglas.map((r, j) => (j === i ? regla : r)) : [...e.reglas, regla];
  const fmt = (n: number | undefined) => (n === undefined ? 'libres' : `${n}`);
  return { ejercicio: { ...e, reglas }, cambio: `Toques ${fmt(actual)} → ${fmt(nuevo)}` };
}

function cambiarComodines(e: Ejercicio, delta: -1 | 1): ResultadoVariante | null {
  const c = e.config, n = c.comodines + delta;
  if (n < 0 || n > Math.min(6, c.jugadores.campo - 2 * Math.max(1, c.equipos))) return null;
  const ej = conConfig(e, { comodines: n });
  return { ejercicio: ej, cambio: `Comodines ${c.comodines} → ${n} (${reparto(ej.config).texto})` };
}

function cambiarSegundos(e: Ejercicio, delta: number): ResultadoVariante | null {
  const i = e.reglas.findIndex((r) => r.tipo === 'temporal' && typeof r.segundos === 'number');
  if (i < 0) return null;
  const r = e.reglas[i], viejo = r.segundos!, nuevo = Math.max(3, Math.min(20, viejo + delta));
  if (nuevo === viejo) return null;
  const texto = r.texto.replace(new RegExp(`\\b${viejo} s\\b`), `${nuevo} s`);
  return { ejercicio: { ...e, reglas: e.reglas.map((x, j) => (j === i ? { ...x, segundos: nuevo, texto } : x)) }, cambio: `Tiempo de la regla ${viejo} s → ${nuevo} s` };
}

// ── carga física ──────────────────────────────────────────────────────────

/** Recalcula volumen (minutos) y RPE objetivo tras un cambio de carga. */
function ajustarCarga(e: Ejercicio, deltaRpe: number): Ejercicio {
  const s = e.estructura!;
  const vol = Math.max(1, Math.round(duracionSeg(s) / 60));
  const rpe = Math.min(10, Math.max(1, e.config.rpeObjetivo + deltaRpe));
  return conConfig(e, { volumenMin: vol, rpeObjetivo: rpe });
}

function pasoEstructura(campo: 'series' | 'trabajoSeg' | 'pausaSeg', delta: number, deltaRpe: number): Paso {
  return (e) => {
    const s = e.estructura!, m = METODOLOGIA[e.config.md];
    const lim: Record<typeof campo, [number, number]> = {
      series: [1, m.series[1] + 2],
      trabajoSeg: [15, Math.round(m.trabajoSeg[1] * 1.25)],
      pausaSeg: [15, Math.round(m.pausaSeg[1] * 1.5)],
    };
    const v = Math.min(lim[campo][1], Math.max(lim[campo][0], s[campo] + delta));
    // nunca ir en sentido contrario (pasa si la estructura venía de otro día del microciclo)
    if (v === s[campo] || Math.sign(v - s[campo]) !== Math.sign(delta)) return null;
    const ej = ajustarCarga({ ...e, estructura: { ...s, [campo]: v } }, deltaRpe);
    const fmt = (n: number) => (campo === 'series' ? String(n) : fmtSeg(n));
    const nombre = { series: 'Series', trabajoSeg: 'Trabajo', pausaSeg: 'Pausa' }[campo];
    return { ejercicio: ej, cambio: `${nombre} ${fmt(s[campo])} → ${fmt(v)} (${ej.config.volumenMin} min, RPE ${ej.config.rpeObjetivo})` };
  };
}

const pasoTrabajo = (signo: 1 | -1, rpe: number): Paso => (e) => {
  const t = e.estructura!.trabajoSeg;
  const d = t >= 300 ? 60 : t >= 120 ? 30 : 15;
  return pasoEstructura('trabajoSeg', signo * d, rpe)(e);
};
const pasoPausa = (signo: 1 | -1, rpe: number): Paso => (e) => {
  const p = e.estructura!.pausaSeg;
  return pasoEstructura('pausaSeg', signo * (p >= 120 ? 30 : 15), rpe)(e);
};
const pasoEspacioFisico = (factor: number, rpe: number): Paso => (e) => {
  const r = escalarEspacio(e, factor);
  if (!r) return null;
  const ej = conConfig(r.ejercicio, { rpeObjetivo: Math.min(10, Math.max(1, e.config.rpeObjetivo + rpe)) });
  return { ejercicio: ej, cambio: `${r.cambio} (RPE ${ej.config.rpeObjetivo})` };
};

/**
 * Orden de recursos para la carga física, según el día.
 * MD-4 sube la tensión achicando el espacio; MD-3 alarga el trabajo y agranda;
 * MD-2 suma repeticiones cortas sin recortar la pausa (la velocidad necesita recuperación).
 */
function pasosFisicos(e: Ejercicio, subir: boolean): Paso[] {
  const s = subir ? 1 : -1, r = subir ? 1 : -1;
  switch (e.config.md) {
    case 'MD-4': return [pasoEspacioFisico(subir ? 0.85 : 1.15, r), pasoPausa(subir ? -1 : 1, 0), pasoEstructura('series', s, 0), pasoTrabajo(subir ? 1 : -1, 0)];
    case 'MD-3': return [pasoTrabajo(subir ? 1 : -1, 0), pasoEspacioFisico(subir ? 1.15 : 0.87, r), pasoEstructura('series', s, r), pasoPausa(subir ? -1 : 1, 0)];
    case 'MD-2': return [pasoEstructura('series', s, 0), pasoTrabajo(subir ? 1 : -1, r), pasoEspacioFisico(subir ? 1.15 : 0.87, 0)];
    default: return [pasoEstructura('series', s, 0), pasoTrabajo(subir ? 1 : -1, 0), pasoPausa(subir ? -1 : 1, r)];
  }
}

function pasosComplejidad(subir: boolean): Paso[] {
  return subir
    ? [(e) => cambiarToques(e, -1), (e) => cambiarComodines(e, -1), (e) => escalarEspacio(e, 0.85), (e) => cambiarSegundos(e, -2)]
    : [(e) => cambiarToques(e, 1), (e) => cambiarComodines(e, 1), (e) => escalarEspacio(e, 1.18), (e) => cambiarSegundos(e, 2)];
}

/**
 * Aplica una variante. Rota el recurso usado según cuántas veces ya se aplicó ese tipo,
 * así clics seguidos combinan cambios distintos en vez de repetir siempre el mismo.
 */
export function aplicarVariante(base: Ejercicio, tipo: TipoVariante): ResultadoVariante | null {
  // la variante necesita la tarea armada
  const e = base.estructura ? base : generar(base);
  const pasos = tipo.startsWith('complejidad') ? pasosComplejidad(tipo === 'complejidad+') : pasosFisicos(e, tipo === 'fisica+');
  const veces = e.historialVariantes.filter((h) => h.includes(`[${tipo}]`)).length;
  for (let k = 0; k < pasos.length; k++) {
    const r = pasos[(veces + k) % pasos.length](e);
    if (r) {
      const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
      const etiqueta = `${fecha} · ${VARIANTES[tipo].corto}: ${r.cambio} [${tipo}]`;
      return {
        ejercicio: { ...r.ejercicio, historialVariantes: [...e.historialVariantes, etiqueta].slice(-30), actualizadoEl: new Date().toISOString() },
        cambio: r.cambio,
      };
    }
  }
  return null;
}

/** Texto del historial sin la marca interna [tipo]. */
export const textoHistorial = (h: string) => h.replace(/\s*\[[^\]]+\]$/, '');
