import { useState } from 'react';
import type { Ejercicio } from '../../lib/ejercicios/types';
import { FASE_INFO, MD_INFO, NIVEL_INFO } from '../../lib/ejercicios/catalogos';
import { areaM2, m2PorJugador, reparto } from '../../lib/ejercicios/biblioteca';
import { FormularioConfig, rpeColor } from './FormularioConfig';
import { MiniCancha } from './MiniCancha';
import { PanelAlertas } from './PanelAlertas';
import { TareaGenerada } from './TareaGenerada';
import { PizarraTarea } from './PizarraTarea';
import { PanelVariantes } from './PanelVariantes';
import { ModoCampo } from './ModoCampo';
import { Compartir } from './Compartir';
import { PanelEvaluacion } from './PanelEvaluacion';
import { tramosEjercicio } from '../../lib/ejercicios/campo';
import { tituloDe } from '../../lib/ejercicios/biblioteca';
import { generar } from '../../lib/ejercicios/motor';
import { Icon } from '../Icon';

interface Props {
  ejercicio: Ejercicio;
  guardado: boolean;                       // false = ejercicio nuevo todavía no guardado
  cambiosSinGuardar: boolean;
  onChange: (next: Ejercicio) => void;
  onGuardar: () => void;
  onVolver: () => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onCrearCopia: (variante: Ejercicio) => void;
  volverTexto?: string;
}

