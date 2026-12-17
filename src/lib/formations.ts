import type { BoardKind, OwnSystem, Player, RivalSystem, Team } from './types';

export const FIELD_W = 105;
export const FIELD_H = 68;

/** [rol, profundidad 0 (línea defensiva) → 1 (punta), anchura 0 (izquierda) → 1 (derecha)] */
type Slot = [role: string, d: number, w: number];

const BACK4: Slot[] = [['LI', 0.04, 0.1], ['DCI', 0, 0.37], ['DCD', 0, 0.63], ['LD', 0.04, 0.9]];
const BACK5: Slot[] = [['CRI', 0.1, 0.06], ['DCI', 0, 0.3], ['LIB', 0, 0.5], ['DCD', 0, 0.7], ['CRD', 0.1, 0.94]];

export const FORMATIONS: Record<string, Slot[]> = {
  '3-4-3': [
    ['DCI', 0, 0.22], ['LIB', 0, 0.5], ['DCD', 0, 0.78],
    ['CRI', 0.46, 0.06], ['MCI', 0.38, 0.38], ['MCD', 0.38, 0.62], ['CRD', 0.46, 0.94],
    ['EI', 0.94, 0.15], ['DC', 1, 0.5], ['ED', 0.94, 0.85],
  ],
  '4-3-3': [
    ...BACK4,
    ['MCD', 0.32, 0.5], ['INI', 0.56, 0.3], ['IND', 0.56, 0.7],
    ['EI', 0.94, 0.12], ['DC', 1, 0.5], ['ED', 0.94, 0.88],
  ],
  '4-4-2': [
    ...BACK4,
    ['MI', 0.5, 0.1], ['MCI', 0.48, 0.38], ['MCD', 0.48, 0.62], ['MD', 0.5, 0.9],
    ['DLI', 1, 0.38], ['DLD', 1, 0.62],
  ],
  '4-2-3-1': [
    ...BACK4,
    ['MCI', 0.32, 0.38], ['MCD', 0.32, 0.62],
    ['EI', 0.68, 0.12], ['MP', 0.66, 0.5], ['ED', 0.68, 0.88],
    ['DC', 1, 0.5],
  ],
  '4-3-1-2': [
    ...BACK4,
    ['MI', 0.38, 0.2], ['MC', 0.3, 0.5], ['MD', 0.38, 0.8],
    ['MP', 0.66, 0.5],
    ['DLI', 1, 0.38], ['DLD', 1, 0.62],
  ],
  '4-2-2-2': [
    ...BACK4,
    ['MCI', 0.32, 0.38], ['MCD', 0.32, 0.62],
    ['MPI', 0.66, 0.2], ['MPD', 0.66, 0.8],
    ['DLI', 1, 0.38], ['DLD', 1, 0.62],
  ],
  '5-3-2': [
    ...BACK5,
    ['MI', 0.5, 0.28], ['MC', 0.44, 0.5], ['MD', 0.5, 0.72],
    ['DLI', 1, 0.38], ['DLD', 1, 0.62],
  ],
  '5-4-1': [
    ...BACK5,
    ['MI', 0.5, 0.13], ['MCI', 0.48, 0.38], ['MCD', 0.48, 0.62], ['MD', 0.5, 0.87],
    ['DC', 1, 0.5],
  ],
  '5-2-1-2': [
    ...BACK5,
    ['MCI', 0.4, 0.38], ['MCD', 0.4, 0.62],
    ['MP', 0.68, 0.5],
    ['DLI', 1, 0.38], ['DLD', 1, 0.62],
  ],
  '5-2-2-1': [
    ...BACK5,
    ['MCI', 0.4, 0.38], ['MCD', 0.4, 0.62],
    ['MPI', 0.7, 0.28], ['MPD', 0.7, 0.72],
    ['DC', 1, 0.5],
  ],
  '5-1-3-1': [
    ...BACK5,
    ['MC', 0.3, 0.5],
    ['MI', 0.62, 0.2], ['MP', 0.66, 0.5], ['MD', 0.62, 0.8],
    ['DC', 1, 0.5],
  ],
};

/**
 * Bandas de profundidad (x en metros) por fase.
 *  - salida:  propio saca desde su arco (izq.), rival presiona alto.
 *  - presion: propio presiona en campo rival, rival sale desde su arco (der.).
 *  - defensiva: bloque propio medio/bajo, rival en ataque posicional.
 *  - ofensiva: ataque posicional propio en campo rival, rival en bloque medio/bajo.
 */
const PHASE: Record<BoardKind, Record<Team, { gk: number; from: number; to: number }>> = {
  salida: {
    own: { gk: 3.5, from: 15, to: 62 },
    rival: { gk: 99, from: 64, to: 27 },
  },
  presion: {
    own: { gk: 20, from: 44, to: 84 },
    rival: { gk: 101.5, from: 89, to: 46 },
  },
  defensiva: {
    own: { gk: 4, from: 20, to: 50 },
    rival: { gk: 96, from: 62, to: 22 },
  },
  ofensiva: {
    own: { gk: 30, from: 50, to: 90 },
    rival: { gk: 101.5, from: 91, to: 60 },
  },
};

const ySpan = (w: number) => 6 + w * (FIELD_H - 12);

export function buildTeam(system: OwnSystem | RivalSystem, team: Team, board: BoardKind): Player[] {
  const slots = FORMATIONS[system];
  const p = PHASE[board][team];
  const mirror = (y: number) => (team === 'own' ? y : FIELD_H - y);
  const gk: Player = { id: `${team}-1`, team, num: 1, role: 'POR', x: p.gk, y: FIELD_H / 2 };
  return [
    gk,
    ...slots.map(([role, d, w], i) => ({
      id: `${team}-${i + 2}`,
      team,
      num: i + 2,
      role,
      x: +(p.from + d * (p.to - p.from)).toFixed(2),
      y: +mirror(ySpan(w)).toFixed(2),
    })),
  ];
}

/**
 * Separa fichas rivales que quedan encimadas sobre las propias (o entre sí):
 * el rival se desplaza al costado, como un marcador que toma referencia.
 */
function relax(players: Player[], minD = 4.6): Player[] {
  const ps = players.map((p) => ({ ...p }));
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.role === 'POR' || b.role === 'POR') continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= minD) continue;
        // si están casi en el mismo punto, separar en diagonal
        const ux = d < 0.01 ? 0.6 : dx / d, uy = d < 0.01 ? 0.8 : dy / d;
        const push = minD - d;
        if (a.team === b.team) {
          a.x -= (ux * push) / 2; a.y -= (uy * push) / 2;
          b.x += (ux * push) / 2; b.y += (uy * push) / 2;
        } else {
          const r = a.team === 'rival' ? a : b, sgn = r === a ? -1 : 1;
          r.x += sgn * ux * push; r.y += sgn * uy * push;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return ps.map((p) => ({
    ...p,
    x: +Math.min(FIELD_W - 1.5, Math.max(1.5, p.x)).toFixed(2),
    y: +Math.min(FIELD_H - 1.5, Math.max(1.5, p.y)).toFixed(2),
  }));
}

export const basePlayers = (own: OwnSystem, rival: RivalSystem, board: BoardKind) =>
  relax([...buildTeam(own, 'own', board), ...buildTeam(rival, 'rival', board)]);
