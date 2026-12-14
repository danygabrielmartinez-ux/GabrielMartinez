import type { Pt, StrokeKind, ZoneColor } from './types';
import { FIELD_H, FIELD_W } from './formations';

export const COLORS: Record<ZoneColor | 'white', string> = {
  cyan: '#00F0FF',
  lime: '#39FF14',
  magenta: '#FF2A85',
  white: '#FAFAFA',
};

export interface StrokeStyle {
  label: string;
  group: 'Flechas' | 'Líneas discontinuas';
  color: string;
  width: number;
  dash?: string;
  arrow: boolean;
  hint: string;
}

export const STROKES: Record<StrokeKind, StrokeStyle> = {
  pase:        { label: 'Pase',            group: 'Flechas', color: COLORS.cyan,    width: 0.45, arrow: true,  hint: 'Línea de pase' },
  conduccion:  { label: 'Conducción',      group: 'Flechas', color: COLORS.cyan,    width: 0.45, arrow: true,  dash: '0.1 1', hint: 'Conducción con balón' },
  desmarque:   { label: 'Desmarque',       group: 'Flechas', color: COLORS.lime,    width: 0.45, arrow: true,  hint: 'Desmarque / ruptura' },
  salto:       { label: 'Salto de presión', group: 'Flechas', color: COLORS.magenta, width: 0.6,  arrow: true,  hint: 'Salto de presión' },
  cobertura:   { label: 'Cobertura',       group: 'Líneas discontinuas', color: COLORS.white,   width: 0.35, arrow: false, dash: '1.4 1', hint: 'Cobertura' },
  basculacion: { label: 'Basculación',     group: 'Líneas discontinuas', color: COLORS.cyan,    width: 0.35, arrow: true,  dash: '1.4 1', hint: 'Basculación del bloque' },
  sombra:      { label: 'Sombra de pase',  group: 'Líneas discontinuas', color: COLORS.magenta, width: 0.35, arrow: false, dash: '0.8 0.8', hint: 'Sombra / bloqueo de línea de pase' },
};

export const clampPt = (p: Pt): Pt => ({
  x: Math.min(FIELD_W, Math.max(0, p.x)),
  y: Math.min(FIELD_H, Math.max(0, p.y)),
});

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export const strokePath = (a: Pt, b: Pt, c?: Pt) =>
  c ? `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}` : `M${a.x},${a.y} L${b.x},${b.y}`;

/** Punto de control por defecto para una curva: desplazado perpendicularmente. */
export const defaultCurve = (a: Pt, b: Pt): Pt => {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y;
  return { x: mx - dy * 0.3, y: my + dx * 0.3 };
};

/** Punto medio visual de la curva (t = 0.5). */
export const curveMid = (a: Pt, b: Pt, c?: Pt): Pt =>
  c ? { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y }
    : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

/** Convierte un punto medio arrastrado en punto de control de la cuadrática. */
export const controlFromMid = (a: Pt, b: Pt, m: Pt): Pt => ({ x: 2 * m.x - (a.x + b.x) / 2, y: 2 * m.y - (a.y + b.y) / 2 });

/** Zona Z1..Z16: columnas = cuartos de cancha (desde el arco propio), filas de arriba hacia abajo. */
export const zoneAt = (p: Pt) => {
  const col = Math.min(3, Math.floor((p.x / FIELD_W) * 4));
  const row = Math.min(3, Math.floor((p.y / FIELD_H) * 4));
  return String(col * 4 + row + 1);
};

export const uid = () => Math.random().toString(36).slice(2, 9);
