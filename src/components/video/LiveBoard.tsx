import { useMemo, useState } from 'react';
import type { Pt } from '../../lib/types';
import { mode, playersBetween, teamShape, type Line, type Shape, type TPlayer } from '../../lib/video/tactics';
import { STEP } from '../../lib/video/tracks';

export interface LivePos extends TPlayer { team: 'own' | 'rival'; stale?: boolean }

const COL = { own: '#00F0FF', rival: '#FF2A85' } as const;
const AMBER = '#FFB020';

interface Props {
  L: number;
  W: number;
  polylines: Pt[][];
  time: number;
  getPositions: (t: number, withStale?: boolean) => LivePos[];
}

type View = 'own' | 'rival' | 'both';

export function LiveBoard({ L, W, polylines, time, getPositions }: Props) {
  const [attack, setAttack] = useState<'auto' | 'right' | 'left'>('auto');
  const [view, setView] = useState<View>('own');
  const [showLines, setShowLines] = useState(true);
  const [showSpaces, setShowSpaces] = useState(true);
  const [sel, setSel] = useState<string[]>([]);

  const shown = getPositions(time, true);
  const pos = shown.filter((p) => !p.stale);
  const ghosts = shown.filter((p) => p.stale);
  const own = pos.filter((p) => p.team === 'own'), rival = pos.filter((p) => p.team === 'rival');
  const mean = (a: LivePos[]) => a.reduce((s, p) => s + p.x, 0) / a.length;
  const autoRight = own.length && rival.length ? mean(own) <= mean(rival) : true;
  const right = attack === 'auto' ? autoRight : attack === 'right';
  const depth = useMemo(() => ({
    own: (p: Pt) => (right ? p.x : L - p.x),
    rival: (p: Pt) => (right ? L - p.x : p.x),
  }), [right, L]);

  const shapes: Record<'own' | 'rival', Shape> = {
    own: teamShape(own, depth.own),
    rival: teamShape(rival, depth.rival),
  };

  // sistema estable: el más frecuente en el último segundo
  const stable = useMemo(() => {
    const out: Record<'own' | 'rival', string | null> = { own: null, rival: null };
    for (const team of ['own', 'rival'] as const) {
      const vals: (string | null)[] = [];
      for (let i = 0; i < 10; i++) {
        const ps = getPositions(Math.max(0, time - i * STEP)).filter((p) => p.team === team);
        vals.push(teamShape(ps, depth[team]).system);
      }
      out[team] = mode(vals);
    }
    return out;
  }, [Math.round(time / STEP), depth, getPositions]); // eslint-disable-line react-hooks/exhaustive-deps

  const teams: ('own' | 'rival')[] = view === 'both' ? ['own', 'rival'] : [view];

  // jugadores del otro equipo metidos entre líneas
  const between: Record<'own' | 'rival', { a: Line; b: Line; ps: TPlayer[] }[]> = { own: [], rival: [] };
  for (const team of ['own', 'rival'] as const) {
    const ls = shapes[team].lines;
    const others = team === 'own' ? rival : own;
    for (let i = 0; i + 1 < ls.length; i++) between[team].push({ a: ls[i], b: ls[i + 1], ps: playersBetween(ls[i], ls[i + 1], others, depth[team]) });
  }
  const flagged = new Set(teams.flatMap((t) => between[t].flatMap((x) => x.ps.map((p) => p.id))));

  const byId = new Map(pos.map((p) => [p.id, p]));
  const selPts = sel.map((id) => byId.get(id)).filter(Boolean) as LivePos[];
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="flex flex-col gap-3">
      {/* controles */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Seg value={view} onChange={setView} options={[['own', 'Propio'], ['rival', 'Rival'], ['both', 'Ambos']]} label="Equipo" />
        <Toggle on={showLines} onClick={() => setShowLines((v) => !v)}>Líneas</Toggle>
        <Toggle on={showSpaces} onClick={() => setShowSpaces((v) => !v)}>Entre líneas</Toggle>
        <label className="ml-auto flex items-center gap-1.5 text-[13px] text-zinc-400">
          Atacamos hacia
          <select id="attack-dir" value={attack} onChange={(e) => setAttack(e.target.value as typeof attack)}
            className="h-9 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
            <option value="auto">Automático ({autoRight ? 'derecha' : 'izquierda'})</option>
            <option value="right">Derecha →</option>
            <option value="left">← Izquierda</option>
          </select>
        </label>
      </div>

      {/* pizarra */}
      <svg viewBox={`-4 -5 ${L + 8} ${W + 13}`} className="w-full select-none rounded-xl bg-[#0B0B0E]" role="img" aria-label="Pizarra 2D sincronizada con el video">
        <rect x={0} y={0} width={L} height={W} fill="#141418" />
        {Array.from({ length: 8 }, (_, i) => i % 2 === 0 && (
          <rect key={i} x={(i * L) / 8} y={0} width={L / 8} height={W} fill="rgba(255,255,255,.02)" />
        ))}
        <g fill="none" stroke="rgba(250,250,250,.5)" strokeWidth={0.28}>
          {polylines.map((pl, i) => <polyline key={i} points={pl.map((p) => `${p.x},${p.y}`).join(' ')} />)}
        </g>
        <text x={L / 2} y={W + 6.4} textAnchor="middle" fontSize={2.2} fill="#00F0FF" fontFamily="Inter, sans-serif" fontWeight={600}>
          {right ? 'Ataque propio →' : '← Ataque propio'}
        </text>

        {teams.map((team) => {
          const sh = shapes[team], c = COL[team];
          return (
            <g key={team}>
              {showSpaces && sh.lines.slice(1).map((l, i) => {
                const a = sh.lines[i];
                const poly = [...a.players, ...[...l.players].reverse()];
                const ax = a.players.reduce((s, p) => s + p.x, 0) / a.players.length;
                const bx = l.players.reduce((s, p) => s + p.x, 0) / l.players.length;
                const crowd = between[team][i]?.ps.length ?? 0;
                const col = crowd ? AMBER : c;
                // etiqueta en el margen (propio arriba, rival abajo) para no tapar jugadores
                const top = team === 'own';
                const by = top ? -0.9 : W + 0.9, ty = top ? -2.1 : W + 3.3;
                return (
                  <g key={i}>
                    <polygon points={poly.map((p) => `${p.x},${p.y}`).join(' ')} fill={col} fillOpacity={crowd ? 0.16 : 0.1} stroke="none" />
                    <path d={`M${ax},${top ? by + 0.6 : by - 0.6} V${by} H${bx} V${top ? by + 0.6 : by - 0.6}`} fill="none" stroke={col} strokeWidth={0.3} />
                    <text x={(ax + bx) / 2} y={ty} textAnchor="middle" fontSize={1.9} fontWeight={700} fontFamily="JetBrains Mono, monospace"
                      fill={col} stroke="#09090B" strokeWidth={0.5} paintOrder="stroke">
                      {(l.depth - a.depth).toFixed(1)} m
                    </text>
                  </g>
                );
              })}
              {showLines && sh.lines.map((l, i) => l.players.length > 1 && (
                <polyline key={i} points={l.players.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={c} strokeWidth={0.4} strokeOpacity={0.9} strokeLinejoin="round" />
              ))}
            </g>
          );
        })}

        {/* distancias entre jugadores seleccionados */}
        {selPts.slice(1).map((b, i) => {
          const a = selPts[i];
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          return (
            <g key={a.id + b.id} pointerEvents="none">
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#FAFAFA" strokeWidth={0.35} strokeDasharray="1 0.6" />
              <text {...labelSpot(a, b, pos)} fontSize={2.1} fontWeight={700} fontFamily="JetBrains Mono, monospace"
                fill="#FAFAFA" stroke="#09090B" strokeWidth={0.55} paintOrder="stroke">{d.toFixed(1)} m</text>
            </g>
          );
        })}

        {/* jugadores perdidos: última posición conocida, atenuados */}
        {ghosts.map((p) => (
          <g key={p.id} transform={`translate(${p.x},${p.y})`} opacity={0.45} pointerEvents="none">
            <circle r={1.9} fill="none" stroke={p.team === 'own' ? COL.own : '#A1A1AA'} strokeWidth={0.35} strokeDasharray="0.8 0.5" />
            <text textAnchor="middle" dy="0.68" fontSize={1.8} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#FAFAFA">{p.num}</text>
          </g>
        ))}

        {/* jugadores */}
        {pos.map((p) => {
          const dim = view !== 'both' && p.team !== view;
          const isSel = sel.includes(p.id);
          return (
            <g key={p.id} transform={`translate(${p.x},${p.y})`} onClick={() => toggle(p.id)} className="cursor-pointer" opacity={dim ? 0.55 : 1}>
              <circle r={3} fill="transparent" />
              {flagged.has(p.id) && <circle r={3} fill="none" stroke={AMBER} strokeWidth={0.45} className="zone-pulse" />}
              {isSel && <circle r={2.9} fill="none" stroke="#FAFAFA" strokeWidth={0.5} />}
              <circle r={1.9} fill={p.team === 'own' ? '#FAFAFA' : '#27272A'} stroke={p.team === 'own' ? COL.own : '#A1A1AA'} strokeWidth={0.4} />
              <text textAnchor="middle" dy="0.68" fontSize={1.8} fontWeight={700} fontFamily="JetBrains Mono, monospace"
                fill={p.team === 'own' ? '#09090B' : '#FAFAFA'} style={{ pointerEvents: 'none' }}>{p.num}</text>
            </g>
          );
        })}
      </svg>
      <p className="text-[13px] text-zinc-500">
        Tocá jugadores en la pizarra para medir distancias entre ellos (en el orden en que los tocás).
        {sel.length > 0 && <button onClick={() => setSel([])} className="ml-2 font-medium text-magenta-neon hover:underline">Limpiar selección</button>}
      </p>

      {ghosts.length > 0 && (
        <p className="rounded-lg border border-[#FFB020]/50 px-3 py-2 text-[13px] text-[#FFB020]">
          {ghosts.length === 1 ? 'Hay 1 jugador perdido' : `Hay ${ghosts.length} jugadores perdidos`} (punteado{ghosts.length > 1 ? 's' : ''}: {ghosts.map((g) => '#' + g.num).join(', ')}).
          {' '}No cuenta{ghosts.length > 1 ? 'n' : ''} para el sistema. Para corregirlo: pausá, andá a <b>2 · Jugadores</b>, elegilo en la lista y tocá dónde está en el video; al darle Play se sigue solo.
        </p>
      )}

      {/* métricas */}
      <div className={'grid gap-3 ' + (teams.length > 1 ? 'sm:grid-cols-2' : '')}>
        {teams.map((team) => (
          <Metrics key={team} team={team} shape={shapes[team]} system={stable[team]} between={between[team]} />
        ))}
      </div>
      {selPts.length > 1 && (
        <div className="rounded-xl border border-steel bg-void/60 p-3">
          <h4 className="mb-2 text-[13px] font-semibold text-zinc-400">Distancias seleccionadas</h4>
          <ul className="flex flex-wrap gap-2">
            {selPts.slice(1).map((b, i) => {
              const a = selPts[i];
              return (
                <li key={a.id + b.id} className="rounded-lg border border-steel px-2.5 py-1 font-mono text-[13px] text-snow">
                  <span style={{ color: COL[a.team] }}>{a.num}</span> ↔ <span style={{ color: COL[b.team] }}>{b.num}</span>
                  <b className="ml-2">{Math.hypot(b.x - a.x, b.y - a.y).toFixed(1)} m</b>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Metrics({ team, shape, system, between }: { team: 'own' | 'rival'; shape: Shape; system: string | null; between: { a: Line; b: Line; ps: TPlayer[] }[] }) {
  const c = COL[team];
  const maxGap = Math.max(20, ...shape.gaps.map((g) => g.m));
  return (
    <div className="rounded-xl border border-steel bg-void/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-[13px] font-semibold text-zinc-400">{team === 'own' ? 'Equipo propio' : 'Rival'} · sistema actual</h4>
        <span className="text-[12px] text-zinc-500">{shape.outfield} de campo{shape.gk ? ' + arquero' : ''}</span>
      </div>
      <p className="font-mono text-4xl font-semibold leading-tight" style={{ color: c, textShadow: `0 0 18px ${c}55` }}>
        {system ?? '—'}
      </p>
      {!system && <p className="text-[13px] text-zinc-500">Se necesitan al menos 7 jugadores de campo seguidos.</p>}
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {[
          ['Largo', shape.length], ['Ancho', shape.width], ['Altura bloque', shape.blockHeight],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-lg border border-steel/70 px-2 py-1.5">
            <dt className="text-[12px] text-zinc-500">{k}</dt>
            <dd className="font-mono text-lg text-snow">{(v as number).toFixed(1)}<span className="text-[12px] text-zinc-500"> m</span></dd>
          </div>
        ))}
      </dl>
      {shape.gaps.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {shape.gaps.map((g, i) => {
            const inside = between[i]?.ps ?? [];
            return (
              <li key={i} className="text-[13px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-zinc-300">{g.from} ↔ {g.to}</span>
                  <span className="font-mono text-snow">{g.m.toFixed(1)} m</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-steel">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (g.m / maxGap) * 100)}%`, background: c }} />
                </div>
                {inside.length > 0 && (
                  <p className="mt-0.5 text-[12px]" style={{ color: AMBER }}>
                    {team === 'own'
                      ? `${inside.length} rival${inside.length > 1 ? 'es' : ''}`
                      : `${inside.length} jugador${inside.length > 1 ? 'es' : ''} propio${inside.length > 1 ? 's' : ''}`} entre estas líneas: {inside.map((p) => p.num).join(', ')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div className="inline-flex rounded-lg border border-steel bg-graphite/70 p-0.5" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={'h-8 rounded-md px-3 text-[13px] font-medium transition ' + (value === v ? 'bg-cyan-neon/10 text-cyan-neon' : 'text-zinc-400 hover:text-snow')}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on}
      className={'h-9 rounded-lg border px-2.5 text-[13px] font-medium transition ' + (on ? 'border-cyan-neon/60 text-cyan-neon' : 'border-steel text-zinc-400 hover:text-snow')}>
      {children}
    </button>
  );
}

/** Elige dónde escribir la distancia: el lugar libre más alejado de los jugadores. */
function labelSpot(a: { x: number; y: number }, b: { x: number; y: number }, pts: { x: number; y: number }[]) {
  type Spot = { x: number; y: number; textAnchor: 'start' | 'middle' | 'end' };
  const cands: Spot[] = [];
  for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const mx = a.x + (b.x - a.x) * f, my = a.y + (b.y - a.y) * f;
    cands.push({ x: mx + 1.4, y: my + 0.7, textAnchor: 'start' }, { x: mx - 1.4, y: my + 0.7, textAnchor: 'end' },
      { x: mx, y: my - 1.4, textAnchor: 'middle' }, { x: mx, y: my + 2.8, textAnchor: 'middle' });
  }
  // centro aproximado del texto (~6 m de ancho, 2 m de alto)
  const center = (c: Spot) => ({ x: c.textAnchor === 'start' ? c.x + 3 : c.textAnchor === 'end' ? c.x - 3 : c.x, y: c.y - 0.7 });
  const clear = (c: Spot) => {
    const k = center(c);
    return Math.min(...pts.map((p) => Math.max(Math.abs(p.x - k.x) - 3, 0) ** 2 + Math.max(Math.abs(p.y - k.y) - 1, 0) ** 2));
  };
  let best = cands[0], bs = -1;
  for (const c of cands) { const v = clear(c); if (v > bs + 0.5) { best = c; bs = v; } }
  return best;
}
