/**
 * ABP — Acciones a balón parado.
 * Ubicaciones iniciales de cada pelota parada, en metros sobre la cancha 105 × 68.
 * El equipo propio siempre ataca hacia la derecha: las "a favor" se juegan sobre el arco
 * de la derecha y las "en contra" sobre nuestro arco (izquierda).
 */
import type { BoardState, Player, Team } from './types';
import { FIELD_H, FIELD_W } from './formations';

export const SET_PIECE_KINDS = [
  'corner_favor', 'corner_contra',
  'tl_lateral_favor', 'tl_lateral_contra',
  'tl_frontal_favor', 'tl_frontal_contra',
  'banda_favor', 'banda_contra',
] as const;
export type SetPieceKind = (typeof SET_PIECE_KINDS)[number];

/** Pizarras de ABP de un sistema propio. */
export type SetPieceBoards = Record<SetPieceKind, BoardState>;

export interface SetPieceInfo {
  kind: SetPieceKind;
  title: string;
  subtitle: string;
  short: string;            // etiqueta corta para los accesos rápidos
  presets: string[];        // temas rápidos para las notas
}

const ATT_PRESETS = ['Lanzador y pierna', 'Bloqueos', 'Movimientos y zonas de ataque', 'Rechace y equilibrio'];
const DEF_PRESETS = ['Zonal / mixta / individual', 'Marcas asignadas', 'Hombre en palo', 'Salida al contraataque'];

export const SET_PIECES: SetPieceInfo[] = [
  { kind: 'corner_favor', title: 'Córner a favor', short: 'Córner +', subtitle: 'Saque de esquina ofensivo', presets: ATT_PRESETS },
  { kind: 'corner_contra', title: 'Córner en contra', short: 'Córner −', subtitle: 'Defensa del saque de esquina', presets: DEF_PRESETS },
  { kind: 'tl_lateral_favor', title: 'Tiro libre lateral a favor', short: 'TL lateral +', subtitle: 'Centro desde un costado', presets: ATT_PRESETS },
  { kind: 'tl_lateral_contra', title: 'Tiro libre lateral en contra', short: 'TL lateral −', subtitle: 'Defensa del centro lateral', presets: ['Barrera', 'Altura de la línea', 'Marcas asignadas', 'Salida al contraataque'] },
  { kind: 'tl_frontal_favor', title: 'Tiro libre frontal a favor', short: 'TL frontal +', subtitle: 'Remate directo o jugada ensayada', presets: ['Pateador(es)', 'Hombre en la barrera', 'Rechace', 'Jugada ensayada'] },
  { kind: 'tl_frontal_contra', title: 'Tiro libre frontal en contra', short: 'TL frontal −', subtitle: 'Barrera y cobertura del arco', presets: ['Barrera (cantidad)', 'Hombre tendido', 'Rechace', 'Salida al contraataque'] },
  { kind: 'banda_favor', title: 'Saque de banda a favor', short: 'Banda +', subtitle: 'Saque lateral en campo rival', presets: ['Receptores y apoyos', 'Desmarques', 'Saque largo al área', 'Equilibrio'] },
  { kind: 'banda_contra', title: 'Saque de banda en contra', short: 'Banda −', subtitle: 'Defensa del saque lateral', presets: ['Marcas a los receptores', 'Cierre del pasillo', 'Presión tras el saque', 'Vigilancias'] },
];

type Spot = [role: string, x: number, y: number];
interface Layout { attack: Spot[]; defense: Spot[] }   // siempre atacando hacia el arco de la derecha

