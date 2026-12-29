/**
 * Pizarra del ejercicio: ubicación automática de fichas según sistema, jugadores y fase,
 * y sincronización cuando cambia la configuración (sin perder lo que moviste a mano).
 *
 * Todo en coordenadas normalizadas (0–1). Ver `Ficha` en types.ts.
 */
import { FORMATIONS } from '../formations';
import { PECHERA_COLOR, COMODIN_COLOR } from './catalogos';
import { PECHERAS, type ConfigEjercicio, type Ficha, type Pechera, type PizarraEjercicio, type Regla } from './types';

export const ARQUERO_COLOR = '#FFE14D';

/** Pechera de cada equipo: las elegidas en el material, y si faltan, las siguientes libres. */
export function pecheraEquipo(c: ConfigEjercicio, i: number): Pechera {
  const elegidas = c.material.pecheras;
  if (i < elegidas.length) return elegidas[i];
  const libres = PECHERAS.filter((p) => !elegidas.includes(p));
  return libres[(i - elegidas.length) % Math.max(1, libres.length)] ?? 'blanco';
}

export function colorFicha(c: ConfigEjercicio, f: Pick<Ficha, 'grupo' | 'equipo'>): string {
  if (f.grupo === 'arquero') return ARQUERO_COLOR;
  if (f.grupo === 'comodin') return COMODIN_COLOR;
  return PECHERA_COLOR[pecheraEquipo(c, f.equipo)];
}

/** Cuántos jugadores tiene cada equipo (el resto, si no se usa como comodín, va a los primeros). */
export function tamanosEquipos(c: ConfigEjercicio): number[] {
  const eq = Math.max(1, c.equipos);
  const juegan = Math.max(0, c.jugadores.campo - c.comodines);
  const base = Math.floor(juegan / eq), resto = juegan - base * eq;
  return Array.from({ length: eq }, (_, i) => base + (i < resto ? 1 : 0));
}

const idDe = (grupo: Ficha['grupo'], equipo: number, num: number) => `${grupo}-${equipo}-${num}`;

// ── ubicación automática ──────────────────────────────────────────────────

/** Elige n puestos del sistema bien repartidos (muestreo del punto más lejano). */
function puestos(sistema: string, n: number): { rol: string; d: number; w: number }[] {
  const slots = (FORMATIONS[sistema] ?? FORMATIONS['4-3-3']).map(([rol, d, w]) => ({ rol, d, w }));
  if (n <= 0) return [];
  if (n >= slots.length) {
    // más jugadores que puestos: duplicamos en el medio
    const extra = Array.from({ length: n - slots.length }, (_, i) => ({ rol: 'MC', d: 0.45 + (i % 3) * 0.12, w: 0.3 + ((i * 0.37) % 0.4) }));
    return [...slots, ...extra];
  }
  // empezamos por el más central y vamos sumando el más alejado de los ya elegidos
  const elegidos = [slots.reduce((a, b) => (Math.hypot(b.d - 0.5, b.w - 0.5) < Math.hypot(a.d - 0.5, a.w - 0.5) ? b : a))];
  while (elegidos.length < n) {
    let mejor = slots[0], md = -1;
    for (const s of slots) {
      if (elegidos.includes(s)) continue;
      const d = Math.min(...elegidos.map((e) => Math.hypot((e.d - s.d) * 1.3, e.w - s.w)));
      if (d > md) { md = d; mejor = s; }
    }
    elegidos.push(mejor);
  }
  return elegidos;
}

/** Puestos de los comodines según la fase. */
function lugaresComodin(c: ConfigEjercicio): [number, number][] {
  switch (c.fase) {
    case 'inicio': return [[0.22, 0.5], [0.12, 0.08], [0.12, 0.92], [0.5, 0.5], [0.5, 0.04], [0.5, 0.96]];
    case 'finalizacion': return [[0.82, 0.04], [0.82, 0.96], [0.62, 0.5], [0.97, 0.5], [0.5, 0.04], [0.5, 0.96]];
    case 'transicion_da':
    case 'transicion_ad': return [[0.5, 0.5], [0.97, 0.5], [0.03, 0.5], [0.5, 0.04], [0.5, 0.96]];
    default: return [[0.5, 0.5], [0.5, 0.03], [0.5, 0.97], [0.03, 0.5], [0.97, 0.5], [0.3, 0.5], [0.7, 0.5]];
  }
}

