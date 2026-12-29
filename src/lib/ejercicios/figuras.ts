/**
 * Figuras de la pizarra (cuadrado, rectángulo, zona, triángulo, círculo, pentágono, hexágono).
 * Cada figura se guarda como una caja normalizada; acá se calcula su forma en metros.
 */
import type { Pt } from '../types';
import type { ColorFigura, Figura, TipoFigura } from './types';

export const FIGURAS: { tipo: TipoFigura; label: string; proporcional: boolean }[] = [
  { tipo: 'zona', label: 'Zona', proporcional: false },
  { tipo: 'cuadrado', label: 'Cuadrado', proporcional: true },
  { tipo: 'rectangulo', label: 'Rectángulo', proporcional: false },
  { tipo: 'triangulo', label: 'Triángulo', proporcional: false },
  { tipo: 'circulo', label: 'Círculo', proporcional: true },
  { tipo: 'pentagono', label: 'Pentágono', proporcional: true },
  { tipo: 'hexagono', label: 'Hexágono', proporcional: true },
];

export const COLOR_FIGURA: Record<ColorFigura, { label: string; pantalla: string; tinta: string }> = {
  cyan: { label: 'Celeste', pantalla: '#00F0FF', tinta: '#0369A1' },
  lime: { label: 'Verde', pantalla: '#39FF14', tinta: '#15803D' },
  magenta: { label: 'Rosa', pantalla: '#FF2A85', tinta: '#BE185D' },
  amber: { label: 'Naranja', pantalla: '#FFB020', tinta: '#B45309' },
  white: { label: 'Blanco', pantalla: '#FAFAFA', tinta: '#333333' },
};

/** Vértices de un polígono regular inscripto en la caja (punta hacia arriba). */
function regular(n: number, cx: number, cy: number, rx: number, ry: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
}

export type FormaFigura =
  | { tipo: 'rect'; x: number; y: number; w: number; h: number }
  | { tipo: 'elipse'; cx: number; cy: number; rx: number; ry: number }
  | { tipo: 'poligono'; puntos: Pt[] };

/** Forma en metros reales a partir de la caja normalizada. */
export function formaFigura(f: Figura, L: number, W: number): FormaFigura {
  const x = f.x * L, y = f.y * W, w = f.w * L, h = f.h * W;
  const cx = x + w / 2, cy = y + h / 2;
  switch (f.tipo) {
    case 'cuadrado': case 'rectangulo': case 'zona': return { tipo: 'rect', x, y, w, h };
    case 'circulo': return { tipo: 'elipse', cx, cy, rx: w / 2, ry: h / 2 };
    case 'triangulo': return { tipo: 'poligono', puntos: [{ x: cx, y }, { x: x + w, y: y + h }, { x, y: y + h }] };
    case 'pentagono': return { tipo: 'poligono', puntos: regular(5, cx, cy + h * 0.05, w / 2, h / 2) };
    case 'hexagono': return { tipo: 'poligono', puntos: regular(6, cx, cy, w / 2, h / 2) };
  }
}

/**
 * Caja de una figura que se está dibujando desde `a` hasta `b` (normalizados).
 * Las proporcionales (cuadrado, círculo, pentágono, hexágono) mantienen lados iguales en metros.
 */
export function cajaDesde(tipo: TipoFigura, a: Pt, b: Pt, L: number, W: number) {
  let dx = (b.x - a.x) * L, dy = (b.y - a.y) * W;
  if (FIGURAS.find((f) => f.tipo === tipo)?.proporcional) {
    const s = Math.max(Math.abs(dx), Math.abs(dy));
    dx = (dx < 0 ? -1 : 1) * s; dy = (dy < 0 ? -1 : 1) * s;
  }
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { x: r(Math.min(a.x, a.x + dx / L)), y: r(Math.min(a.y, a.y + dy / W)), w: r(Math.abs(dx) / L), h: r(Math.abs(dy) / W), metros: Math.max(Math.abs(dx), Math.abs(dy)) };
}

/** ¿El punto (normalizado) está dentro de la caja de la figura? */
export const dentroDeFigura = (f: Figura, p: Pt) => p.x >= f.x && p.x <= f.x + f.w && p.y >= f.y && p.y <= f.y + f.h;
