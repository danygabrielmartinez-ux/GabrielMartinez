import { useEffect, useState, type ReactNode } from 'react';
import {
  ESPACIO_INFO, FASE_INFO, MD_INFO, NIVEL_INFO, PECHERA_COLOR, SISTEMAS_REFERENCIA,
} from '../../lib/ejercicios/catalogos';
import { m2PorJugador, reparto } from '../../lib/ejercicios/biblioteca';
import {
  ESPACIOS, FASES, MD_DIAS, NIVELES, PECHERAS,
  type ConfigEjercicio, type EspacioPreset, type Pechera,
} from '../../lib/ejercicios/types';

interface Props {
  value: ConfigEjercicio;
  onChange: (next: ConfigEjercicio) => void;
}

/** Formulario de configuración de la tarea: selectores rápidos. */
export function FormularioConfig({ value: c, onChange }: Props) {
  const set = (patch: Partial<ConfigEjercicio>) => onChange({ ...c, ...patch });
  const rep = reparto(c);
  const m2 = m2PorJugador(c);

  const setEspacio = (preset: EspacioPreset) => {
    const e = ESPACIO_INFO[preset];
    set({ espacio: preset === 'personalizado' ? { ...c.espacio, preset } : { preset, largo: e.largo, ancho: e.ancho } });
  };

  const togglePechera = (p: Pechera) => {
    const has = c.material.pecheras.includes(p);
    set({ material: { ...c.material, pecheras: has ? c.material.pecheras.filter((x) => x !== p) : [...c.material.pecheras, p] } });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* día del microciclo */}
      <Campo titulo="Día del microciclo">
        <div className="grid grid-cols-5 gap-1.5">
          {MD_DIAS.map((md) => {
            const on = c.md === md, info = MD_INFO[md];
            return (
              <button key={md} type="button" onClick={() => set({ md })} aria-pressed={on}
                className={'flex flex-col items-center rounded-lg border px-1 py-2 text-center transition ' +
                  (on ? 'bg-white/[.04]' : 'border-steel hover:border-zinc-500')}
                style={on ? { borderColor: info.color, boxShadow: `0 0 14px ${info.color}33` } : undefined}>
                <span className="font-mono text-sm font-semibold" style={{ color: on ? info.color : '#FAFAFA' }}>{info.label}</span>
                <span className="mt-0.5 text-[11px] leading-tight text-zinc-400">{info.desc}</span>
              </button>
            );
          })}
        </div>
      </Campo>

      {/* carga */}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Campo titulo={<>RPE objetivo <span className="font-mono text-snow">{c.rpeObjetivo}</span>/10</>}>
          <div className="flex gap-1" role="radiogroup" aria-label="RPE objetivo">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={c.rpeObjetivo === n} onClick={() => set({ rpeObjetivo: n })}
                className={'h-9 flex-1 rounded-md border font-mono text-sm transition ' +
                  (n <= c.rpeObjetivo ? 'border-transparent text-void' : 'border-steel text-zinc-500 hover:text-snow')}
                style={n <= c.rpeObjetivo ? { background: rpeColor(n) } : undefined}>
                {n}
              </button>
            ))}
          </div>
        </Campo>
        <Campo titulo="Volumen total">
          <Numero id="ej-volumen" value={c.volumenMin} min={1} max={240} step={5} sufijo="min" onChange={(v) => set({ volumenMin: v })} />
        </Campo>
      </div>

      {/* fase */}
      <Campo titulo="Fase y momento del juego">
        <div className="flex flex-wrap gap-1.5">
          {FASES.map((f) => (
            <Chip key={f} on={c.fase === f} onClick={() => set({ fase: f })}>{FASE_INFO[f]}</Chip>
          ))}
        </div>
      </Campo>

      {/* nivel */}
      <Campo titulo="Nivel y categoría">
        <div className="flex flex-wrap items-center gap-1.5">
          {NIVELES.map((n) => (
            <Chip key={n} on={c.nivel === n} onClick={() => set({ nivel: n })}>{NIVEL_INFO[n].label}</Chip>
          ))}
          <input value={c.categoria} onChange={(e) => set({ categoria: e.target.value })}
            placeholder={NIVEL_INFO[c.nivel].ejemplo} aria-label="Categoría"
            className="h-9 min-w-[160px] flex-1 rounded-lg border border-steel bg-graphite px-2.5 text-sm text-snow placeholder:text-zinc-600" />
        </div>
      </Campo>

      {/* jugadores */}
      <Campo titulo="Jugadores">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Etiqueta texto="De campo"><Numero id="ej-campo" value={c.jugadores.campo} min={1} max={40} onChange={(v) => set({ jugadores: { ...c.jugadores, campo: v }, comodines: Math.min(c.comodines, v) })} /></Etiqueta>
          <Etiqueta texto="Arqueros"><Numero id="ej-arqueros" value={c.jugadores.arqueros} min={0} max={6} onChange={(v) => set({ jugadores: { ...c.jugadores, arqueros: v } })} /></Etiqueta>
          <Etiqueta texto="Equipos"><Numero id="ej-equipos" value={c.equipos} min={1} max={4} onChange={(v) => set({ equipos: v })} /></Etiqueta>
          <Etiqueta texto="Comodines"><Numero id="ej-comodines" value={c.comodines} min={0} max={Math.min(10, c.jugadores.campo)} onChange={(v) => set({ comodines: v })} /></Etiqueta>
        </div>
        <p className="mt-2 text-sm text-snow">{rep.texto}</p>
        {rep.sobran > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[#FFB020]/60 bg-[#FFB020]/[.06] px-3 py-2 text-[13px] text-[#FFB020]" role="status">
            {rep.sobran === 1 ? 'Sobra 1 jugador' : `Sobran ${rep.sobran} jugadores`} para armar equipos parejos.
            <button type="button" onClick={() => set({ comodines: c.comodines + rep.sobran })}
              className="rounded-md border border-[#FFB020]/70 px-2 py-1 font-semibold hover:bg-[#FFB020]/10">
              Usar {rep.sobran === 1 ? 'como comodín' : `${rep.sobran} comodines`}
            </button>
          </div>
        )}
      </Campo>

      {/* espacio */}
      <Campo titulo="Espacio disponible">
        <div className="flex flex-wrap gap-1.5">
          {ESPACIOS.map((e) => (
            <Chip key={e} on={c.espacio.preset === e} onClick={() => setEspacio(e)}>{ESPACIO_INFO[e].label}</Chip>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Etiqueta texto="Largo"><Numero id="ej-largo" value={c.espacio.largo} min={5} max={120} sufijo="m" onChange={(v) => set({ espacio: { ...c.espacio, preset: 'personalizado', largo: v } })} /></Etiqueta>
          <span className="pb-2.5 text-zinc-500">×</span>
          <Etiqueta texto="Ancho"><Numero id="ej-ancho" value={c.espacio.ancho} min={5} max={90} sufijo="m" onChange={(v) => set({ espacio: { ...c.espacio, preset: 'personalizado', ancho: v } })} /></Etiqueta>
          <p className="ml-auto pb-1 text-right">
            <span className="block font-mono text-2xl font-semibold text-cyan-neon" aria-live="polite">{m2 ? Math.round(m2) : '—'} m²</span>
            <span className="text-[12px] text-zinc-400">por jugador de campo</span>
          </p>
        </div>
      </Campo>

      {/* material */}
      <Campo titulo="Material">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Etiqueta texto="Arcos grandes"><Numero id="ej-arcos" value={c.material.arcos.grandes} min={0} max={4} onChange={(v) => set({ material: { ...c.material, arcos: { ...c.material.arcos, grandes: v } } })} /></Etiqueta>
          <Etiqueta texto="Miniarcos"><Numero id="ej-mini" value={c.material.arcos.mini} min={0} max={12} onChange={(v) => set({ material: { ...c.material, arcos: { ...c.material.arcos, mini: v } } })} /></Etiqueta>
          <Etiqueta texto="Conos"><Numero id="ej-conos" value={c.material.conos} min={0} max={200} step={2} onChange={(v) => set({ material: { ...c.material, conos: v } })} /></Etiqueta>
          <Etiqueta texto="Vallas"><Numero id="ej-vallas" value={c.material.vallas} min={0} max={50} onChange={(v) => set({ material: { ...c.material, vallas: v } })} /></Etiqueta>
          <Etiqueta texto="Picas"><Numero id="ej-picas" value={c.material.picas} min={0} max={50} onChange={(v) => set({ material: { ...c.material, picas: v } })} /></Etiqueta>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] text-zinc-400">Pecheras</span>
          {PECHERAS.map((p) => {
            const on = c.material.pecheras.includes(p);
            return (
              <button key={p} type="button" onClick={() => togglePechera(p)} aria-pressed={on}
                className={'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] capitalize transition ' +
                  (on ? 'border-zinc-400 text-snow' : 'border-steel text-zinc-500 hover:text-snow')}>
                <span className="h-3.5 w-3.5 rounded-sm" style={{ background: PECHERA_COLOR[p], opacity: on ? 1 : 0.35 }} />
                {p}
              </button>
            );
          })}
        </div>
      </Campo>

      {/* sistema */}
      <Campo titulo="Sistema táctico de referencia">
        <div className="flex flex-wrap gap-1.5">
          {SISTEMAS_REFERENCIA.map((s) => (
            <Chip key={s} on={c.sistema === s} onClick={() => set({ sistema: s })} mono>{s}</Chip>
          ))}
        </div>
      </Campo>
    </div>
  );
}