/** Separa fichas que quedaron pegadas (en metros reales, para que la distancia sea pareja). */
function separar(fs: Ficha[], L: number, W: number) {
  const min = Math.max(1.6, Math.min(L, W) * 0.075);
  const fijo = (f: Ficha) => f.grupo === 'arquero';
  for (let it = 0; it < 60; it++) {
    let movido = false;
    for (let i = 0; i < fs.length; i++)
      for (let j = i + 1; j < fs.length; j++) {
        const a = fs[i], b = fs[j];
        if ((a.x < 0 || a.x > 1 || a.y < 0 || a.y > 1) !== (b.x < 0 || b.x > 1 || b.y < 0 || b.y > 1)) continue;
        const dx = (b.x - a.x) * L, dy = (b.y - a.y) * W, d = Math.hypot(dx, dy);
        if (d >= min) continue;
        const ux = d < 0.01 ? 0.6 : dx / d, uy = d < 0.01 ? 0.8 : dy / d;
        const wa = fijo(a) ? 0 : 1, wb = fijo(b) ? 0 : 1;
        if (!wa && !wb) continue;
        const k = (min - d) / (wa + wb);
        a.x -= (ux * k * wa) / L; a.y -= (uy * k * wa) / W;
        b.x += (ux * k * wb) / L; b.y += (uy * k * wb) / W;
        movido = true;
      }
    for (const f of fs) {
      const fuera = f.y > 1.02 || f.y < -0.02;
      if (!fuera) { f.x = Math.min(0.98, Math.max(0.02, f.x)); f.y = Math.min(0.97, Math.max(0.03, f.y)); }
    }
    if (!movido) break;
  }
}

/** Ubicación automática completa a partir de la configuración. */
export function ubicarAuto(c: ConfigEjercicio): Ficha[] {
  const fs: Ficha[] = [];
  const tam = tamanosEquipos(c);
  const r2 = (n: number) => Math.round(n * 1000) / 1000;

  // equipo 0 (el nuestro) ataca a la derecha: profundidad d → x
  tam.forEach((n, i) => {
    const ps = puestos(c.sistema, n);
    if (i === 0) {
      ps.forEach((p, k) => fs.push({ id: idDe('equipo', 0, k + 1), grupo: 'equipo', equipo: 0, num: k + 1, rol: p.rol, x: 0.1 + 0.78 * p.d, y: 0.08 + 0.84 * p.w }));
    } else if (i === 1) {
      // rival en bloque: defiende el arco derecho, más compacto
      ps.forEach((p, k) => fs.push({ id: idDe('equipo', 1, k + 1), grupo: 'equipo', equipo: 1, num: k + 1, rol: p.rol, x: 0.9 - 0.62 * p.d, y: 0.12 + 0.76 * (1 - p.w) }));
    } else {
      // equipos que esperan: afuera, debajo de la línea lateral
      const fila = i - 2;
      for (let k = 0; k < n; k++) fs.push({ id: idDe('equipo', i, k + 1), grupo: 'equipo', equipo: i, num: k + 1, x: n > 1 ? 0.12 + (0.76 * k) / (n - 1) : 0.5, y: 1.09 + fila * 0.09 });
    }
  });

  const lc = lugaresComodin(c);
  for (let k = 0; k < c.comodines; k++) {
    const [x, y] = lc[k % lc.length];
    fs.push({ id: idDe('comodin', 0, k + 1), grupo: 'comodin', equipo: 0, num: k + 1, x: x + Math.floor(k / lc.length) * 0.05, y });
  }

  const arcos: [number, number][] = [[0.015, 0.5], [0.985, 0.5], [0.015, 0.2], [0.985, 0.8], [0.015, 0.8], [0.985, 0.2]];
  for (let k = 0; k < c.jugadores.arqueros; k++) {
    const [x, y] = arcos[k % arcos.length];
    fs.push({ id: idDe('arquero', 0, k + 1), grupo: 'arquero', equipo: 0, num: k + 1, x, y });
  }

  separar(fs, c.espacio.largo, c.espacio.ancho);
  return fs.map((f) => ({ ...f, x: r2(f.x), y: r2(f.y) }));
}