// rol: POR arquero · LAN lanzador · ZON marca zonal · MAR marca individual · PAL hombre en palo
// BAR barrera · REC rechace · EQU equilibrio (se queda atrás) · CTR contraataque · APO apoyo corto
const LAYOUTS: Record<'corner' | 'tl_lateral' | 'tl_frontal' | 'banda', Layout> = {
  corner: {
    attack: [
      ['POR', 18, 34], ['EQU', 58, 24], ['EQU', 58, 44], ['REC', 86, 29], ['REC', 86, 40],
      ['1P', 98, 28], ['PEN', 94, 33], ['2P', 97, 39], ['ATQ', 100, 43], ['APO', 99, 9], ['LAN', 104.4, 0.9],
    ],
    defense: [
      ['POR', 103.4, 34], ['PAL', 104, 29.4], ['ZON', 99.2, 26], ['ZON', 99.2, 33], ['ZON', 99.2, 40.5],
      ['MAR', 95.2, 31], ['MAR', 94.4, 37], ['MAR', 96.2, 43], ['REC', 88, 34], ['APO', 98, 10.5], ['CTR', 70, 34],
    ],
  },
  tl_lateral: {
    attack: [
      ['POR', 18, 34], ['EQU', 55, 25], ['EQU', 55, 43], ['ATQ', 89, 24], ['ATQ', 89, 30], ['ATQ', 89, 36],
      ['ATQ', 89, 42], ['REC', 82, 46], ['APO', 80, 15], ['ATQ', 90, 18], ['LAN', 84, 8.6],
    ],
    defense: [
      ['POR', 103, 34], ['BAR', 86.4, 16.6], ['BAR', 87.8, 15.9], ['ZON', 92.5, 24], ['ZON', 92.5, 29], ['ZON', 92.5, 34],
      ['ZON', 92.5, 39], ['ZON', 92.5, 44], ['REC', 85, 36], ['APO', 81, 19], ['CTR', 68, 34],
    ],
  },
  tl_frontal: {
    attack: [
      ['POR', 18, 34], ['EQU', 55, 26], ['EQU', 55, 42], ['LAN', 79.3, 32], ['LAN', 79.3, 36.2], ['BAR', 89.2, 24],
      ['ATQ', 90, 22], ['ATQ', 89, 44], ['ATQ', 92, 38.5], ['REC', 78, 46], ['REC', 78, 22],
    ],
    defense: [
      ['POR', 103, 35], ['BAR', 89.2, 28], ['BAR', 89.2, 32], ['BAR', 89.2, 36], ['BAR', 89.2, 40],
      ['MAR', 95, 24], ['MAR', 95, 44], ['MAR', 96.5, 29.5], ['MAR', 96.5, 39.5], ['REC', 87, 45], ['CTR', 70, 34],
    ],
  },
  banda: {
    attack: [
      ['POR', 20, 34], ['EQU', 58, 24], ['EQU', 58, 44], ['APO', 72, 7], ['APO', 79, 6], ['ATQ', 84, 10],
      ['APO', 76, 13], ['APO', 68, 12], ['ATQ', 92, 26], ['ATQ', 92, 36], ['LAN', 75, 0.8],
    ],
    defense: [
      ['POR', 102, 34], ['MAR', 73, 8.6], ['MAR', 80.2, 7.6], ['MAR', 85.4, 11.8], ['MAR', 77.4, 15],
      ['MAR', 69.4, 14], ['ZON', 90, 24], ['ZON', 92, 32], ['ZON', 90, 40], ['REC', 82, 30], ['CTR', 65, 34],
    ],
  },
};

const toPlayers = (spots: Spot[], team: Team, mirror: boolean): Player[] =>
  spots.map(([role, x, y], i) => ({
    id: `${team}-${i + 1}`,
    team,
    num: i + 1,
    role,
    x: mirror ? +(FIELD_W - x).toFixed(2) : x,
    y,
  }));

const MIN_D = 4;   // distancia mínima entre fichas (m): las fichas miden ~3,9 m de diámetro en la pizarra

/**
 * Separa fichas encimadas. Arquero y lanzador quedan fijos; entre rivales se corre al que defiende
 * (la jugada la definen los que atacan); entre compañeros se reparten el movimiento.
 */
