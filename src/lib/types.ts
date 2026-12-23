// ─────────────────────────────────────────────────────────────
// Modelo de datos (JSON puro → listo para Supabase / Firebase)
// ─────────────────────────────────────────────────────────────

export const OWN_SYSTEMS = ['4-3-3', '4-4-2', '4-3-1-2', '4-2-3-1', '4-2-2-2'] as const;
export type OwnSystem = (typeof OWN_SYSTEMS)[number];

export const RIVAL_SYSTEMS = [
  '4-4-2', '4-3-3', '4-2-3-1', '4-3-1-2', '4-2-2-2',
  '3-5-2', '3-4-3', '3-4-1-2', '3-4-2-1', '3-3-1-3',
] as const;
export type RivalSystem = (typeof RIVAL_SYSTEMS)[number];

export const BOARD_KINDS = ['salida', 'presion', 'defensiva', 'ofensiva'] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];
export type Team = 'own' | 'rival';

/** Coordenadas en metros sobre una cancha de 105 × 68. El equipo propio ataca hacia la derecha. */
export interface Pt { x: number; y: number }

export interface Player extends Pt {
  id: string;
  team: Team;
  num: number;
  role: string;
}

export type StrokeKind =
  | 'pase' | 'conduccion' | 'desmarque' | 'salto'          // flechas
  | 'cobertura' | 'basculacion' | 'sombra';              // líneas discontinuas

export interface Stroke {
  id: string;
  kind: StrokeKind;
  a: Pt;           // inicio
  b: Pt;           // fin
  c?: Pt;          // punto de control (curva cuadrática); ausente = recta
}

export type ZoneColor = 'cyan' | 'lime' | 'magenta';

export interface TextLabel extends Pt {
  id: string;
  text: string;
  color: ZoneColor | 'white';
}

/** Contenido dibujable de una pizarra (lo que entra en el historial deshacer/rehacer). */
export interface BoardContent {
  players: Player[];
  strokes: Stroke[];
  zones: Record<string, ZoneColor>;   // clave "1".."16"
  texts: TextLabel[];
}

export interface BoardState extends BoardContent {
  notes: string;
}

export interface MatchupState {
  own: OwnSystem;
  rival: RivalSystem;
  boards: Record<BoardKind, BoardState>;
  touched: boolean;      // true cuando hay trabajo guardado (punto neón en el selector)
  updatedAt: string;     // ISO
}

import type { SetPieceBoards } from './setPieces';
import type { BibliotecaEjercicios } from './ejercicios/types';

// ── Video-análisis por momentos del juego ───────────────────

export const MOMENT_PHASES = ['inicio_propio', 'inicio_rival', 'ofensiva', 'defensiva', 'abp'] as const;
export type MomentPhase = (typeof MOMENT_PHASES)[number];

/** Una acción anotada: dónde pasó (en la cancha 105 × 68), cuándo (segundo del video) y qué pasó. */
export interface VideoEvent extends Pt {
  id: string;
  phase: MomentPhase;
  t: number;            // segundo del video (con décimas)
  note: string;
  createdAt: string;    // ISO
}

/** Las acciones anotadas sobre un video (se reconoce por nombre + tamaño del archivo). */
export interface VideoSession {
  key: string;          // `${nombre}|${tamaño}`
  name: string;
  size: number;
  duration?: number;
  events: VideoEvent[];
  updatedAt: string;
}

/** Videos anotados de un sistema propio, por clave de video. */
export type VideoLibrary = Record<string, VideoSession>;

/** Documento completo de la app — una fila/documento en la nube. */
export interface AppData {
  schema: 'modelo-de-juego';
  version: 1;
  updatedAt: string;
  matchups: Record<string, MatchupState>;   // clave: matchupKey(own, rival)
  video?: Record<string, VideoLibrary>;      // video-análisis por sistema propio (clave: sistema)
  abp?: Record<string, SetPieceBoards>;      // pelotas paradas por sistema propio (clave: sistema)
  ejercicios?: BibliotecaEjercicios;         // diseñador de ejercicios (biblioteca única)
}

export const matchupKey = (own: OwnSystem, rival: RivalSystem) => `${own}__vs__${rival}`;