export const pizarraInicial = (c: ConfigEjercicio): PizarraEjercicio => ({ fichas: ubicarAuto(c), flechas: [], zonas: {} });

/**
 * Ajusta la pizarra a la configuración actual: conserva las fichas que siguen existiendo
 * (con su posición), agrega las nuevas en su lugar automático y quita las que sobran.
 */
export function sincronizar(p: PizarraEjercicio | null, c: ConfigEjercicio): PizarraEjercicio {
  if (!p) return pizarraInicial(c);
  const auto = ubicarAuto(c);
  const actuales = new Map(p.fichas.map((f) => [f.id, f]));
  const fichas = auto.map((a) => actuales.get(a.id) ?? a);
  if (fichas.length === p.fichas.length && fichas.every((f, i) => f === p.fichas[i])) return p;
  return { ...p, fichas };
}

/** Zonas (1–16) que mencionan las reglas de provocación. */
export function zonasDeReglas(reglas: Regla[]): Set<number> {
  const z = new Set<number>();
  for (const r of reglas) for (const n of r.zonas ?? []) if (n >= 1 && n <= 16) z.add(n);
  return z;
}

/** Zona Z1–Z16 de un punto normalizado: columnas desde nuestro arco, filas de arriba hacia abajo. */
export const zonaEn = (x: number, y: number) =>
  Math.min(3, Math.max(0, Math.floor(x * 4))) * 4 + Math.min(3, Math.max(0, Math.floor(y * 4))) + 1;

export function sanitizePizarra(raw: unknown): PizarraEjercicio | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<PizarraEjercicio>;
  const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const pt = (v: unknown) => ({ x: num((v as { x?: number })?.x, 0.5), y: num((v as { y?: number })?.y, 0.5) });
  const fichas = (Array.isArray(p.fichas) ? p.fichas : [])
    .filter((f) => f && typeof f.id === 'string' && ['equipo', 'comodin', 'arquero'].includes(f.grupo))
    .map((f) => ({ id: f.id, grupo: f.grupo, equipo: num(f.equipo), num: num(f.num, 1), rol: typeof f.rol === 'string' ? f.rol : undefined, x: num(f.x, 0.5), y: num(f.y, 0.5) }));
  const flechas = (Array.isArray(p.flechas) ? p.flechas : [])
    .filter((s) => s && typeof s.id === 'string' && typeof s.kind === 'string')
    .map((s) => ({ id: s.id, kind: s.kind, a: pt(s.a), b: pt(s.b), ...(s.c ? { c: pt(s.c) } : {}) }));
  const zonas: PizarraEjercicio['zonas'] = {};
  if (p.zonas && typeof p.zonas === 'object')
    for (const [k, v] of Object.entries(p.zonas)) if (v === 'cyan' || v === 'lime' || v === 'magenta') zonas[k] = v;
  const TIPOS = ['cuadrado', 'rectangulo', 'zona', 'triangulo', 'circulo', 'pentagono', 'hexagono'];
  const COLS = ['cyan', 'lime', 'magenta', 'amber', 'white'];
  const figuras = (Array.isArray(p.figuras) ? p.figuras : [])
    .filter((f) => f && typeof f.id === 'string' && TIPOS.includes(f.tipo))
    .map((f) => ({ id: f.id, tipo: f.tipo, x: num(f.x), y: num(f.y), w: Math.max(0.005, num(f.w, 0.1)), h: Math.max(0.005, num(f.h, 0.1)),
      color: COLS.includes(f.color) ? f.color : 'cyan', relleno: !!f.relleno }));
  return { fichas, flechas, zonas, ...(figuras.length ? { figuras } : {}) };
}
