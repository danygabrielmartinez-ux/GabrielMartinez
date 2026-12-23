/**
 * Biblioteca de ejercicios: crear, duplicar, buscar, filtrar y validar lo guardado.
 */
import { sanitizePizarra } from './pizarra';
import { sanitizeSesiones } from './sesiones';
import { sanitizeEvaluaciones } from './evaluacion';
import { uid } from '../geometry';
import { ESPACIO_INFO } from './catalogos';
import {
  ESPACIOS, FASES, MD_DIAS, NIVELES, PECHERAS,
  type BibliotecaEjercicios, type ConfigEjercicio, type Ejercicio, type Fase, type MdDia,
} from './types';

export const bibliotecaVacia = (): BibliotecaEjercicios => ({ ejercicios: [], sesiones: [] });

export function configInicial(sistema = '4-3-3'): ConfigEjercicio {
  const e = ESPACIO_INFO.personalizado;
  return {
    md: 'MD-3',
    rpeObjetivo: 6,
    volumenMin: 20,
    fase: 'progresion',
    nivel: 'primera',
    categoria: '',
    sistema,
    jugadores: { campo: 14, arqueros: 2 },
    equipos: 2,
    comodines: 0,
    espacio: { preset: 'personalizado', largo: e.largo, ancho: e.ancho },
    material: { arcos: { grandes: 0, mini: 0 }, conos: 12, vallas: 0, picas: 0, pecheras: ['naranja', 'azul'] },
  };
}

export function nuevoEjercicio(sistema?: string): Ejercicio {
  const now = new Date().toISOString();
  return {
    id: 'ej_' + uid(),
    titulo: '',
    objetivo: '',
    etiquetas: [],
    favorito: false,
    creadoEl: now,
    actualizadoEl: now,
    basadoEn: null,
    config: configInicial(sistema),
    estructura: null,
    reglas: [],
    consignas: { observar: [], intervenir: [], frases: [] },
    pizarra: null,
    historialVariantes: [],
    evaluaciones: [],
  };
}

/** Copia independiente (nuevo id, sin evaluaciones) que recuerda de qué ejercicio salió. */
export function duplicar(e: Ejercicio): Ejercicio {
  const now = new Date().toISOString();
  const copia: Ejercicio = JSON.parse(JSON.stringify(e));
  return {
    ...copia,
    id: 'ej_' + uid(),
    titulo: (e.titulo || 'Ejercicio sin título') + ' (copia)',
    favorito: false,
    creadoEl: now,
    actualizadoEl: now,
    basadoEn: e.id,
    evaluaciones: [],
  };
}

export const tituloDe = (e: Ejercicio) => e.titulo.trim() || 'Ejercicio sin título';

// ── Cálculos rápidos ──────────────────────────────────────────────────────

export interface Reparto {
  porEquipo: number;      // jugadores por equipo (sin comodines)
  sobran: number;         // jugadores que no entran en equipos parejos
  texto: string;          // "2 equipos de 7 + 1 comodín"
}

/** Cómo se reparten los jugadores de campo en equipos y comodines. */
export function reparto(c: ConfigEjercicio): Reparto {
  const juegan = Math.max(0, c.jugadores.campo - c.comodines);
  const eq = Math.max(1, c.equipos);
  const porEquipo = Math.floor(juegan / eq);
  const sobran = juegan - porEquipo * eq;
  const com = c.comodines ? ` + ${c.comodines} comodín${c.comodines > 1 ? 'es' : ''}` : '';
  const arq = c.jugadores.arqueros ? ` · ${c.jugadores.arqueros} arquero${c.jugadores.arqueros > 1 ? 's' : ''}` : '';
  return { porEquipo, sobran, texto: `${eq} equipos de ${porEquipo}${com}${arq}` };
}

/** m² por jugador de campo (comodines incluidos, arqueros no). */
export function m2PorJugador(c: ConfigEjercicio): number {
  const n = c.jugadores.campo;
  return n > 0 ? (c.espacio.largo * c.espacio.ancho) / n : 0;
}

export const areaM2 = (c: ConfigEjercicio) => c.espacio.largo * c.espacio.ancho;

// ── Buscar y filtrar ──────────────────────────────────────────────────────

export interface Filtros {
  texto: string;
  md: MdDia | null;
  fase: Fase | null;
  jugadores: { min: number; max: number } | null;
  etiqueta: string | null;
  soloFavoritos: boolean;
}

