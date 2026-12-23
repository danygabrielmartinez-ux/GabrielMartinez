import type { AppData, BoardKind, BoardState, MatchupState, OwnSystem, RivalSystem } from './types';
import { BOARD_KINDS, OWN_SYSTEMS, RIVAL_SYSTEMS, matchupKey } from './types';
import { basePlayers } from './formations';
import { sanitizeVideo } from './moments';
import { sanitizeSetPieces } from './setPieces';
import { sanitizeBiblioteca } from './ejercicios/biblioteca';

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

/** Garantiza que existan todos los enfrentamientos y que cada pizarra tenga todos sus campos. */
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
  // enfrentamientos de sistemas que ya no se muestran (p. ej. 3-4-3): se conservan en los datos y en Exportar
  for (const [key, m] of Object.entries(d.matchups as Record<string, MatchupState>)) {
    if (!base.matchups[key] && m && m.boards) base.matchups[key] = m;
  }
  const video = sanitizeVideo((d as { video?: unknown }).video);
  if (video) base.video = video;
  const abp = sanitizeSetPieces((d as { abp?: unknown }).abp);
  if (abp) base.abp = abp;
  const ejercicios = sanitizeBiblioteca((d as { ejercicios?: unknown }).ejercicios);
  if (ejercicios) base.ejercicios = ejercicios;
  base.updatedAt = d.updatedAt || base.updatedAt;
  return base;
}

/** Ejemplo inicial para que la primera vista no esté vacía (4-3-3 vs 4-4-2, salida). */
export function seedExample(data: AppData): AppData {
  const key = matchupKey('4-3-3', '4-4-2');
  const m = data.matchups[key];
  const s = m.boards.salida;
  const p = (id: string) => s.players.find((x) => x.id === id)!;
  const li = p('own-2'), dci = p('own-3'), mcd = p('own-6'), ini = p('own-7'), ei = p('own-9');
  s.strokes = [
    { id: 'ex1', kind: 'pase', a: { x: dci.x + 2, y: dci.y }, b: { x: li.x + 1.5, y: li.y + 1.5 } },
    { id: 'ex2', kind: 'conduccion', a: { x: li.x + 2, y: li.y }, b: { x: li.x + 12, y: li.y } },
    { id: 'ex3', kind: 'pase', a: { x: li.x + 13, y: li.y + 1 }, b: { x: ini.x + 1.5, y: ini.y + 1.5 }, c: { x: li.x + 16, y: li.y + 8 } },
    { id: 'ex4', kind: 'desmarque', a: { x: ei.x + 2, y: ei.y + 1 }, b: { x: ei.x + 14, y: ei.y + 8 }, c: { x: ei.x + 9, y: ei.y - 1 } },
    { id: 'ex5', kind: 'pase', a: { x: dci.x + 1, y: dci.y + 2 }, b: { x: mcd.x - 1.5, y: mcd.y - 1 } },
  ];
  s.zones = { '6': 'cyan', '10': 'lime' };
  s.texts = [{ id: 'ext', text: 'Pivote entre puntas', x: mcd.x - 6, y: mcd.y + 5, color: 'cyan' }];
  s.notes =
    'Ejemplo — borrá y escribí tus consignas.\n\n' +
    'HOMBRE LIBRE: 2 centrales + pivote ante los dos puntas; si saltan al pivote, conduce el central.\n' +
    'SUPERIORIDAD: lateral + interior + extremo = 3v2 por fuera sobre el lateral y el volante rival.\n' +
    'ZONA OBJETIVO: Z6 para el pase al interior perfilado.';
  m.touched = true;
  return data;
}
