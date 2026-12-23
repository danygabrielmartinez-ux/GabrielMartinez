/**
 * Reglas de metodología por día del microciclo (Microciclo Estructurado / Periodización Táctica).
 *
 * ESTE ES EL ARCHIVO PARA AJUSTAR CRITERIOS: si querés que el MD-4 use otros m² por jugador
 * u otras series, se cambia acá y el motor, las alertas y las sugerencias se adaptan solos.
 *
 * Rangos [mínimo, máximo]. Tiempos en segundos, volumen en minutos.
 */
import type { MdDia } from './types';

export type Rango = [number, number];

export interface CriterioMd {
  nombre: string;
  objetivoFisico: string;         // qué se busca en lo condicional
  m2PorJugador: Rango;            // densidad: espacio relativo por jugador de campo
  rpe: Rango;
  volumenMin: Rango;              // duración total de la tarea principal
  series: Rango;
  trabajoSeg: Rango;
  pausaSeg: Rango;
  relacionPausa: Rango;           // pausa ÷ trabajo (1 = 1:1, 3 = 1:3)
  oposicion: string;              // tipo de oposición recomendada
  toques: string;                 // sugerencia de toques
  claves: string[];               // condicionantes propios del día
}

export const METODOLOGIA: Record<MdDia, CriterioMd> = {
  'MD+1': {
    nombre: 'Recuperación',
    objetivoFisico: 'Recuperar: baja intensidad, poca densidad y sin contactos',
    m2PorJugador: [100, 250],
    rpe: [2, 4],
    volumenMin: [10, 25],
    series: [2, 3],
    trabajoSeg: [180, 480],
    pausaSeg: [60, 120],
    relacionPausa: [0.25, 0.7],
    oposicion: 'Sin oposición o con oposición pasiva',
    toques: 'Toques libres, ritmo cómodo',
    claves: ['Sin disputas ni duelos: la oposición solo intercepta', 'Pausas activas con movilidad'],
  },
  'MD-4': {
    nombre: 'Fuerza / tensión',
    objetivoFisico: 'Tensión: muchas aceleraciones, frenadas, cambios de dirección y duelos',
    m2PorJugador: [30, 90],
    rpe: [7, 9],
    volumenMin: [20, 40],
    series: [4, 8],
    trabajoSeg: [60, 240],
    pausaSeg: [60, 180],
    relacionPausa: [0.5, 1.5],
    oposicion: 'Oposición máxima, espacio reducido y alta densidad',
    toques: 'Libres en duelos; 2 toques para los comodines',
    claves: ['Cada duelo ganado o recuperación vale doble', 'Reinicio inmediato: el entrenador repone pelota al instante'],
  },
  'MD-3': {
    nombre: 'Duración / espacio grande',
    objetivoFisico: 'Duración: esfuerzos sostenidos, espacio grande y situaciones próximas al partido',
    m2PorJugador: [120, 320],
    rpe: [6, 8],
    volumenMin: [25, 50],
    series: [2, 4],
    trabajoSeg: [420, 900],
    pausaSeg: [120, 240],
    relacionPausa: [0.15, 0.5],
    oposicion: 'Partido condicionado o juego de posición con muchas líneas',
    toques: 'Libres para equipos; 2 toques para comodines',
    claves: ['Respetar alturas y distancias reales del sistema', 'Continuidad: pelota siempre en juego (reposición rápida)'],
  },
  'MD-2': {
    nombre: 'Velocidad / activación',
    objetivoFisico: 'Velocidad: acciones cortas a máxima intensidad con recuperación completa',
    m2PorJugador: [100, 260],
    rpe: [5, 7],
    volumenMin: [12, 30],
    series: [4, 8],
    trabajoSeg: [20, 90],
    pausaSeg: [60, 240],
    relacionPausa: [2, 4],
    oposicion: 'Oposición real pero en superioridad o igualdad corta (situaciones de 1v1 a 4v4)',
    toques: 'Pocos toques para acelerar la circulación',
    claves: ['Finalizar rápido: la acción se corta si dura demasiado', 'Pausa completa: calidad antes que cantidad'],
  },
  'MD-1': {
    nombre: 'Puesta a punto',
    objetivoFisico: 'Activación: estímulos cortos y rápidos, bajo volumen, sin fatiga',
    m2PorJugador: [60, 160],
    rpe: [3, 5],
    volumenMin: [10, 20],
    series: [3, 5],
    trabajoSeg: [30, 150],
    pausaSeg: [60, 120],
    relacionPausa: [0.8, 2.5],
    oposicion: 'Oposición media; repaso de la estrategia del partido',
    toques: '2 toques, circulación rápida',
    claves: ['Volumen bajo: cortar antes de la fatiga', 'Repasar situaciones del rival del fin de semana'],
  },
};

export const enRango = (v: number, [a, b]: Rango) => v >= a && v <= b;
export const medio = ([a, b]: Rango) => (a + b) / 2;
export const fmtRango = ([a, b]: Rango, u = '') => `${a}–${b}${u}`;

/** Segundos → "4′", "1′30″", "45″". */
export function fmtSeg(s: number): string {
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  if (!m) return `${r}″`;
  return r ? `${m}′${String(r).padStart(2, '0')}″` : `${m}′`;
}

/** Referencias para la SESIÓN completa de cada día (minutos totales y carga en UA = RPE × min). */
export const SESION_MD: Record<MdDia, { minutos: Rango; ua: Rango }> = {
  'MD+1': { minutos: [40, 60], ua: [120, 280] },
  'MD-4': { minutos: [70, 90], ua: [450, 700] },
  'MD-3': { minutos: [75, 95], ua: [500, 750] },
  'MD-2': { minutos: [55, 75], ua: [280, 450] },
  'MD-1': { minutos: [40, 60], ua: [150, 300] },
};
