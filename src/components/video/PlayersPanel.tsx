import { useState } from 'react';
import { STEP, type TrackTeam, type TrackedPlayer } from '../../lib/video/tracks';
import { Icon } from '../Icon';

export interface TrackRun { k: number; k0: number; k1: number }

const fmt = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

const DURATIONS = [
  { v: 5, label: '5 s' },
  { v: 10, label: '10 s' },
  { v: 20, label: '20 s' },
  { v: 60, label: '1 min' },
  { v: 0, label: 'Hasta el final' },
];

interface Props {
  players: TrackedPlayer[];
  time: number;
  visibleIds: Set<string>;
  selectedId: string | null;
  placing: TrackTeam | null;
  run: TrackRun | null;
  duration: number;
  lastResult: string | null;
  onPlace: (t: TrackTeam | null) => void;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
  onClearFrom: (id: string) => void;
  onNum: (id: string, n: number) => void;
  onSize: (id: string, s: number) => void;
  onDuration: (v: number) => void;
  onTrack: () => void;
  onStop: () => void;
  autoTrack: boolean;
  onAutoTrack: (v: boolean) => void;
  onDeleteAll: () => void;
}

export function PlayersPanel(p: Props) {
  const [confirmAll, setConfirmAll] = useState(false);
  const sel = p.players.find((x) => x.id === p.selectedId);
  const teams: { team: TrackTeam; label: string }[] = [
    { team: 'own', label: 'Equipo propio' },
    { team: 'rival', label: 'Rival' },
  ];
  const visible = p.players.filter((x) => p.visibleIds.has(x.id)).length;
  const pct = p.run ? Math.round(((p.run.k - p.run.k0) / Math.max(1, p.run.k1 - p.run.k0)) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* marcar */}
      <div className="flex flex-wrap gap-2">
        {teams.map(({ team, label }) => (
          <button key={team} disabled={!!p.run}
            onClick={() => p.onPlace(p.placing === team ? null : team)}
            className={'flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition disabled:opacity-40 ' +
              (p.placing === team
                ? team === 'own' ? 'border-cyan-neon bg-cyan-neon/10 text-cyan-neon shadow-neon' : 'border-magenta-neon bg-magenta-neon/10 text-magenta-neon shadow-magenta'
                : 'border-steel bg-graphite/70 text-zinc-300 hover:text-snow')}>
            <span className={'h-3 w-3 rounded-full border-2 ' + (team === 'own' ? 'border-cyan-neon bg-snow' : 'border-magenta-neon bg-steel')} />
            {p.placing === team ? 'Terminar de marcar' : `+ ${label}`}
          </button>
        ))}
      </div>

      {/* seguir */}
      <div className="rounded-xl border border-steel bg-void/60 p-3">
        {p.run ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-snow">Siguiendo jugadores… <span className="font-mono text-cyan-neon">{fmt(p.run.k * STEP)}</span></span>
              <span className="font-mono text-zinc-400">{pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-steel">
              <div className="h-full bg-cyan-neon shadow-[0_0_10px_#00F0FF]" style={{ width: `${pct}%` }} />
            </div>
            <button onClick={p.onStop} className="btn-ghost self-start"><Icon name="close" />Detener</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <button onClick={p.onTrack} disabled={!visible} className="btn-primary disabled:opacity-40">
              Seguir jugadores desde {fmt(p.time)}
            </button>
            <label className="flex flex-col gap-1 text-[13px] text-zinc-400">
              Durante
              <select id="track-duration" value={p.duration} onChange={(e) => p.onDuration(+e.target.value)}
                className="h-10 rounded-lg border border-steel bg-graphite px-2 text-base text-snow">
                {DURATIONS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
              </select>
            </label>
            <p className="w-full text-[13px] text-zinc-500">
              {visible
                ? `Se siguen los ${visible} jugadores que tienen posición en este momento.`
                : 'Marcá jugadores en este momento del video para poder seguirlos.'}
            </p>
            <label className="flex w-full items-center gap-2 text-[13px] text-zinc-300">
              <input id="auto-track" type="checkbox" checked={p.autoTrack} onChange={(e) => p.onAutoTrack(e.target.checked)}
                className="h-4 w-4 accent-[#00F0FF]" />
              Seguir automáticamente al darle Play
            </label>
            {p.lastResult && <p className="w-full text-[13px] text-lime-neon">{p.lastResult}</p>}
          </div>
        )}
      </div>

      {/* jugador seleccionado */}
      {sel && (
        <div className="flex flex-col gap-2 rounded-xl border border-magenta-neon/50 bg-magenta-neon/[.05] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-snow">{sel.team === 'own' ? 'Propio' : 'Rival'}</span>
            <label className="flex items-center gap-1.5 text-[13px] text-zinc-400">
              N.º
              <input id="player-num" type="number" min={1} max={99} value={sel.num}
                onChange={(e) => +e.target.value > 0 && p.onNum(sel.id, Math.min(99, +e.target.value))}
                className="h-9 w-16 rounded-lg border border-steel bg-graphite px-2 text-base text-snow" />
            </label>
            <label className="flex flex-1 items-center gap-2 text-[13px] text-zinc-400">
              Caja
              <input id="player-size" type="range" min={0.6} max={1.8} step={0.1} value={sel.size}
                onChange={(e) => p.onSize(sel.id, +e.target.value)} className="flex-1 accent-[#FF2A85]" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => p.onClearFrom(sel.id)} className="btn-ghost h-9 text-[13px]">Borrar su recorrido desde {fmt(p.time)}</button>
            <button onClick={() => p.onDelete(sel.id)} className="btn-ghost h-9 text-[13px] hover:!text-magenta-neon"><Icon name="trash" />Eliminar jugador</button>
          </div>
        </div>
      )}

      {/* listas */}
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map(({ team, label }) => {
          const list = p.players.filter((x) => x.team === team).sort((a, b) => a.num - b.num);
          return (
            <div key={team} className="min-w-0">
              <h4 className="mb-1.5 text-[13px] font-semibold text-zinc-400">{label} · {list.length}</h4>
              {!list.length && <p className="text-[13px] text-zinc-600">Sin jugadores marcados.</p>}
              <ul className="flex flex-col gap-1">
                {list.map((x) => {
                  const here = p.visibleIds.has(x.id);
                  const lost = x.lostAt !== undefined && x.lostAt * STEP <= p.time + 1e-6 && !here;
                  return (
                    <li key={x.id}>
                      <button onClick={() => p.onSelect(p.selectedId === x.id ? null : x.id)}
                        className={'flex h-9 w-full items-center gap-2 rounded-lg border px-2 text-left text-[13px] transition ' +
                          (p.selectedId === x.id ? 'border-magenta-neon/70 bg-magenta-neon/10' : 'border-steel hover:border-zinc-500')}>
                        <span className={'grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold ' +
                          (team === 'own' ? 'border-2 border-cyan-neon bg-snow text-void' : 'border-2 border-magenta-neon bg-steel text-snow')}>{x.num}</span>
                        <span className={'truncate ' + (lost ? 'text-[#FFB020]' : here ? 'text-zinc-300' : 'text-zinc-600')}>
                          {lost ? `Perdido en ${fmt(x.lostAt! * STEP)}` : here ? 'En pantalla' : 'Sin posición aquí'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {p.players.length > 0 && !confirmAll && (
        <button onClick={() => setConfirmAll(true)} disabled={!!p.run} className="self-start text-[13px] text-zinc-500 hover:text-magenta-neon disabled:opacity-40">
          Eliminar todos los jugadores de este video
        </button>
      )}
      {confirmAll && (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-magenta-neon">¿Eliminar los {p.players.length} jugadores y sus recorridos?</span>
          <button onClick={() => { p.onDeleteAll(); setConfirmAll(false); }} className="btn-ghost h-9 text-[13px] !text-magenta-neon">Sí, eliminar</button>
          <button onClick={() => setConfirmAll(false)} className="btn-ghost h-9 text-[13px]">Cancelar</button>
        </div>
      )}
    </div>
  );
}
