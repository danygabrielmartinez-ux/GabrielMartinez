import { useMemo, useState } from 'react';
import type { Ejercicio } from '../../lib/ejercicios/types';
import { FASES, MD_DIAS } from '../../lib/ejercicios/types';
import { FASE_INFO, MD_INFO, RANGOS_JUGADORES } from '../../lib/ejercicios/catalogos';
import { etiquetasUsadas, filtrar, filtrosVacios, m2PorJugador, tituloDe, type Filtros } from '../../lib/ejercicios/biblioteca';
import { MiniCancha } from './MiniCancha';
import { resumenEvaluaciones } from '../../lib/ejercicios/evaluacion';
import { Icon } from '../Icon';

interface Props {
  ejercicios: Ejercicio[];
  onNuevo: () => void;
  onAbrir: (id: string) => void;
  onDuplicar: (id: string) => void;
  onEliminar: (id: string) => void;
  onFavorito: (id: string) => void;
}

/** Pantalla inicial: buscador, filtros y tarjetas de los ejercicios guardados. */
export function Biblioteca({ ejercicios, onNuevo, onAbrir, onDuplicar, onEliminar, onFavorito }: Props) {
  const [f, setF] = useState<Filtros>(filtrosVacios);
  const [rango, setRango] = useState<string>('');
  const [confirmar, setConfirmar] = useState<string | null>(null);

  const lista = useMemo(() => filtrar(ejercicios, f), [ejercicios, f]);
  const etiquetas = useMemo(() => etiquetasUsadas(ejercicios), [ejercicios]);
  const hayFiltros = !!(f.texto || f.md || f.fase || f.jugadores || f.etiqueta || f.soloFavoritos);

  const sel = 'h-10 rounded-lg border border-steel bg-graphite px-2 text-sm text-snow';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-snow sm:text-3xl">Diseñador de Ejercicios</h2>
          <p className="text-[13px] text-zinc-400">Tu biblioteca de tareas: creá, adaptá y reutilizá ejercicios listos para el campo.</p>
        </div>
        <button onClick={onNuevo} className="btn-primary"><Icon name="plus" />Nuevo ejercicio</button>
      </div>

      {/* buscador y filtros */}
      <div className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-steel bg-graphite px-3 focus-within:border-cyan-neon/70">
            <Icon name="search" className="h-4 w-4 text-zinc-500" />
            <input id="ej-buscar" value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })}
              placeholder="Buscar por título, objetivo o etiqueta…" className="w-full bg-transparent text-base text-snow outline-none placeholder:text-zinc-600" />
          </label>
          <select aria-label="Filtrar por día" value={f.md ?? ''} onChange={(e) => setF({ ...f, md: (e.target.value || null) as Filtros['md'] })} className={sel}>
            <option value="">Todos los MD</option>
            {MD_DIAS.map((m) => <option key={m} value={m}>{m} · {MD_INFO[m].desc}</option>)}
          </select>
          <select aria-label="Filtrar por fase" value={f.fase ?? ''} onChange={(e) => setF({ ...f, fase: (e.target.value || null) as Filtros['fase'] })} className={sel}>
            <option value="">Todas las fases</option>
            {FASES.map((x) => <option key={x} value={x}>{FASE_INFO[x]}</option>)}
          </select>
          <select aria-label="Filtrar por jugadores" value={rango}
            onChange={(e) => { setRango(e.target.value); const r = RANGOS_JUGADORES.find((x) => x.id === e.target.value); setF({ ...f, jugadores: r ? { min: r.min, max: r.max } : null }); }}
            className={sel}>
            <option value="">Cualquier cantidad</option>
            {RANGOS_JUGADORES.map((r) => <option key={r.id} value={r.id}>{r.label} jugadores</option>)}
          </select>
          <button onClick={() => setF({ ...f, soloFavoritos: !f.soloFavoritos })} aria-pressed={f.soloFavoritos}
            className={'flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm transition ' +
              (f.soloFavoritos ? 'border-[#FFB020]/80 text-[#FFB020]' : 'border-steel text-zinc-300 hover:text-snow')}>
            <Icon name="star" className="h-4 w-4" />Favoritos
          </button>
          {hayFiltros && (
            <button onClick={() => { setF(filtrosVacios()); setRango(''); }} className="h-10 px-2 text-sm text-zinc-400 hover:text-snow">Limpiar</button>
          )}
        </div>
        {etiquetas.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-zinc-500">Objetivos / etiquetas:</span>
            {etiquetas.map((t) => (
              <button key={t} onClick={() => setF({ ...f, etiqueta: f.etiqueta === t ? null : t })} aria-pressed={f.etiqueta === t}
                className={'rounded-full border px-2.5 py-0.5 text-[12px] transition ' +
                  (f.etiqueta === t ? 'border-cyan-neon/80 bg-cyan-neon/10 text-cyan-neon' : 'border-steel text-zinc-400 hover:text-snow')}>
                #{t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* tarjetas */}
      {ejercicios.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <p className="font-display text-xl font-semibold text-snow">Todavía no hay ejercicios</p>
          <p className="max-w-md text-sm text-zinc-400">Creá el primero: elegí el día del microciclo, la fase, los jugadores y el espacio. Se guarda en esta biblioteca para reutilizarlo cuando quieras.</p>
          <button onClick={onNuevo} className="btn-primary"><Icon name="plus" />Crear el primer ejercicio</button>
        </div>
      ) : lista.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-400">Ningún ejercicio coincide con estos filtros.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" aria-label="Ejercicios guardados">
          {lista.map((e) => {
            const md = MD_INFO[e.config.md];
            return (
              <li key={e.id} className="glass flex min-w-0 flex-col gap-2 rounded-2xl p-3">
                <button onClick={() => onAbrir(e.id)} className="flex flex-col gap-2 text-left" aria-label={`Abrir ${tituloDe(e)}`}>
                  <MiniCancha c={e.config} pizarra={e.pizarra} className="aspect-[16/9] w-full" />
                  <div className="flex items-start gap-2">
                    <h3 className={'min-w-0 flex-1 font-display text-base font-semibold leading-snug ' + (e.titulo.trim() ? 'text-snow' : 'italic text-zinc-400')}>{tituloDe(e)}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="rounded-md border px-1.5 py-0.5 font-mono font-semibold" style={{ borderColor: md.color + '99', color: md.color }}>{e.config.md}</span>
                    <span className="text-zinc-300">{FASE_INFO[e.config.fase]}</span>
                    {e.estructura && <span className="ml-auto rounded-md bg-lime-neon/10 px-1.5 py-0.5 text-lime-neon">Tarea armada</span>}
                  </div>
                  <p className="font-mono text-[12px] text-zinc-400">
                    {e.config.jugadores.campo}{e.config.jugadores.arqueros ? `+${e.config.jugadores.arqueros}` : ''} jug · {Math.round(m2PorJugador(e.config))} m²/j · {e.config.volumenMin}′ · RPE {e.config.rpeObjetivo}
                  </p>
                  {(() => {
                    const r = resumenEvaluaciones(e);
                    if (!r.cantidad) return null;
                    return (
                      <p className="text-[12px] text-zinc-400">
                        {r.estrellas !== null && <span className="text-[#FFB020]">★ {r.estrellas.toFixed(1)} </span>}
                        {r.funciono !== null && <span className="text-lime-neon">· funcionó {Math.round(r.funciono * 100)}% </span>}
                        · {r.cantidad} evaluación{r.cantidad > 1 ? 'es' : ''}
                      </p>
                    );
                  })()}
                  {e.objetivo && <p className="line-clamp-2 text-[13px] text-zinc-400">{e.objetivo}</p>}
                </button>
                <div className="mt-auto flex items-center gap-1 border-t border-steel pt-2">
                  <button onClick={() => onFavorito(e.id)} aria-pressed={e.favorito} title={e.favorito ? 'Quitar de favoritos' : 'Marcar como favorito'}
                    aria-label={e.favorito ? 'Quitar de favoritos' : 'Marcar como favorito'}
                    className={'grid h-9 w-9 place-items-center rounded-md hover:bg-steel ' + (e.favorito ? 'text-[#FFB020]' : 'text-zinc-500')}>
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill={e.favorito ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden>
                      <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {confirmar === e.id ? (
                    <span className="ml-auto flex items-center gap-1 text-[13px]">
                      ¿Eliminar?
                      <button onClick={() => { onEliminar(e.id); setConfirmar(null); }} className="rounded px-2 py-1 font-semibold text-magenta-neon hover:bg-magenta-neon/10">Sí</button>
                      <button onClick={() => setConfirmar(null)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">No</button>
                    </span>
                  ) : (
                    <>
                      <button onClick={() => onAbrir(e.id)} className="ml-auto flex h-9 items-center gap-1 rounded-md px-2 text-[13px] text-zinc-300 hover:bg-steel hover:text-snow"><Icon name="pencil" className="h-4 w-4" />Editar</button>
                      <button onClick={() => onDuplicar(e.id)} className="flex h-9 items-center gap-1 rounded-md px-2 text-[13px] text-zinc-300 hover:bg-steel hover:text-snow"><Icon name="copy" className="h-4 w-4" />Duplicar</button>
                      <button onClick={() => setConfirmar(e.id)} title="Eliminar" aria-label={`Eliminar ${tituloDe(e)}`}
                        className="grid h-9 w-9 place-items-center rounded-md text-zinc-500 hover:bg-steel hover:text-magenta-neon"><Icon name="trash" className="h-4 w-4" /></button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
