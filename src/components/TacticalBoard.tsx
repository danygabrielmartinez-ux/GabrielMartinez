import { useEffect, useId, useRef, useState } from 'react';
import type { SetPieceKind } from '../lib/setPieces';
import type { BoardContent, BoardKind, BoardState, Player, Pt, Stroke, StrokeKind, TextLabel, ZoneColor } from '../lib/types';
import { FIELD_H, FIELD_W } from '../lib/formations';
import { COLORS, STROKES, clampPt, controlFromMid, curveMid, defaultCurve, dist, strokePath, uid, zoneAt } from '../lib/geometry';
import { Pitch } from './Pitch';
import { Icon } from './Icon';
import { NotesPanel } from './NotesPanel';

export interface History { past: BoardContent[]; future: BoardContent[] }

type Tool = 'move' | 'arrow' | 'line' | 'zone' | 'text' | 'erase';

type Drag =
  | { t: 'player'; id: string; off: Pt; start: BoardContent }
  | { t: 'text'; id: string; off: Pt; start: BoardContent }
  | { t: 'handle'; id: string; h: 'a' | 'b' | 'm'; start: BoardContent }
  | { t: 'draw'; a: Pt; b: Pt };

const ARROWS: StrokeKind[] = ['pase', 'conduccion', 'desmarque', 'salto'];
const LINES: StrokeKind[] = ['cobertura', 'basculacion', 'sombra'];
const ZONE_OPTS: { c: ZoneColor; label: string }[] = [
  { c: 'cyan', label: 'Objetivo' },
  { c: 'lime', label: 'Superioridad' },
  { c: 'magenta', label: 'Trampa de presión' },
];
const TEXT_OPTS: (ZoneColor | 'white')[] = ['white', 'cyan', 'lime', 'magenta'];

const content = (b: BoardState): BoardContent => ({ players: b.players, strokes: b.strokes, zones: b.zones, texts: b.texts });

interface Props {
  kind: BoardKind | SetPieceKind;
  index: number;
  title: string;
  subtitle: string;
  value: BoardState;
  base: Player[];
  history: History;
  onChange: (next: BoardState) => void;
  notePresets: string[];
}

