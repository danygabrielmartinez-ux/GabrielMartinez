import { useState, type ReactNode } from 'react';
import type { Consignas, Ejercicio, Estructura, Regla, TipoRegla } from '../../lib/ejercicios/types';
import { duracionSeg } from '../../lib/ejercicios/motor';
import { fmtSeg } from '../../lib/ejercicios/metodologia';
import { uid } from '../../lib/geometry';
import { Icon } from '../Icon';

const TIPOS: Record<TipoRegla, { label: string; color: string }> = {
  numerica: { label: 'Numérica', color: '#00F0FF' },
  espacial: { label: 'Espacial', color: '#39FF14' },
  temporal: { label: 'Temporal', color: '#FFB020' },
  toques: { label: 'Toques', color: '#B57BFF' },
};

interface Props {
  ejercicio: Ejercicio;
  onChange: (e: Ejercicio) => void;
}

/** Lo que armó el motor: estructura, reglas de provocación y consignas. Todo editable. */
export function TareaGenerada({ ejercicio: e, onChange }: Props) {
  const s = e.estructura!;
  const setS = (patch: Partial<Estructura>) => onChange({ ...e, estructura: { ...s, ...patch } });
  const setReglas = (reglas: Regla[]) => onChange({ ...e, reglas });
  const setCons = (k: keyof Consignas, v: string[]) => onChange({ ...e, consignas: { ...e.consignas, [k]: v } });

  return (
    <div className="flex flex-col gap-4">
      {/* estructura */}
      <Bloque titulo="Estructura" extra={<span className="font-mono text-[13px] text-zinc-400">Duración real: <b className="text-snow">{fmtSeg(duracionSeg(s))}</b></span>}>
        <div className="grid grid-cols-3 gap-2">
          <Tiempo label="Series" valor={s.series} texto={String(s.series)} paso={1} min={1} max={30} onChange={(v) => setS({ series: v })} />
          <Tiempo label="Trabajo" valor={s.trabajoSeg} texto={fmtSeg(s.trabajoSeg)} paso={s.trabajoSeg >= 120 ? 30 : 15} min={10} max={1800} onChange={(v) => setS({ trabajoSeg: v })} />
          <Tiempo label="Pausa" valor={s.pausaSeg} texto={fmtSeg(s.pausaSeg)} paso={15} min={0} max={600} onChange={(v) => setS({ pausaSeg: v })} />
        </div>
        <p className="mt-2 font-mono text-[13px] text-cyan-neon">{s.series} × {fmtSeg(s.trabajoSeg)} / pausa {fmtSeg(s.pausaSeg)}</p>
        <label className="mt-2 flex flex-col gap-1 text-[12px] text-zinc-400">
          Rotación
          <textarea value={s.rotacion} rows={2} onChange={(ev) => setS({ rotacion: ev.target.value })}
            className="resize-y rounded-lg border border-steel bg-graphite px-2.5 py-1.5 text-sm text-snow" />
        </label>
      </Bloque>

      {/* reglas */}
      <Bloque titulo="Reglas de provocación" extra={<span className="text-[12px] text-zinc-500">Condicionantes que fuerzan la conducta buscada</span>}>
        <ul className="flex flex-col gap-1.5" aria-label="Reglas">
          {e.reglas.map((r, i) => (
            <li key={r.id} className="flex items-start gap-2 rounded-lg border border-steel bg-void/50 p-2">
              <select value={r.tipo} aria-label="Tipo de regla"
                onChange={(ev) => setReglas(e.reglas.map((x, j) => (j === i ? { ...x, tipo: ev.target.value as TipoRegla } : x)))}
                className="h-8 shrink-0 rounded-md border bg-graphite px-1 text-[12px] font-semibold"
                style={{ borderColor: TIPOS[r.tipo].color + '88', color: TIPOS[r.tipo].color }}>
                {(Object.keys(TIPOS) as TipoRegla[]).map((t) => <option key={t} value={t}>{TIPOS[t].label}</option>)}
              </select>
              <div className="min-w-0 flex-1">
                <TextoEditable valor={r.texto} onChange={(texto) => setReglas(e.reglas.map((x, j) => (j === i ? { ...x, texto } : x)))} />
                {!!r.zonas?.length && (
                  <span className="mt-1 inline-flex flex-wrap gap-1">
                    {r.zonas.map((z) => <span key={z} className="rounded bg-lime-neon/10 px-1.5 font-mono text-[11px] text-lime-neon">Z{z}</span>)}
                  </span>
                )}
              </div>
              <button onClick={() => setReglas(e.reglas.filter((_, j) => j !== i))} aria-label="Quitar regla"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-steel hover:text-magenta-neon">
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <button onClick={() => setReglas([...e.reglas, { id: 'r_' + uid(), tipo: 'espacial', texto: '' }])}
          className="mt-2 flex items-center gap-1 text-[13px] text-cyan-neon hover:underline"><Icon name="plus" className="h-4 w-4" />Agregar regla</button>
      </Bloque>

      {/* consignas */}
      <Bloque titulo="Consignas del entrenador">
        <div className="grid gap-3 md:grid-cols-3">
          <ListaEditable titulo="Qué observar" color="#39FF14" items={e.consignas.observar} onChange={(v) => setCons('observar', v)} />
          <ListaEditable titulo="Cuándo intervenir" color="#FFB020" items={e.consignas.intervenir} onChange={(v) => setCons('intervenir', v)} />
          <ListaEditable titulo="Frases para el campo" color="#00F0FF" items={e.consignas.frases} onChange={(v) => setCons('frases', v)} grande />
        </div>
      </Bloque>
    </div>
  );
}

function Bloque({ titulo, extra, children }: { titulo: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-base font-semibold text-snow">{titulo}</h4>
        {extra}
      </div>
      {children}
    </section>
  );
}

function Tiempo({ label, valor, texto, paso, min, max, onChange }: {
  label: string; valor: number; texto: string; paso: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1 text-[12px] text-zinc-400">
      {label}
      <div className="flex h-10 items-stretch overflow-hidden rounded-lg border border-steel bg-graphite" aria-label={label}>
        <button onClick={() => onChange(Math.max(min, valor - paso))} disabled={valor <= min} aria-label={`Restar ${label}`}
          className="w-8 shrink-0 text-lg text-zinc-400 hover:text-snow disabled:opacity-30">−</button>
        <span className="grid flex-1 place-items-center font-mono text-base text-snow">{texto}</span>
        <button onClick={() => onChange(Math.min(max, valor + paso))} disabled={valor >= max} aria-label={`Sumar ${label}`}
          className="w-8 shrink-0 text-lg text-zinc-400 hover:text-snow disabled:opacity-30">+</button>
      </div>
    </div>
  );
}

/** Texto que se ve normal y se edita al tocarlo (crece con el contenido). */
function TextoEditable({ valor, onChange, grande }: { valor: string; onChange: (v: string) => void; grande?: boolean }) {
  return (
    <textarea value={valor} rows={1} onChange={(ev) => onChange(ev.target.value)} placeholder="Escribí…"
      ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }}
      onInput={(ev) => { const el = ev.currentTarget; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }}
      className={'w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-1 py-0.5 text-snow placeholder:text-zinc-600 hover:border-steel focus:border-cyan-neon/60 ' +
        (grande ? 'text-[15px] font-semibold' : 'text-sm')} />
  );
}

function ListaEditable({ titulo, color, items, onChange, grande }: {
  titulo: string; color: string; items: string[]; onChange: (v: string[]) => void; grande?: boolean;
}) {
  const [nuevo, setNuevo] = useState('');
  const agregar = () => { if (nuevo.trim()) { onChange([...items, nuevo.trim()]); setNuevo(''); } };
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-void/50 p-2.5" style={{ borderColor: color + '55' }}>
      <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color }}>{titulo}</p>
      <ul className="flex flex-col">
        {items.map((t, i) => (
          <li key={i} className="group flex items-start gap-1">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
            <TextoEditable valor={t} grande={grande} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} />
            <button onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Quitar"
              className="grid h-6 w-6 shrink-0 place-items-center rounded text-zinc-600 hover:text-magenta-neon"><Icon name="close" className="h-3 w-3" /></button>
          </li>
        ))}
      </ul>
      <input value={nuevo} onChange={(ev) => setNuevo(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') agregar(); }} onBlur={agregar}
        placeholder="+ Agregar (Enter)" aria-label={`Agregar a ${titulo}`}
        className="mt-1 h-8 rounded-md border border-steel bg-graphite px-2 text-[13px] text-snow placeholder:text-zinc-600" />
    </div>
  );
}