function spread(L: Layout): Layout {
  const pts = [
    ...L.attack.map(([role, x, y]) => ({ role, x, y, def: false })),
    ...L.defense.map(([role, x, y]) => ({ role, x, y, def: true })),
  ];
  const fixed = (p: { role: string }) => p.role === 'POR' || p.role === 'LAN';
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= MIN_D) continue;
        const ux = d < 0.01 ? 0.6 : dx / d, uy = d < 0.01 ? 0.8 : dy / d, push = MIN_D - d;
        let wa = fixed(a) ? 0 : 1, wb = fixed(b) ? 0 : 1;
        if (wa && wb && a.def !== b.def) { if (a.def) wb = 0; else wa = 0; }
        if (!wa && !wb) continue;
        const k = push / (wa + wb);
        a.x -= ux * k * wa; a.y -= uy * k * wa;
        b.x += ux * k * wb; b.y += uy * k * wb;
        moved = true;
      }
    for (const p of pts) { p.x = Math.min(FIELD_W - 0.6, Math.max(0.6, p.x)); p.y = Math.min(FIELD_H - 0.6, Math.max(0.6, p.y)); }
    if (!moved) break;
  }
  const r = (n: number) => Math.round(n * 10) / 10;
  const back = (def: boolean): Spot[] => pts.filter((p) => p.def === def).map((p) => [p.role, r(p.x), r(p.y)]);
  return { attack: back(false), defense: back(true) };
}

const cache = new Map<string, Layout>();

/** Ubicación inicial de los 22 jugadores para una pelota parada. */
export function setPiecePlayers(kind: SetPieceKind): Player[] {
  const favor = kind.endsWith('_favor');
  const name = kind.replace(/_(favor|contra)$/, '') as keyof typeof LAYOUTS;
  if (!cache.has(name)) cache.set(name, spread(LAYOUTS[name]));
  const L = cache.get(name)!;
  // a favor: atacamos el arco derecho · en contra: el rival ataca nuestro arco (izquierdo)
  return favor
    ? [...toPlayers(L.attack, 'own', false), ...toPlayers(L.defense, 'rival', false)]
    : [...toPlayers(L.defense, 'own', true), ...toPlayers(L.attack, 'rival', true)];
}

export const emptySetPiece = (kind: SetPieceKind): BoardState => ({
  players: setPiecePlayers(kind),
  strokes: [],
  zones: {},
  texts: [],
  notes: '',
});

export const emptySetPieces = (): SetPieceBoards =>
  Object.fromEntries(SET_PIECE_KINDS.map((k) => [k, emptySetPiece(k)])) as SetPieceBoards;

/** ¿La pizarra tiene trabajo propio (algo distinto de la ubicación inicial)? */
export function setPieceTouched(kind: SetPieceKind, b: BoardState): boolean {
  if (b.strokes.length || b.texts.length || Object.keys(b.zones).length || b.notes.trim()) return true;
  const base = setPiecePlayers(kind);
  return b.players.length !== base.length || b.players.some((p, i) => Math.abs(p.x - base[i].x) > 0.05 || Math.abs(p.y - base[i].y) > 0.05);
}

/** Limpia lo guardado / importado: completa las 8 pizarras de cada sistema. */
export function sanitizeSetPieces(input: unknown): Record<string, SetPieceBoards> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const out: Record<string, SetPieceBoards> = {};
  for (const [own, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') continue;
    const boards = emptySetPieces();
    for (const k of SET_PIECE_KINDS) {
      const b = (raw as Record<string, Partial<BoardState>>)[k];
      if (!b || typeof b !== 'object') continue;
      boards[k] = {
        players: Array.isArray(b.players) && b.players.length ? b.players : boards[k].players,
        strokes: Array.isArray(b.strokes) ? b.strokes : [],
        zones: b.zones && typeof b.zones === 'object' ? b.zones : {},
        texts: Array.isArray(b.texts) ? b.texts : [],
        notes: typeof b.notes === 'string' ? b.notes : '',
      };
    }
    out[own] = boards;
  }
  return out;
}