/** Editor de un ejercicio: datos generales + configuración + resumen. */
export function EditorEjercicio({ ejercicio: e, guardado, cambiosSinGuardar, onChange, onGuardar, onVolver, onDuplicar, onEliminar, onCrearCopia, volverTexto = 'Biblioteca' }: Props) {
  const [etiquetaTxt, setEtiquetaTxt] = useState('');
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [confirmarRegenerar, setConfirmarRegenerar] = useState(false);
  const [campo, setCampo] = useState(false);
  const [compartir, setCompartir] = useState(false);
  const [evalAbierta, setEvalAbierta] = useState(false);
  const irAEvaluar = () => {
    setCampo(false); setEvalAbierta(true);
    setTimeout(() => document.getElementById('ej-evaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const c = e.config;
  const rep = reparto(c);
  const cargaUA = c.rpeObjetivo * c.volumenMin;

  const set = (patch: Partial<Ejercicio>) => onChange({ ...e, ...patch });

  const agregarEtiquetas = (txt: string) => {
    const nuevas = txt.split(',').map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean);
    if (!nuevas.length) return;
    set({ etiquetas: [...new Set([...e.etiquetas, ...nuevas])] });
    setEtiquetaTxt('');
  };

  const volver = () => {
    if (!guardado && cambiosSinGuardar) setConfirmarSalir(true);
    else onVolver();
  };

  const material = [
    c.material.arcos.grandes && `${c.material.arcos.grandes} arco${c.material.arcos.grandes > 1 ? 's' : ''} grande${c.material.arcos.grandes > 1 ? 's' : ''}`,
    c.material.arcos.mini && `${c.material.arcos.mini} miniarco${c.material.arcos.mini > 1 ? 's' : ''}`,
    c.material.conos && `${c.material.conos} conos`,
    c.material.vallas && `${c.material.vallas} vallas`,
    c.material.picas && `${c.material.picas} picas`,
    c.material.pecheras.length && `pecheras: ${c.material.pecheras.join(', ')}`,
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-4">
      {compartir && <Compartir tipo="ejercicio" ejercicio={e} onCerrar={() => setCompartir(false)} />}
      {campo && <ModoCampo titulo={tituloDe(e)} tramos={tramosEjercicio(e)} onCerrar={() => setCampo(false)} onEvaluar={guardado ? irAEvaluar : undefined} />}
      {/* barra superior */}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={volver} className="btn-ghost"><Icon name="back" />{volverTexto}</button>
        <span className={'text-[13px] ' + (guardado ? 'text-lime-neon' : 'text-[#FFB020]')} role="status">
          {guardado ? '● Guardado en la biblioteca' : '● Sin guardar'}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => setCampo(true)} className="btn-ghost !border-lime-neon/60 !text-lime-neon" id="ej-campo-btn"><Icon name="clock" />Modo Campo</button>
          <button onClick={() => setCompartir(true)} className="btn-ghost" id="ej-compartir"><Icon name="download" />Ficha A4 · WhatsApp</button>
          {!guardado && <button onClick={onGuardar} className="btn-primary"><Icon name="check" />Guardar en la biblioteca</button>}
          {guardado && (
            <>
              <button onClick={onDuplicar} className="btn-ghost"><Icon name="copy" />Duplicar</button>
              {confirmarBorrar ? (
                <span className="flex items-center gap-1 rounded-lg border border-magenta-neon/60 px-2 text-sm">
                  ¿Eliminar este ejercicio?
                  <button onClick={onEliminar} className="rounded px-2 py-1 font-semibold text-magenta-neon hover:bg-magenta-neon/10">Sí</button>
                  <button onClick={() => setConfirmarBorrar(false)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">No</button>
                </span>
              ) : (
                <button onClick={() => setConfirmarBorrar(true)} className="btn-ghost hover:!border-magenta-neon/70 hover:!text-magenta-neon"><Icon name="trash" />Eliminar</button>
              )}
            </>
          )}
        </div>
      </div>
      {confirmarSalir && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FFB020]/60 bg-[#FFB020]/[.06] px-3 py-2 text-sm text-[#FFB020]" role="alert">
          Este ejercicio no está guardado. ¿Qué hacemos?
          <button onClick={() => { onGuardar(); onVolver(); }} className="rounded-md border border-[#FFB020]/70 px-2 py-1 font-semibold hover:bg-[#FFB020]/10">Guardar y volver</button>
          <button onClick={onVolver} className="rounded-md px-2 py-1 text-zinc-300 hover:text-snow">Descartar</button>
          <button onClick={() => setConfirmarSalir(false)} className="rounded-md px-2 py-1 text-zinc-400 hover:text-snow">Seguir editando</button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* datos + configuración */}
        <div className="flex min-w-0 flex-col gap-4">
        <section className="glass flex min-w-0 flex-col gap-4 rounded-2xl p-3 sm:p-5">
          <div className="flex items-start gap-2">
            <input id="ej-titulo" value={e.titulo} onChange={(ev) => set({ titulo: ev.target.value })}
              placeholder="Nombre del ejercicio (ej. Posesión 6v6+3 con cambio de orientación)"
              className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-1 font-display text-xl font-semibold text-snow placeholder:text-zinc-600 hover:border-steel focus:border-cyan-neon/70 sm:text-2xl" />
            <button onClick={() => set({ favorito: !e.favorito })} aria-pressed={e.favorito} title="Favorito"
              aria-label={e.favorito ? 'Quitar de favoritos' : 'Marcar como favorito'}
              className={'grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-steel hover:bg-steel ' + (e.favorito ? 'text-[#FFB020]' : 'text-zinc-500')}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill={e.favorito ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden>
                <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <label className="flex flex-col gap-1 text-[13px] font-medium text-zinc-400">
            Objetivo de la tarea
            <textarea id="ej-objetivo" value={e.objetivo} onChange={(ev) => set({ objetivo: ev.target.value })} rows={2}
              placeholder="¿Qué querés que aprendan o mejoren? Ej.: atraer por un carril y encontrar al hombre libre en el opuesto"
              className="resize-y rounded-lg border border-steel bg-graphite px-3 py-2 text-base font-normal text-snow placeholder:text-zinc-600" />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-zinc-400">Etiquetas (para buscar después)</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {e.etiquetas.map((t) => (
                <span key={t} className="flex items-center gap-1 rounded-full border border-cyan-neon/50 bg-cyan-neon/[.06] py-0.5 pl-2.5 pr-1 text-[13px] text-cyan-neon">
                  #{t}
                  <button onClick={() => set({ etiquetas: e.etiquetas.filter((x) => x !== t) })} aria-label={`Quitar ${t}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-cyan-neon/20">
                    <Icon name="close" className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input id="ej-etiqueta" value={etiquetaTxt} onChange={(ev) => setEtiquetaTxt(ev.target.value)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); agregarEtiquetas(etiquetaTxt); } }}
                onBlur={() => agregarEtiquetas(etiquetaTxt)}
                placeholder="amplitud, presión tras pérdida… (Enter)"
                className="h-9 min-w-[200px] flex-1 rounded-lg border border-steel bg-graphite px-2.5 text-sm text-snow placeholder:text-zinc-600" />
            </div>
          </div>
          <div className="border-t border-steel pt-4">
            <FormularioConfig value={c} onChange={(config) => set({ config })} />
          </div>
        </section>

        {/* pizarra a medida */}
        <section id="ej-pizarra" className="glass flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:p-5" aria-label="Pizarra">
          <div>
            <h3 className="font-display text-lg font-semibold text-snow">Pizarra</h3>
            <p className="text-[13px] text-zinc-400">A escala real del espacio, con los jugadores ubicados según el sistema {c.sistema}.</p>
          </div>
          <PizarraTarea ejercicio={e} onChange={onChange} />
        </section>

        {/* tarea generada por el motor */}
        <section id="ej-tarea" className="glass flex min-w-0 flex-col gap-4 rounded-2xl p-3 sm:p-5" aria-label="Tarea">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-snow">Tarea</h3>
              <p className="text-[13px] text-zinc-400">
                {e.estructura ? 'Estructura, reglas y consignas armadas según el día, la fase, el nivel y el sistema. Podés editar todo.' : 'Con la configuración de arriba, la app arma la estructura, las reglas de provocación y las consignas.'}
              </p>
            </div>
            {confirmarRegenerar ? (
              <span className="flex flex-wrap items-center gap-1 rounded-lg border border-[#FFB020]/60 px-2 py-1 text-[13px] text-[#FFB020]">
                Se reemplazan estructura, reglas y consignas.
                <button onClick={() => { onChange(generar(e)); setConfirmarRegenerar(false); }} className="rounded px-2 py-1 font-semibold hover:bg-[#FFB020]/10">Regenerar</button>
                <button onClick={() => setConfirmarRegenerar(false)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">Cancelar</button>
              </span>
            ) : (
              <button onClick={() => (e.estructura ? setConfirmarRegenerar(true) : onChange(generar(e)))} className="btn-primary">
                <Icon name="check" />{e.estructura ? 'Volver a generar' : 'Generar ejercicio'}
              </button>
            )}
          </div>
          {e.estructura && <TareaGenerada ejercicio={e} onChange={onChange} />}
        </section>

        {guardado ? (
          <PanelEvaluacion ejercicio={e} onChange={onChange} abierto={evalAbierta} onAbierto={setEvalAbierta} />
        ) : (
          <p className="rounded-2xl border border-dashed border-steel p-4 text-[13px] text-zinc-500">Guardá el ejercicio en la biblioteca para poder evaluarlo después de entrenar.</p>
        )}
        </div>

        {/* resumen */}
        <aside className="flex min-w-0 flex-col gap-4">
          <PanelAlertas ejercicio={e} onChange={onChange} />
          <PanelVariantes ejercicio={e} guardado={guardado} onChange={onChange} onCrearCopia={onCrearCopia} />
          <section className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4" aria-label="Resumen de la tarea">
            <h3 className="font-display text-lg font-semibold text-snow">Resumen</h3>
            <MiniCancha c={c} className="h-40 w-full" />
            <dl className="grid grid-cols-2 gap-2">
              <Dato label="Día" valor={c.md} sub={MD_INFO[c.md].desc} color={MD_INFO[c.md].color} />
              <Dato label="Espacio" valor={`${c.espacio.largo} × ${c.espacio.ancho} m`} sub={`${Math.round(areaM2(c))} m² en total`} />
              <Dato label="m² por jugador" valor={`${Math.round(m2PorJugador(c))} m²`} sub={`${c.jugadores.campo} jugadores de campo`} color="#00F0FF" />
              <Dato label="Carga estimada" valor={`${cargaUA} UA`} sub={`RPE ${c.rpeObjetivo} × ${c.volumenMin} min`} color={rpeColor(c.rpeObjetivo)} />
            </dl>
            <ul className="flex flex-col gap-1 text-sm text-zinc-300">
              <li><span className="text-zinc-500">Fase:</span> {FASE_INFO[c.fase]}</li>
              <li><span className="text-zinc-500">Nivel:</span> {NIVEL_INFO[c.nivel].label}{c.categoria ? ` · ${c.categoria}` : ''}</li>
              <li><span className="text-zinc-500">Organización:</span> {rep.texto}</li>
              <li><span className="text-zinc-500">Sistema de referencia:</span> <span className="font-mono">{c.sistema}</span></li>
              <li><span className="text-zinc-500">Material:</span> {material.length ? material.join(' · ') : 'sin material cargado'}</li>
            </ul>
          </section>

        </aside>
      </div>
    </div>
  );
}

function Dato({ label, valor, sub, color }: { label: string; valor: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl border border-steel bg-void/60 p-2.5">
      <dt className="text-[12px] text-zinc-400">{label}</dt>
      <dd className="font-mono text-lg font-semibold leading-tight" style={{ color: color ?? '#FAFAFA' }}>{valor}</dd>
      {sub && <dd className="text-[12px] text-zinc-500">{sub}</dd>}
    </div>
  );
}
