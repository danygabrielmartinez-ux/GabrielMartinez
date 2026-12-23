/**
 * Evaluación post-entrenamiento: crear, resumir y validar evaluaciones de un ejercicio.
 */
import { uid } from '../geometry';
import type { Ejercicio, Evaluacion, Resultado } from './types';

export const RESULTADO_INFO: Record<Resultado, { label: string; color: string }> = {
  si: { label: 'Funcionó', color: '#39FF14' },
  parcial: { label: 'A medias', color: '#FFB020' },
  no: { label: 'No funcionó', color: '#FF2A85' },
};

/** Ajustes rápidos más comunes después de ver un ejercicio en la cancha. */
export const AJUSTES_RAPIDOS = [
  'Más espacio', 'Menos espacio', 'Más comodines', 'Menos comodines', 'Más toques', 'Menos toques',
  'Más pausa', 'Menos pausa', 'Menos series', 'Más series', 'Simplificar reglas', 'Explicar mejor la consigna',
];

export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const evaluacionNueva = (fecha = hoyISO(), sesionId?: string): Evaluacion =>
  ({ id: 'ev_' + uid(), fecha, funciono: null, estrellas: 0, rpeReal: null, ajustes: [], ajuste: '', nota: '', ...(sesionId ? { sesionId } : {}) });

/** ¿Tiene algo cargado? (para no guardar evaluaciones vacías) */
export const evaluacionVacia = (v: Evaluacion) =>
  !v.funciono && !v.estrellas && v.rpeReal === null && !v.ajustes.length && !v.ajuste.trim() && !v.nota.trim();

export interface ResumenEval { cantidad: number; estrellas: number | null; funciono: number | null; rpeReal: number | null; ultima: Evaluacion | null }

export function resumenEvaluaciones(e: Ejercicio): ResumenEval {
  const ev = [...e.evaluaciones].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const conEstrellas = ev.filter((v) => v.estrellas > 0);
  const conResultado = ev.filter((v) => v.funciono);
  const conRpe = ev.filter((v) => v.rpeReal !== null);
  const prom = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    cantidad: ev.length,
    estrellas: prom(conEstrellas.map((v) => v.estrellas)),
    // «a medias» cuenta como medio acierto
    funciono: conResultado.length ? conResultado.reduce((a, v) => a + (v.funciono === 'si' ? 1 : v.funciono === 'parcial' ? 0.5 : 0), 0) / conResultado.length : null,
    rpeReal: prom(conRpe.map((v) => v.rpeReal!)),
    ultima: ev[ev.length - 1] ?? null,
  };
}

/** Guarda (o reemplaza por id) una evaluación en el ejercicio. */
export function conEvaluacion(e: Ejercicio, v: Evaluacion): Ejercicio {
  const i = e.evaluaciones.findIndex((x) => x.id === v.id);
  const evaluaciones = i >= 0 ? e.evaluaciones.map((x) => (x.id === v.id ? v : x)) : [...e.evaluaciones, v];
  return { ...e, evaluaciones };
}

export function sanitizeEvaluaciones(raw: unknown): Evaluacion[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return raw
    .filter((v) => v && typeof v === 'object' && typeof v.id === 'string')
    .map((v) => {
      // compatibilidad: antes "funciono" podía ser booleano
      const f = v.funciono === true ? 'si' : v.funciono === false ? 'no' : ['si', 'parcial', 'no'].includes(v.funciono) ? v.funciono : null;
      const rpe = typeof v.rpeReal === 'number' && v.rpeReal >= 1 && v.rpeReal <= 10 ? Math.round(v.rpeReal) : null;
      return {
        id: v.id, fecha: str(v.fecha) || hoyISO(), funciono: f,
        estrellas: typeof v.estrellas === 'number' ? Math.min(5, Math.max(0, Math.round(v.estrellas))) : 0,
        rpeReal: rpe,
        ajustes: Array.isArray(v.ajustes) ? v.ajustes.filter((x: unknown) => typeof x === 'string') : [],
        ajuste: str(v.ajuste), nota: str(v.nota),
        ...(typeof v.sesionId === 'string' ? { sesionId: v.sesionId } : {}),
      } as Evaluacion;
    });
}
