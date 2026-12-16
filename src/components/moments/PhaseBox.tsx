import { useEffect, useRef, useState } from 'react';
import type { Pt, VideoEvent } from '../../lib/types';
import { FIELD_H, FIELD_W } from '../../lib/formations';
import { fmtTime, parseTime, type PhaseInfo } from '../../lib/moments';
import { Pitch } from '../Pitch';
import { Icon } from '../Icon';

interface Draft extends Pt {
  id: string | null;      // null = acción nueva
  time: string;           // texto editable "mm:ss.d"
  note: string;
}

interface Props {
  phase: PhaseInfo;
  index: number;
  events: VideoEvent[];               // de esta fase, ordenadas por tiempo
  activeId: string | null;            // acción que se está mostrando en el video
  hasVideo: boolean;
  grabTime: () => number | null;      // pausa el video y devuelve su tiempo actual
  onSave: (e: { id: string | null; x: number; y: number; t: number; note: string }) => void;
  onDelete: (id: string) => void;
  onJump: (e: VideoEvent) => void;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Una caja de fase: cancha 2D donde se marcan acciones + formulario + lista. */
export function PhaseBox({ phase, index, events, activeId, hasVideo, grabTime, onSave, onDelete, onJump }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const uid = `ph-${phase.id}`;
  const col = phase.color;

  const numOf = new Map(events.map((e, i) => [e.id, i + 1]));
  const parsed = draft ? parseTime(draft.time) : null;

  useEffect(() => { if (draft) noteRef.current?.focus({ preventScroll: true }); }, [draft?.id, !!draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const toPitch = (e: React.MouseEvent): Pt | null => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: r1(Math.min(FIELD_W, Math.max(0, p.x))), y: r1(Math.min(FIELD_H, Math.max(0, p.y))) };
  };

  const onPitchClick = (e: React.MouseEvent) => {
    const p = toPitch(e);
    if (!p) return;
    setConfirmDel(null);
    if (draft) { setDraft({ ...draft, ...p }); return; }       // con el formulario abierto, el clic mueve el punto
    const t = grabTime();
    setDraft({ id: null, ...p, time: fmtTime(t ?? 0, true), note: '' });
  };

  const edit = (ev: VideoEvent) => {
    setConfirmDel(null);
    setDraft({ id: ev.id, x: ev.x, y: ev.y, time: fmtTime(ev.t, true), note: ev.note });
  };

  const save = () => {
    if (!draft || parsed === null) return;
    onSave({ id: draft.id, x: draft.x, y: draft.y, t: parsed, note: draft.note.trim() });
    setDraft(null);
  };

  const editingNum = draft?.id ? numOf.get(draft.id) : events.length + 1;

  return (
    <section className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-4" aria-labelledby={`${uid}-title`}>
      <header className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border font-mono text-sm font-semibold"
          style={{ borderColor: col, color: col, boxShadow: `0 0 12px ${col}40` }}>{index}</span>
        <div className="min-w-0">
          <h3 id={`${uid}-title`} className="font-display text-lg font-semibold leading-tight text-snow">{phase.title}</h3>
          <p className="text-[13px] text-zinc-400">{phase.subtitle}</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full border border-steel px-2.5 py-0.5 font-mono text-[12px] text-zinc-300">
          {events.length} {events.length === 1 ? 'acción' : 'acciones'}
        </span>
      </header>

      {/* cancha */}
      <svg
        ref={svg}
        viewBox={`-4 -4 ${FIELD_W + 8} ${FIELD_H + 12}`}
        className="w-full cursor-crosshair select-none rounded-xl"
        onClick={onPitchClick}
        role="img"
        aria-label={`Cancha de ${phase.title}: tocá para marcar una acción`}
      >
        <Pitch zones={{}} showLabels={false} uid={uid} />
        <text x={FIELD_W / 2} y={FIELD_H + 6.2} textAnchor="middle" fontSize={3} fill="rgba(250,250,250,.55)" fontFamily="Inter, sans-serif" fontWeight={600}>
          Ataque propio →
        </text>

        {events.map((ev) => {
          const n = numOf.get(ev.id)!;
          const active = ev.id === activeId;
          const editing = ev.id === draft?.id;
          const p = editing ? draft! : ev;
          return (
            <g key={ev.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer"
              onClick={(e) => { e.stopPropagation(); if (draft) { onPitchClick(e); return; } onJump(ev); }}
              role="button" aria-label={`Acción ${n}, ${fmtTime(ev.t)}: ${ev.note || 'sin nota'}`}>
              <title>{`#${n} · ${fmtTime(ev.t)}${ev.note ? ' — ' + ev.note : ''}`}</title>
              <circle r={4.5} fill="transparent" />
              {active && <circle r={4.2} fill="none" stroke="#FAFAFA" strokeWidth={0.5} className="zone-pulse" />}
              {editing && <circle r={4.2} fill="none" stroke="#FAFAFA" strokeWidth={0.4} strokeDasharray="1 0.6" />}
              <circle r={2.9} fill={col} stroke="#09090B" strokeWidth={0.45} style={{ filter: `drop-shadow(0 0 1.2px ${col})` }} />
              <text textAnchor="middle" dy="1.02" fontSize={2.9} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#09090B" style={{ pointerEvents: 'none' }}>{n}</text>
            </g>
          );
        })}

        {draft && !draft.id && (
          <g transform={`translate(${draft.x},${draft.y})`} pointerEvents="none">
            <circle r={4.2} fill="none" stroke="#FAFAFA" strokeWidth={0.4} strokeDasharray="1 0.6" />
            <circle r={2.9} fill={col} fillOpacity={0.55} stroke="#FAFAFA" strokeWidth={0.4} />
            <text textAnchor="middle" dy="1.02" fontSize={2.9} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#09090B">{editingNum}</text>
          </g>
        )}
      </svg>

      {/* formulario */}
      {draft ? (
        <form
          onSubmit={(e) => { e.preventDefault(); save(); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); }}
          className="flex flex-col gap-3 rounded-xl border bg-void/70 p-3"
          style={{ borderColor: `${col}80` }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-display font-semibold text-snow">
              {draft.id ? 'Editar' : 'Nueva'} acción <span className="font-mono" style={{ color: col }}>#{editingNum}</span>
            </p>
            <p className="text-[12px] text-zinc-500">Tocá la cancha para mover el punto</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-[13px] text-zinc-400">
              Minuto y segundo
              <input
                value={draft.time}
                onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                inputMode="decimal"
                aria-invalid={parsed === null}
                className={'h-10 w-32 rounded-lg border bg-graphite px-2.5 font-mono text-base text-snow ' + (parsed === null ? 'border-magenta-neon' : 'border-steel')}
                placeholder="12:34"
              />
            </label>
            <button type="button" disabled={!hasVideo} className="btn-ghost disabled:opacity-40"
              onClick={() => { const t = grabTime(); if (t !== null) setDraft({ ...draft, time: fmtTime(t, true) }); }}
              title="Poner el tiempo en que está pausado el video">
              <Icon name="clock" />Tiempo del video
            </button>
            {parsed === null && <p className="w-full text-[12px] text-magenta-neon">Escribilo como minutos:segundos, por ejemplo 12:34</p>}
          </div>
          <label className="flex flex-col gap-1 text-[13px] text-zinc-400">
            Nota táctica
            <textarea
              ref={noteRef}
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } }}
              rows={3}
              placeholder="¿Qué pasó en esta acción?"
              className="resize-y rounded-lg border border-steel bg-graphite px-3 py-2 text-base text-snow placeholder:text-zinc-600"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={parsed === null} className="btn-primary disabled:opacity-40"><Icon name="check" />Guardar</button>
            <button type="button" onClick={() => setDraft(null)} className="btn-ghost">Cancelar</button>
            {draft.id && (
              <button type="button" onClick={() => { onDelete(draft.id!); setDraft(null); }}
                className="btn-ghost ml-auto hover:!border-magenta-neon/70 hover:!text-magenta-neon"><Icon name="trash" />Eliminar</button>
            )}
          </div>
        </form>
      ) : (
        <p className="text-[13px] text-zinc-500">
          {hasVideo
            ? 'Pausá el video en la jugada y tocá la cancha donde ocurrió. Tocá un punto para ver esa jugada.'
            : 'Tocá la cancha para marcar una acción. Abrí el video para tomar el tiempo automáticamente y ver las jugadas.'}
        </p>
      )}