export const filtrosVacios = (): Filtros => ({ texto: '', md: null, fase: null, jugadores: null, etiqueta: null, soloFavoritos: false });

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function filtrar(lista: Ejercicio[], f: Filtros): Ejercicio[] {
  const q = norm(f.texto.trim());
  return lista
    .filter((e) => {
      if (f.soloFavoritos && !e.favorito) return false;
      if (f.md && e.config.md !== f.md) return false;
      if (f.fase && e.config.fase !== f.fase) return false;
      if (f.etiqueta && !e.etiquetas.includes(f.etiqueta)) return false;
      if (f.jugadores) {
        const n = e.config.jugadores.campo;
        if (n < f.jugadores.min || n > f.jugadores.max) return false;
      }
      if (q) {
        const hay = norm([e.titulo, e.objetivo, e.etiquetas.join(' '), e.config.categoria].join(' '));
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    })
    .sort((a, b) => Number(b.favorito) - Number(a.favorito) || b.actualizadoEl.localeCompare(a.actualizadoEl));
}

/** Todas las etiquetas usadas, de la más usada a la menos usada. */
export function etiquetasUsadas(lista: Ejercicio[]): string[] {
  const n = new Map<string, number>();
  for (const e of lista) for (const t of e.etiquetas) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

// ── Validación de lo guardado / importado ─────────────────────────────────

const num = (v: unknown, def: number, min = 0, max = 9999) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const pick = <T extends string>(v: unknown, opts: readonly T[], def: T): T => (opts.includes(v as T) ? (v as T) : def);
const str = (v: unknown, def = '') => (typeof v === 'string' ? v : def);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function sanitizeConfig(raw: unknown): ConfigEjercicio {
  const d = configInicial();
  const c = (raw && typeof raw === 'object' ? raw : {}) as Partial<ConfigEjercicio>;
  const j = (c.jugadores ?? {}) as Partial<ConfigEjercicio['jugadores']>;
  const es = (c.espacio ?? {}) as Partial<ConfigEjercicio['espacio']>;
  const m = (c.material ?? {}) as Partial<ConfigEjercicio['material']>;
  return {
    md: pick(c.md, MD_DIAS, d.md),
    rpeObjetivo: num(c.rpeObjetivo, d.rpeObjetivo, 1, 10),
    volumenMin: num(c.volumenMin, d.volumenMin, 1, 240),
    fase: pick(c.fase, FASES, d.fase),
    nivel: pick(c.nivel, NIVELES, d.nivel),
    categoria: str(c.categoria),
    sistema: str(c.sistema, d.sistema),
    jugadores: { campo: num(j.campo, d.jugadores.campo, 1, 40), arqueros: num(j.arqueros, d.jugadores.arqueros, 0, 6) },
    equipos: num(c.equipos, d.equipos, 1, 4),
    comodines: num(c.comodines, 0, 0, 10),
    espacio: {
      preset: pick(es.preset, ESPACIOS, 'personalizado'),
      largo: num(es.largo, d.espacio.largo, 5, 120),
      ancho: num(es.ancho, d.espacio.ancho, 5, 90),
    },
    material: {
      arcos: { grandes: num(m.arcos?.grandes, 0, 0, 4), mini: num(m.arcos?.mini, 0, 0, 12) },
      conos: num(m.conos, 0, 0, 200),
      vallas: num(m.vallas, 0, 0, 50),
      picas: num(m.picas, 0, 0, 50),
      pecheras: strs(m.pecheras).filter((p): p is (typeof PECHERAS)[number] => PECHERAS.includes(p as (typeof PECHERAS)[number])),
    },
  };
}

function sanitizeEstructura(raw: unknown): Ejercicio['estructura'] {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const n = (v: unknown, d: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d);
  return { series: n(s.series, 4, 1, 30), trabajoSeg: n(s.trabajoSeg, 240, 5, 3600), pausaSeg: n(s.pausaSeg, 90, 0, 1800), rotacion: str(s.rotacion) };
}

export function sanitizeBiblioteca(input: unknown): BibliotecaEjercicios | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const b = input as Partial<BibliotecaEjercicios>;
  const ejercicios: Ejercicio[] = (Array.isArray(b.ejercicios) ? b.ejercicios : [])
    .filter((e): e is Ejercicio => !!e && typeof e === 'object' && typeof (e as Ejercicio).id === 'string')
    .map((e) => {
      const base = nuevoEjercicio();
      return {
        ...base,
        ...e,
        titulo: str(e.titulo),
        objetivo: str(e.objetivo),
        etiquetas: strs(e.etiquetas),
        favorito: !!e.favorito,
        creadoEl: str(e.creadoEl, base.creadoEl),
        actualizadoEl: str(e.actualizadoEl, base.actualizadoEl),
        basadoEn: typeof e.basadoEn === 'string' ? e.basadoEn : null,
        config: sanitizeConfig(e.config),
        estructura: sanitizeEstructura(e.estructura),
        pizarra: sanitizePizarra(e.pizarra),
        reglas: (Array.isArray(e.reglas) ? e.reglas : [])
          .filter((r) => r && typeof r.texto === 'string' && ['numerica', 'espacial', 'temporal', 'toques'].includes(r.tipo))
          .map((r) => ({ ...r, id: str(r.id, 'r_' + Math.random().toString(36).slice(2, 9)) })),
        consignas: {
          observar: strs(e.consignas?.observar),
          intervenir: strs(e.consignas?.intervenir),
          frases: strs(e.consignas?.frases),
        },
        historialVariantes: strs(e.historialVariantes),
        evaluaciones: sanitizeEvaluaciones(e.evaluaciones),
      };
    });
  const sesiones = sanitizeSesiones(b.sesiones);
  return { ejercicios, sesiones };
}