export function TacticalBoard({ kind, index, title, subtitle, value, base, history, onChange, notePresets }: Props) {
  const rid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pendingText = useRef<Pt | null>(null);
  const [, tick] = useState(0);
  const [tool, setTool] = useState<Tool>(kind === 'salida' ? 'move' : kind === 'defensiva' ? 'line' : 'arrow');
  const [arrowKind, setArrowKind] = useState<StrokeKind>(kind === 'presion' ? 'salto' : kind === 'ofensiva' ? 'desmarque' : 'pase');
  const [lineKind, setLineKind] = useState<StrokeKind>(kind === 'presion' ? 'sombra' : kind === 'defensiva' ? 'basculacion' : 'cobertura');
  const [curved, setCurved] = useState(false);
  const [zoneColor, setZoneColor] = useState<ZoneColor>(kind === 'presion' || kind === 'defensiva' ? 'magenta' : 'cyan');
  const [textColor, setTextColor] = useState<ZoneColor | 'white'>('white');
  const [labels, setLabels] = useState(true);
  const [roles, setRoles] = useState(false);
  const [full, setFull] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null);
  const [editing, setEditing] = useState<{ id?: string; x: number; y: number; text: string } | null>(null);

  const valueRef = useRef(value);
  valueRef.current = value;

  // ── historial ──────────────────────────────────────────────
  const commit = (next: Partial<BoardContent>, from: BoardContent = content(valueRef.current)) => {
    history.past.push(from);
    if (history.past.length > 120) history.past.shift();
    history.future.length = 0;
    onChange({ ...valueRef.current, ...next });
    tick((n) => n + 1);
  };
  const live = (next: Partial<BoardContent>) => onChange({ ...valueRef.current, ...next });
  const undo = () => {
    const prev = history.past.pop();
    if (!prev) return;
    history.future.push(content(valueRef.current));
    onChange({ ...valueRef.current, ...prev });
    setSel(null);
    tick((n) => n + 1);
  };
  const redo = () => {
    const nxt = history.future.pop();
    if (!nxt) return;
    history.past.push(content(valueRef.current));
    onChange({ ...valueRef.current, ...nxt });
    setSel(null);
    tick((n) => n + 1);
  };

  // ── coordenadas ────────────────────────────────────────────
  const toField = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  };

  const capture = (e: React.PointerEvent) => {
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* noop */ }
  };

  // ── eventos de la cancha ───────────────────────────────────
  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = clampPt(toField(e));
    setSel(null);
    if (tool === 'arrow' || tool === 'line') {
      drag.current = { t: 'draw', a: p, b: p };
      setDraft({ a: p, b: p });
      capture(e);
    } else if (tool === 'zone') {
      const z = zoneAt(p);
      const zones = { ...value.zones };
      if (zones[z] === zoneColor) delete zones[z];
      else zones[z] = zoneColor;
      commit({ zones });
    } else if (tool === 'text') {
      // se abre en pointerup para que el foco del clic no cierre el editor
      pendingText.current = p;
    }
  };

  const onPlayerDown = (e: React.PointerEvent, pl: Player) => {
    if (tool !== 'move') return; // burbujea a la cancha
    e.stopPropagation();
    const p = toField(e);
    drag.current = { t: 'player', id: pl.id, off: { x: pl.x - p.x, y: pl.y - p.y }, start: content(value) };
    capture(e);
  };

  const onStrokeDown = (e: React.PointerEvent, s: Stroke) => {
    if (tool === 'erase') {
      e.stopPropagation();
      commit({ strokes: value.strokes.filter((x) => x.id !== s.id) });
      return;
    }
    if (tool !== 'move') return; // burbujea a la cancha
    e.stopPropagation();
    setSel(s.id);
  };

  const onHandleDown = (e: React.PointerEvent, s: Stroke, h: 'a' | 'b' | 'm') => {
    e.stopPropagation();
    drag.current = { t: 'handle', id: s.id, h, start: content(value) };
    capture(e);
  };

  const onTextDown = (e: React.PointerEvent, t: TextLabel) => {
    if (tool === 'erase') {
      e.stopPropagation();
      commit({ texts: value.texts.filter((x) => x.id !== t.id) });
      return;
    }
    if (tool !== 'move') return; // burbujea a la cancha
    e.stopPropagation();
    setSel(t.id);
    const p = toField(e);
    drag.current = { t: 'text', id: t.id, off: { x: t.x - p.x, y: t.y - p.y }, start: content(value) };
    capture(e);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toField(e);
    const v = valueRef.current;
    if (d.t === 'draw') {
      d.b = clampPt(p);
      setDraft({ a: d.a, b: d.b });
    } else if (d.t === 'player') {
      const q = clampPt({ x: p.x + d.off.x, y: p.y + d.off.y });
      live({ players: v.players.map((pl) => (pl.id === d.id ? { ...pl, x: +q.x.toFixed(2), y: +q.y.toFixed(2) } : pl)) });
    } else if (d.t === 'text') {
      const q = clampPt({ x: p.x + d.off.x, y: p.y + d.off.y });
      live({ texts: v.texts.map((t) => (t.id === d.id ? { ...t, x: q.x, y: q.y } : t)) });
    } else if (d.t === 'handle') {
      const q = clampPt(p);
      live({
        strokes: v.strokes.map((s) => {
          if (s.id !== d.id) return s;
          if (d.h === 'm') return { ...s, c: controlFromMid(s.a, s.b, q) };
          // al mover un extremo, la curva acompaña manteniendo su forma relativa
          const ns = { ...s, [d.h]: q };
          if (s.c) {
            const oldMid = curveMid(s.a, s.b, s.c);
            const shift = { x: (q.x - s[d.h].x) / 2, y: (q.y - s[d.h].y) / 2 };
            ns.c = controlFromMid(ns.a, ns.b, { x: oldMid.x + shift.x, y: oldMid.y + shift.y });
          }
          return ns;
        }),
      });
    }
  };

  const onUp = () => {
    if (pendingText.current) {
      const p = pendingText.current;
      pendingText.current = null;
      setEditing({ x: p.x, y: p.y, text: '' });
      return;
    }
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.t === 'draw') {
      setDraft(null);
      if (dist(d.a, d.b) < 1.5) return;
      const k = tool === 'line' ? lineKind : arrowKind;
      const s: Stroke = { id: uid(), kind: k, a: d.a, b: d.b, ...(curved ? { c: defaultCurve(d.a, d.b) } : {}) };
      commit({ strokes: [...valueRef.current.strokes, s] });
      setSel(s.id);
    } else {
      const now = content(valueRef.current);
      if (JSON.stringify(now) !== JSON.stringify(d.start)) commit({}, d.start);
    }
  };

  // ── texto ──────────────────────────────────────────────────
  const editRef = useRef(editing);
  editRef.current = editing;
  const saveText = () => {
    const editing = editRef.current;
    if (!editing) return;
    editRef.current = null;
    const txt = editing.text.trim().slice(0, 40);
    if (editing.id) {
      commit({ texts: txt ? value.texts.map((t) => (t.id === editing.id ? { ...t, text: txt } : t)) : value.texts.filter((t) => t.id !== editing.id) });
    } else if (txt) {
      commit({ texts: [...value.texts, { id: uid(), text: txt, x: editing.x, y: editing.y, color: textColor }] });
    }
    setEditing(null);
  };

  // ── acciones ───────────────────────────────────────────────
  const delSel = () => {
    if (!sel) return;
    commit({ strokes: value.strokes.filter((s) => s.id !== sel), texts: value.texts.filter((t) => t.id !== sel) });
    setSel(null);
  };
  const clearDrawings = () => {
    if (!value.strokes.length && !value.texts.length && !Object.keys(value.zones).length) return;
    commit({ strokes: [], texts: [], zones: {} });
    setSel(null);
  };
  const resetFormation = () => commit({ players: base });
  const toggleCurve = () => {
    const s = value.strokes.find((x) => x.id === sel);
    if (s && tool === 'move') {
      commit({ strokes: value.strokes.map((x) => (x.id === sel ? (x.c ? { ...x, c: undefined } : { ...x, c: defaultCurve(x.a, x.b) }) : x)) });
    } else setCurved((c) => !c);
  };
  const toggleFull = async () => {
    const next = !full;
    setFull(next);
    try {
      if (next && wrapRef.current?.requestFullscreen) await wrapRef.current.requestFullscreen();
      else if (!next && document.fullscreenElement) await document.exitFullscreen();
    } catch { /* el modo CSS ya cubre la pantalla */ }
  };
  useEffect(() => {
    const h = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); delSel(); }
    else if (e.key === 'Escape') { if (full) toggleFull(); setSel(null); }
  };

  const selStroke = value.strokes.find((s) => s.id === sel);
  const kindNow = tool === 'line' ? lineKind : arrowKind;
  const curveActive = tool === 'move' && selStroke ? !!selStroke.c : curved;

  // ── render ─────────────────────────────────────────────────
  const marker = (color: string) => `${rid}-m-${color.slice(1)}`;

  return (
    <section
      ref={wrapRef}
      tabIndex={-1}
      onKeyDown={onKey}
      className={
        'board glass flex flex-col gap-3 rounded-2xl p-3 outline-none sm:p-4 ' +
        (full ? 'fixed inset-0 z-50 overflow-auto rounded-none bg-void' : '')
      }
      aria-label={title}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-sm font-semibold text-cyan-neon">P{index}</span>
          <div>
            <h3 className="font-display text-lg font-semibold leading-tight text-snow sm:text-xl">{title}</h3>
            <p className="text-[13px] text-zinc-400">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <IconBtn icon="undo" label="Deshacer (Ctrl+Z)" onClick={undo} disabled={!history.past.length} />
          <IconBtn icon="redo" label="Rehacer (Ctrl+Shift+Z)" onClick={redo} disabled={!history.future.length} />
          <IconBtn icon={full ? 'shrink' : 'expand'} label={full ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={toggleFull} />
        </div>
      </header>

      {/* herramientas */}
      <div className="flex flex-wrap items-center gap-1.5">
        <ToolBtn icon="move" label="Mover" active={tool === 'move'} onClick={() => setTool('move')} />
        <ToolBtn icon="arrow" label="Flecha" active={tool === 'arrow'} onClick={() => setTool('arrow')} />
        <ToolBtn icon="line" label="Línea" active={tool === 'line'} onClick={() => setTool('line')} />
        <ToolBtn icon="zone" label="Zona" active={tool === 'zone'} onClick={() => setTool('zone')} />
        <ToolBtn icon="text" label="Texto" active={tool === 'text'} onClick={() => setTool('text')} />
        <ToolBtn icon="erase" label="Borrar" active={tool === 'erase'} onClick={() => setTool('erase')} danger />
        <span className="mx-1 hidden h-6 w-px bg-steel sm:block" />
        <ToolBtn icon="curve" label="Curva" active={curveActive} onClick={toggleCurve} />
      </div>

      {/* opciones contextuales */}
      <div className="flex min-h-[36px] flex-wrap items-center gap-1.5">
        {(tool === 'arrow' || tool === 'line') &&
          (tool === 'arrow' ? ARROWS : LINES).map((k) => (
            <Chip key={k} active={kindNow === k} onClick={() => (tool === 'arrow' ? setArrowKind(k) : setLineKind(k))} color={STROKES[k].color}>
              <StrokeSwatch k={k} />
              {STROKES[k].label}
            </Chip>
          ))}
        {tool === 'zone' &&
          ZONE_OPTS.map((o) => (
            <Chip key={o.c} active={zoneColor === o.c} onClick={() => setZoneColor(o.c)} color={COLORS[o.c]}>
              <span className="h-3 w-3 rounded-sm border" style={{ borderColor: COLORS[o.c], background: COLORS[o.c] + '33' }} />
              {o.label}
            </Chip>
          ))}
        {tool === 'text' && (
          <>
            {TEXT_OPTS.map((c) => (
              <Chip key={c} active={textColor === c} onClick={() => setTextColor(c)} color={COLORS[c]}>
                <span className="h-3 w-3 rounded-full" style={{ background: COLORS[c] }} />
                {c === 'white' ? 'Blanco' : c === 'cyan' ? 'Cian' : c === 'lime' ? 'Verde' : 'Magenta'}
              </Chip>
            ))}
            <span className="text-[13px] text-zinc-400">Tocá la cancha para escribir</span>
          </>
        )}
        {tool === 'move' && (
          <span className="text-[13px] text-zinc-400">
            {sel ? 'Arrastrá los puntos para ajustar el trazo · ' : 'Arrastrá fichas y textos · tocá un trazo para editarlo · doble clic en un texto para cambiarlo'}
            {sel && (
              <button onClick={delSel} className="font-medium text-magenta-neon hover:underline">eliminar selección</button>
            )}
          </span>
        )}
        {tool === 'erase' && <span className="text-[13px] text-zinc-400">Tocá un trazo o un texto para borrarlo</span>}
      </div>

      {/* cancha */}
      <div className={'relative mx-auto w-full ' + (full ? 'full-pitch' : '')}>
        <div className="relative w-full" style={{ aspectRatio: `${FIELD_W + 6} / ${FIELD_H + 6}` }}>
          <svg
            ref={svgRef}
            viewBox={`-3 -3 ${FIELD_W + 6} ${FIELD_H + 6}`}
            className={'pitch absolute inset-0 h-full w-full select-none rounded-xl ' + `tool-${tool}`}
            onPointerDown={onBgDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <defs>
              {Object.values(COLORS).map((c) => (
                <marker key={c} id={marker(c)} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                  <path d="M0,0 L10,5 L0,10 z" fill={c} />
                </marker>
              ))}
              <filter id={`${rid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="0.6" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            <Pitch zones={value.zones} showLabels={labels} uid={rid} />

            {/* trazos */}
            {value.strokes.map((s) => {
              const st = STROKES[s.kind];
              const d = strokePath(s.a, s.b, s.c);
              const isSel = s.id === sel;
              return (
                <g key={s.id} onPointerDown={(e) => onStrokeDown(e, s)} className="stroke-g">
                  <path d={d} stroke="transparent" strokeWidth={2.4} fill="none" />
                  <path d={d} fill="none" stroke={st.color} strokeWidth={st.width} strokeDasharray={st.dash} strokeLinecap="round"
                    markerEnd={st.arrow ? `url(#${marker(st.color)})` : undefined}
                    filter={isSel ? `url(#${rid}-glow)` : undefined} opacity={isSel ? 1 : 0.92} />
                </g>
              );
            })}

            {draft && (
              <path d={strokePath(draft.a, draft.b, curved ? defaultCurve(draft.a, draft.b) : undefined)} fill="none"
                stroke={STROKES[kindNow].color} strokeWidth={STROKES[kindNow].width} strokeDasharray={STROKES[kindNow].dash ?? '1 0.6'}
                strokeLinecap="round" markerEnd={STROKES[kindNow].arrow ? `url(#${marker(STROKES[kindNow].color)})` : undefined} opacity={0.75} />
            )}

            {/* fichas */}
            {value.players.map((pl) => (
              <g key={pl.id} transform={`translate(${pl.x},${pl.y})`} onPointerDown={(e) => onPlayerDown(e, pl)} className={'chip ' + pl.team}>
                <circle r={3} fill="transparent" />
                {pl.team === 'own' ? (
                  <>
                    <circle r={2.25} fill="none" stroke={COLORS.cyan} strokeWidth={0.9} opacity={0.18} />
                    <circle r={1.95} fill="#FAFAFA" stroke={COLORS.cyan} strokeWidth={0.42} />
                  </>
                ) : (
                  <circle r={1.95} fill="#27272A" stroke="#8A8A93" strokeWidth={0.32} />
                )}
                <text textAnchor="middle" dy="0.72" fontSize={roles ? 1.15 : 1.9} fontWeight={700} fontFamily="JetBrains Mono, monospace"
                  fill={pl.team === 'own' ? '#09090B' : '#FAFAFA'} style={{ pointerEvents: 'none' }}>
                  {roles ? pl.role : pl.num}
                </text>
              </g>
            ))}

            {/* textos */}
            {value.texts.map((t) => (
              <text key={t.id} x={t.x} y={t.y} fontSize={2.1} fontWeight={600} fontFamily="Space Grotesk, Inter, sans-serif" fill={COLORS[t.color]}
                stroke="#09090B" strokeWidth={0.5} paintOrder="stroke" className="label-t"
                onPointerDown={(e) => onTextDown(e, t)}
                onDoubleClick={() => setEditing({ id: t.id, x: t.x, y: t.y, text: t.text })}
                style={{ textDecoration: t.id === sel ? 'underline' : undefined }}>
                {t.text}
              </text>
            ))}

            {/* manejadores del trazo seleccionado */}
            {selStroke && tool === 'move' && (
              <g>
                {(['a', 'b', 'm'] as const).map((h) => {
                  const p = h === 'm' ? curveMid(selStroke.a, selStroke.b, selStroke.c) : selStroke[h];
                  return (
                    <circle key={h} cx={p.x} cy={p.y} r={h === 'm' ? 1 : 1.15} fill={h === 'm' ? COLORS.magenta : '#09090B'}
                      stroke={h === 'm' ? '#09090B' : COLORS.cyan} strokeWidth={0.35} className="handle"
                      onPointerDown={(e) => onHandleDown(e, selStroke, h)} />
                  );
                })}
              </g>
            )}
          </svg>

          {editing && (
            <input
              autoFocus
              id={`${rid}-text-input`}
              maxLength={40}
              value={editing.text}
              placeholder="Etiqueta…"
              onChange={(e) => setEditing({ ...editing, text: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') saveText(); if (e.key === 'Escape') setEditing(null); }}
              onBlur={saveText}
              className="absolute z-10 w-44 rounded-md border border-cyan-neon/70 bg-void/95 px-2 py-1 text-base text-snow shadow-neon outline-none"
              style={{
                left: `min(calc(${((editing.x + 3) / (FIELD_W + 6)) * 100}% ), calc(100% - 11rem))`,
                top: `${((editing.y + 3) / (FIELD_H + 6)) * 100}%`,
                transform: 'translateY(-50%)',
              }}
            />
          )}
        </div>
      </div>

      {/* acciones de pizarra */}
      <div className="flex flex-wrap items-center gap-1.5">
        <SmallBtn icon="trash" onClick={clearDrawings}>Limpiar dibujos</SmallBtn>
        <SmallBtn icon="reset" onClick={resetFormation}>Restablecer formación</SmallBtn>
        <SmallBtn icon="grid" onClick={() => setLabels((l) => !l)} active={labels}>Zonas Z1–Z16</SmallBtn>
        <SmallBtn icon="tag" onClick={() => setRoles((r) => !r)} active={roles}>{roles ? 'Roles' : 'Dorsales'}</SmallBtn>
        <span className="ml-auto flex items-center gap-3 text-[13px] text-zinc-400">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-cyan-neon bg-snow" />Propio</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-zinc-500 bg-steel" />Rival</span>
        </span>
      </div>

      <NotesPanel id={`${rid}-notes`} value={value.notes} presets={notePresets} onChange={(notes) => onChange({ ...valueRef.current, notes })} />
    </section>
  );
}

function StrokeSwatch({ k }: { k: StrokeKind }) {
  const s = STROKES[k];
  return (
    <svg viewBox="0 0 22 8" className="h-2.5 w-6" aria-hidden>
      <line x1="1" y1="4" x2={s.arrow ? 16 : 21} y2="4" stroke={s.color} strokeWidth={k === 'salto' ? 2 : 1.5}
        strokeDasharray={k === 'conduccion' ? '0.1 2.6' : s.dash ? '3 2' : undefined} strokeLinecap="round" />
      {s.arrow && <path d="M15,0.5 L21.5,4 L15,7.5z" fill={s.color} />}
    </svg>
  );
}

function ToolBtn({ icon, label, active, onClick, danger }: { icon: string; label: string; active?: boolean; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={
        'flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition ' +
        (active
          ? danger
            ? 'border-magenta-neon/80 bg-magenta-neon/10 text-magenta-neon shadow-magenta'
            : 'border-cyan-neon/80 bg-cyan-neon/10 text-cyan-neon shadow-neon'
          : 'border-steel bg-graphite/70 text-zinc-300 hover:border-zinc-500 hover:text-snow')
      }
    >
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );
}

function IconBtn({ icon, label, onClick, disabled }: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} title={label} aria-label={label}
      className="grid h-10 w-10 place-items-center rounded-lg border border-steel bg-graphite/70 text-zinc-300 transition hover:border-cyan-neon/70 hover:text-cyan-neon disabled:opacity-30 disabled:hover:border-steel disabled:hover:text-zinc-300">
      <Icon name={icon} />
    </button>
  );
}

function Chip({ children, active, onClick, color }: { children: React.ReactNode; active: boolean; onClick: () => void; color: string }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      className={'flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition ' + (active ? 'bg-white/5 text-snow' : 'border-steel text-zinc-400 hover:text-snow')}
      style={active ? { borderColor: color, boxShadow: `0 0 12px ${color}40` } : undefined}>
      {children}
    </button>
  );
}

function SmallBtn({ icon, children, onClick, active }: { icon: string; children: React.ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick}
      className={'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition ' +
        (active ? 'border-cyan-neon/50 text-cyan-neon' : 'border-steel text-zinc-300 hover:border-zinc-500 hover:text-snow')}>
      <Icon name={icon} className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}