      {/* lista */}
      {events.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {events.map((ev) => {
            const n = numOf.get(ev.id)!;
            const active = ev.id === activeId;
            return (
              <li key={ev.id}
                className={'group flex items-start gap-2 rounded-lg border px-2 py-1.5 transition ' +
                  (active ? 'bg-snow/[.04]' : 'border-steel hover:border-zinc-500')}
                style={active ? { borderColor: col } : undefined}>
                <button onClick={() => onJump(ev)} className="flex min-w-0 flex-1 items-start gap-2.5 text-left" title="Ver esta jugada en el video">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold text-void" style={{ background: col }}>{n}</span>
                  <span className="mt-0.5 shrink-0 font-mono text-[13px] font-semibold text-snow">{fmtTime(ev.t)}</span>
                  <span className={'min-w-0 whitespace-pre-line break-words text-sm ' + (ev.note ? 'text-zinc-300' : 'italic text-zinc-500')}>
                    {ev.note || 'Sin nota'}
                  </span>
                </button>
                {confirmDel === ev.id ? (
                  <span className="flex shrink-0 items-center gap-1 text-[13px]">
                    <button onClick={() => { onDelete(ev.id); setConfirmDel(null); }} className="rounded px-1.5 py-1 font-semibold text-magenta-neon hover:bg-magenta-neon/10">Eliminar</button>
                    <button onClick={() => setConfirmDel(null)} className="rounded px-1.5 py-1 text-zinc-400 hover:text-snow">No</button>
                  </span>
                ) : (
                  <span className="flex shrink-0 gap-0.5">
                    <button onClick={() => edit(ev)} className="grid h-8 w-8 place-items-center rounded-md text-zinc-400 hover:bg-steel hover:text-snow" title="Editar" aria-label={`Editar acción ${n}`}>
                      <Icon name="pencil" className="h-4 w-4" />
                    </button>
                    <button onClick={() => setConfirmDel(ev.id)} className="grid h-8 w-8 place-items-center rounded-md text-zinc-400 hover:bg-steel hover:text-magenta-neon" title="Eliminar" aria-label={`Eliminar acción ${n}`}>
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