// ── piezas chicas ─────────────────────────────────────────────────────────

function Campo({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-medium text-zinc-400">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function Etiqueta({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] text-zinc-400">
      {texto}
      {children}
    </label>
  );
}

function Chip({ on, onClick, children, mono }: { on: boolean; onClick: () => void; children: ReactNode; mono?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={'h-9 rounded-lg border px-2.5 text-[13px] transition ' + (mono ? 'font-mono ' : '') +
        (on ? 'border-cyan-neon/80 bg-cyan-neon/10 font-semibold text-cyan-neon shadow-neon' : 'border-steel bg-graphite/60 text-zinc-300 hover:text-snow')}>
      {children}
    </button>
  );
}

/** Campo numérico con botones − / + (cómodo en el celular). */
export function Numero({ id, value, min, max, step = 1, sufijo, onChange }: {
  id: string; value: number; min: number; max: number; step?: number; sufijo?: string; onChange: (v: number) => void;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
  // texto local: se puede borrar y escribir libremente; se aplica cuando el número es válido
  const [txt, setTxt] = useState(String(value));
  useEffect(() => { if (Number(txt) !== value) setTxt(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex h-10 items-stretch overflow-hidden rounded-lg border border-steel bg-graphite">
      <button type="button" onClick={() => onChange(clamp(value - step))} disabled={value <= min}
        className="w-8 shrink-0 text-lg text-zinc-400 hover:text-snow disabled:opacity-30" aria-label="Restar">−</button>
      <input id={id} type="text" inputMode="decimal" value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const v = Number(e.target.value.replace(',', '.'));
          if (e.target.value.trim() !== '' && Number.isFinite(v) && v >= min && v <= max) onChange(Math.round(v * 10) / 10);
        }}
        onBlur={() => { const v = Number(txt.replace(',', '.')); const ok = txt.trim() !== '' && Number.isFinite(v) ? clamp(v) : value; onChange(ok); setTxt(String(ok)); }}
        className="w-full min-w-0 bg-transparent text-center font-mono text-base text-snow" />
      {sufijo && <span className="self-center pr-1 text-[12px] text-zinc-500">{sufijo}</span>}
      <button type="button" onClick={() => onChange(clamp(value + step))} disabled={value >= max}
        className="w-8 shrink-0 text-lg text-zinc-400 hover:text-snow disabled:opacity-30" aria-label="Sumar">+</button>
    </div>
  );
}

/** Verde → amarillo → rojo según la intensidad. */
export function rpeColor(n: number): string {
  if (n <= 3) return '#39FF14';
  if (n <= 5) return '#C6F432';
  if (n <= 7) return '#FFB020';
  return '#FF2A85';
}
