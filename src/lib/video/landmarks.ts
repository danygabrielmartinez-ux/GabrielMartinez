/**
 * Puntos de referencia reglamentarios de la cancha, en metros.
 * Origen (0,0) = esquina superior del arco IZQUIERDO; x a lo largo, y a lo ancho (hacia abajo).
 */
import type { Pt } from '../types';

export interface Landmark extends Pt {
  id: string;
  label: string;
  group: 'Esquinas' | 'Mitad de cancha' | 'Área izquierda' | 'Área derecha';
}

const R = 9.15;                       // radio del círculo central y de las medialunas
const PA_D = 16.5, PA_H = 40.32 / 2;  // área grande: profundidad, media anchura
const GA_D = 5.5, GA_H = 18.32 / 2;   // área chica
const PEN = 11;                       // punto penal
const ARC_H = Math.sqrt(R * R - (PA_D - PEN) ** 2); // 7.31: corte de la medialuna con el área

export function landmarks(L: number, W: number): Landmark[] {
  const cy = W / 2;
  const side = (s: 'izq' | 'der'): Landmark[] => {
    const x0 = s === 'izq' ? 0 : L;
    const dir = s === 'izq' ? 1 : -1;
    const g: Landmark['group'] = s === 'izq' ? 'Área izquierda' : 'Área derecha';
    const X = (d: number) => x0 + dir * d;
    return [
      { id: `pa_${s}_lt`, label: 'Área grande · línea de fondo sup.', group: g, x: X(0), y: cy - PA_H },
      { id: `pa_${s}_t`, label: 'Área grande · vértice sup.', group: g, x: X(PA_D), y: cy - PA_H },
      { id: `pa_${s}_b`, label: 'Área grande · vértice inf.', group: g, x: X(PA_D), y: cy + PA_H },
      { id: `pa_${s}_lb`, label: 'Área grande · línea de fondo inf.', group: g, x: X(0), y: cy + PA_H },
      { id: `ga_${s}_lt`, label: 'Área chica · línea de fondo sup.', group: g, x: X(0), y: cy - GA_H },
      { id: `ga_${s}_t`, label: 'Área chica · vértice sup.', group: g, x: X(GA_D), y: cy - GA_H },
      { id: `ga_${s}_b`, label: 'Área chica · vértice inf.', group: g, x: X(GA_D), y: cy + GA_H },
      { id: `ga_${s}_lb`, label: 'Área chica · línea de fondo inf.', group: g, x: X(0), y: cy + GA_H },
      { id: `pen_${s}`, label: 'Punto penal', group: g, x: X(PEN), y: cy },
      { id: `arc_${s}_t`, label: 'Medialuna · corte sup.', group: g, x: X(PA_D), y: cy - ARC_H },
      { id: `arc_${s}_b`, label: 'Medialuna · corte inf.', group: g, x: X(PA_D), y: cy + ARC_H },
    ];
  };
  return [
    { id: 'c_tl', label: 'Esquina sup. izquierda', group: 'Esquinas', x: 0, y: 0 },
    { id: 'c_bl', label: 'Esquina inf. izquierda', group: 'Esquinas', x: 0, y: W },
    { id: 'c_tr', label: 'Esquina sup. derecha', group: 'Esquinas', x: L, y: 0 },
    { id: 'c_br', label: 'Esquina inf. derecha', group: 'Esquinas', x: L, y: W },
    { id: 'mid_t', label: 'Línea media · banda sup.', group: 'Mitad de cancha', x: L / 2, y: 0 },
    { id: 'mid_b', label: 'Línea media · banda inf.', group: 'Mitad de cancha', x: L / 2, y: W },
    { id: 'center', label: 'Punto central', group: 'Mitad de cancha', x: L / 2, y: cy },
    { id: 'circ_t', label: 'Círculo central · corte sup.', group: 'Mitad de cancha', x: L / 2, y: cy - R },
    { id: 'circ_b', label: 'Círculo central · corte inf.', group: 'Mitad de cancha', x: L / 2, y: cy + R },
    ...side('izq'),
    ...side('der'),
  ];
}

/** Polilíneas de las líneas de la cancha (para dibujar el calco sobre el video). */
export function pitchPolylines(L: number, W: number): Pt[][] {
  const cy = W / 2;
  const arc = (cx: number, from: number, to: number, n = 48): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / n;
      return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
    });
  const rect = (x0: number, x1: number, h: number): Pt[] => [
    { x: x0, y: cy - h }, { x: x1, y: cy - h }, { x: x1, y: cy + h }, { x: x0, y: cy + h },
  ];
  const t = Math.acos((PA_D - PEN) / R); // ángulo del corte de la medialuna
  return [
    [{ x: 0, y: 0 }, { x: L, y: 0 }, { x: L, y: W }, { x: 0, y: W }, { x: 0, y: 0 }],
    [{ x: L / 2, y: 0 }, { x: L / 2, y: W }],
    [...arc(L / 2, 0, Math.PI * 2, 96)],
    rect(0, PA_D, PA_H), rect(L, L - PA_D, PA_H),
    rect(0, GA_D, GA_H), rect(L, L - GA_D, GA_H),
    arc(PEN, -t, t), arc(L - PEN, Math.PI - t, Math.PI + t),
  ];
}

export const FIELD_PRESETS = [
  { label: 'Reglamentaria 105 × 68', L: 105, W: 68 },
  { label: '100 × 64', L: 100, W: 64 },
  { label: '100 × 70', L: 100, W: 70 },
  { label: '95 × 60', L: 95, W: 60 },
  { label: '90 × 55', L: 90, W: 55 },
];
