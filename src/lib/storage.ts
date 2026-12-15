import type { AppData, BoardKind, BoardState, MatchupState, OwnSystem, RivalSystem } from './types';
import { BOARD_KINDS, OWN_SYSTEMS, RIVAL_SYSTEMS, matchupKey } from './types';
import { basePlayers } from './formations';

/**
 * Capa de persistencia intercambiable.
 * Hoy: LocalStorageAdapter. Para sincronizar entre dispositivos basta con
 * implementar esta interfaz contra Supabase/Firebase (ver cloudAdapter.example.ts).
 */
export interface StorageAdapter {
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
}

const KEY = 'modelo-de-juego:dt-gabriel-martinez:v1';

export const localStorageAdapter: StorageAdapter = {
  async load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as AppData) : null;
    } catch {
      return null;
    }
  },
  async save(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
  },
};

export const emptyBoard = (own: OwnSystem, rival: RivalSystem, kind: BoardKind): BoardState => ({
  players: basePlayers(own, rival, kind),
  strokes: [],
  zones: {},
  texts: [],
  notes: '',
});

export const emptyMatchup = (own: OwnSystem, rival: RivalSystem): MatchupState => ({
  own,
  rival,
  boards: Object.fromEntries(BOARD_KINDS.map((k) => [k, emptyBoard(own, rival, k)])) as MatchupState['boards'],
  touched: false,
  updatedAt: new Date().toISOString(),
});

export function freshData(): AppData {
  const matchups: AppData['matchups'] = {};
  for (const o of OWN_SYSTEMS) for (const r of RIVAL_SYSTEMS) matchups[matchupKey(o, r)] = emptyMatchup(o, r);
  return { schema: 'modelo-de-juego', version: 1, updatedAt: new Date().toISOString(), matchups };
}

/** Garantiza que existan los 18 enfrentamientos y que cada pizarra tenga todos sus campos. */
export function normalize(input: unknown): AppData {
  const base = freshData();
  const d = input as Partial<AppData> | null;
  if (!d || typeof d !== 'object' || !d.matchups || typeof d.matchups !== 'object') return base;
  for (const key of Object.keys(base.matchups)) {
    const m = (d.matchups as Record<string, MatchupState>)[key];
    if (!m || !m.boards) continue;
    const def = base.matchups[key];
    const fix = (kind: BoardKind): BoardState => {
      const b = m.boards[kind] ?? ({} as BoardState);
      return {
        // pizarras sin trabajo guardado (o nuevas, como defensiva/ofensiva) toman la formación base vigente
        players: m.touched && m.boards[kind] && Array.isArray(b.players) && b.players.length ? b.players : def.boards[kind].players,
        strokes: Array.isArray(b.strokes) ? b.strokes : [],
        zones: b.zones && typeof b.zones === 'object' ? b.zones : {},
        texts: Array.isArray(b.texts) ? b.texts : [],
        notes: typeof b.notes === 'string' ? b.notes : '',
      };
    };
    base.matchups[key] = {
      ...def,
      boards: Object.fromEntries(BOARD_KINDS.map((k) => [k, fix(k)])) as MatchupState['boards'],
      touched: !!m.touched,
      updatedAt: m.updatedAt || def.updatedAt,
    };
  }
  base.updatedAt = d.updatedAt || base.updatedAt;
  return base;
}

/** Ejemplo inicial para que la primera vista no esté vacía (3-4-3 vs 4-4-2, salida). */
export function seedExample(data: AppData): AppData {
  const key = matchupKey('3-4-3', '4-4-2');
  const m = data.matchups[key];
  const s = m.boards.salida;
  const p = (id: string) => s.players.find((x) => x.id === id)!;
  const lib = p('own-3'), dci = p('own-2'), mci = p('own-6'), cri = p('own-5'), ei = p('own-9');
  s.strokes = [
    { id: 'ex1', kind: 'pase', a: { x: lib.x + 2, y: lib.y }, b: { x: dci.x + 1.5, y: dci.y + 1.5 } },
    { id: 'ex2', kind: 'conduccion', a: { x: dci.x + 2, y: dci.y }, b: { x: dci.x + 14, y: dci.y - 2 } },
    { id: 'ex3', kind: 'pase', a: { x: dci.x + 15, y: dci.y - 2 }, b: { x: mci.x + 2, y: mci.y - 1 }, c: { x: dci.x + 20, y: dci.y + 6 } },
    { id: 'ex4', kind: 'desmarque', a: { x: cri.x + 2, y: cri.y + 1 }, b: { x: ei.x + 6, y: ei.y - 6 }, c: { x: cri.x + 16, y: cri.y - 3 } },
    { id: 'ex5', kind: 'sombra', a: { x: 27, y: 37 }, b: { x: 38, y: 27 } },
  ];
  s.zones = { '6': 'cyan', '10': 'lime' };
  s.texts = [{ id: 'ext', text: '3v2 primera línea', x: 4, y: 10, color: 'cyan' }];
  s.notes =
    'Ejemplo — borrá y escribí tus consignas.\n\n' +
    'HOMBRE LIBRE: 3v2 ante los dos puntas; el libre fija y el central que recibe conduce.\n' +
    'SUPERIORIDAD: carrilero alto + extremo por dentro = 2v1 sobre el lateral.\n' +
    'ZONA OBJETIVO: Z6 para el pase vertical al mediocentro perfilado.';
  m.touched = true;
  return data;
}
