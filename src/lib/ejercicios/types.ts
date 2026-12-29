/**
 * Diseñador de Ejercicios — modelo de datos.
 * Todo es JSON puro: se guarda con el resto de la app (AppData.ejercicios)
 * y entra en Exportar / Importar.
 */
import type { Pt, Stroke, ZoneColor } from '../types';

// ── Catálogos (claves estables; los textos están en catalogos.ts) ──────────

export const MD_DIAS = ['MD+1', 'MD-4', 'MD-3', 'MD-2', 'MD-1'] as const;
export type MdDia = (typeof MD_DIAS)[number];

export const FASES = [
  'inicio', 'progresion', 'finalizacion', 'transicion_ad', 'org_defensiva', 'transicion_da', 'pelota_parada',
] as const;
export type Fase = (typeof FASES)[number];

export const NIVELES = ['juveniles', 'primera', 'amateur'] as const;
export type Nivel = (typeof NIVELES)[number];

export const ESPACIOS = ['completa', 'media', 'cuarto', 'reducido', 'personalizado'] as const;
export type EspacioPreset = (typeof ESPACIOS)[number];

export const PECHERAS = ['naranja', 'amarillo', 'azul', 'verde', 'rojo', 'blanco'] as const;
export type Pechera = (typeof PECHERAS)[number];

// ── Configuración (los inputs del formulario) ─────────────────────────────

export interface Material {
  arcos: { grandes: number; mini: number };
  conos: number;
  vallas: number;
  picas: number;
  pecheras: Pechera[];
}

export interface ConfigEjercicio {
  md: MdDia;
  rpeObjetivo: number;            // 1–10
  volumenMin: number;             // minutos totales de la tarea
  fase: Fase;
  nivel: Nivel;
  categoria: string;              // texto libre: "Sexta División", "Reserva"…
  sistema: string;                // sistema de referencia, p. ej. "4-3-3"
  jugadores: { campo: number; arqueros: number };
  equipos: number;                // 2 o 3 equipos
  comodines: number;
  espacio: { preset: EspacioPreset; largo: number; ancho: number };  // metros
  material: Material;
}

// ── Salida del motor (Módulo 2 en adelante) ───────────────────────────────

export interface Estructura {
  series: number;
  trabajoSeg: number;
  pausaSeg: number;
  rotacion: string;
}

export type TipoRegla = 'numerica' | 'espacial' | 'temporal' | 'toques';

export interface Regla {
  id: string;
  tipo: TipoRegla;
  texto: string;
  zonas?: number[];               // 1–16
  segundos?: number;
  toques?: number;
}

export interface Consignas {
  observar: string[];             // indicadores de éxito
  intervenir: string[];           // cuándo cortar / corregir
  frases: string[];               // frases cortas para gritar en campo
}

export type GrupoFicha = 'equipo' | 'comodin' | 'arquero';

/**
 * Ficha de la pizarra. Coordenadas NORMALIZADAS: x = 0 → 1 a lo largo (nuestro arco a la
 * izquierda, atacamos a la derecha), y = 0 → 1 a lo ancho. Así, si cambiás las medidas del
 * espacio, las fichas mantienen su ubicación relativa. Valores fuera de 0–1 = afuera del campo.
 * El color sale de la configuración (pecheras), no se guarda en la ficha.
 */
export interface Ficha extends Pt {
  id: string;
  grupo: GrupoFicha;
  equipo: number;                 // índice del equipo (0, 1, 2…); 0 para comodines y arqueros
  num: number;
  rol?: string;
}

export type TipoFigura = 'cuadrado' | 'rectangulo' | 'zona' | 'triangulo' | 'circulo' | 'pentagono' | 'hexagono';
export type ColorFigura = 'cyan' | 'lime' | 'magenta' | 'amber' | 'white';

/** Figura dibujada sobre la pizarra: caja normalizada (0–1) donde se inscribe la forma. */
export interface Figura {
  id: string;
  tipo: TipoFigura;
  x: number; y: number;           // esquina superior izquierda
  w: number; h: number;           // ancho y alto (normalizados)
  color: ColorFigura;
  relleno: boolean;
}

export interface PizarraEjercicio {
  fichas: Ficha[];
  flechas: Stroke[];              // también normalizadas (0–1)
  zonas: Record<string, ZoneColor>;
  figuras?: Figura[];
}

export type Resultado = 'si' | 'parcial' | 'no';

export interface Evaluacion {
  id: string;
  fecha: string;                  // AAAA-MM-DD
  funciono: Resultado | null;
  estrellas: number;              // 0–5 (0 = sin calificar)
  rpeReal: number | null;         // RPE percibido por el grupo (1–10)
  ajustes: string[];              // ajustes rápidos elegidos ("Más espacio", …)
  ajuste: string;                 // ajuste escrito
  nota: string;                   // observaciones (escritas o dictadas)
  sesionId?: string;              // si se evaluó desde una sesión
}

// ── Ejercicio ─────────────────────────────────────────────────────────────

export interface Ejercicio {
  id: string;
  titulo: string;
  objetivo: string;
  etiquetas: string[];
  favorito: boolean;
  creadoEl: string;               // ISO
  actualizadoEl: string;          // ISO
  basadoEn: string | null;        // id del ejercicio del que se duplicó
  config: ConfigEjercicio;
  estructura: Estructura | null;  // null hasta que el motor lo genere
  reglas: Regla[];
  consignas: Consignas;
  pizarra: PizarraEjercicio | null;
  historialVariantes: string[];
  evaluaciones: Evaluacion[];
}

// ── Sesión (Módulo 5) ─────────────────────────────────────────────────────

export type RolBloque = 'activacion' | 'principal' | 'reducido' | 'vuelta_calma';

export interface BloqueSesion {
  id: string;
  rol: RolBloque;
  ejercicioId: string | null;     // ejercicio de la biblioteca, o null = bloque libre (texto)
  texto?: string;
  minutos: number;
  rpe: number;                    // para bloques libres; en los de biblioteca se toma del ejercicio
}

export interface Sesion {
  id: string;
  titulo: string;
  fecha: string;
  md: MdDia;
  bloques: BloqueSesion[];
  notas?: string;
  actualizadoEl?: string;
}

/** Lo que se guarda dentro de AppData. */
export interface BibliotecaEjercicios {
  ejercicios: Ejercicio[];
  sesiones: Sesion[];
}
