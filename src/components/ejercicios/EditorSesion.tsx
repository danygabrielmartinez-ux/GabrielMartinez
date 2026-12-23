import { useMemo, useState } from 'react';
import type { BloqueSesion, Ejercicio, RolBloque, Sesion } from '../../lib/ejercicios/types';
import { MD_DIAS } from '../../lib/ejercicios/types';
import { FASE_INFO, MD_INFO } from '../../lib/ejercicios/catalogos';
import { METODOLOGIA, SESION_MD, fmtRango } from '../../lib/ejercicios/metodologia';
import {
  ROLES_BLOQUE, ROL_INFO, alertasSesion, bloqueEjercicio, bloqueLibre, ordenados, rpeBloque, tituloSesion, totales,
} from '../../lib/ejercicios/sesiones';
import { m2PorJugador, tituloDe } from '../../lib/ejercicios/biblioteca';
import { rpeColor, Numero } from './FormularioConfig';
import { MiniCancha } from './MiniCancha';
import { Icon } from '../Icon';
import { ModoCampo } from './ModoCampo';
import { Compartir } from './Compartir';
import { RESULTADO_INFO, conEvaluacion, evaluacionNueva } from '../../lib/ejercicios/evaluacion';
import type { Evaluacion, Resultado } from '../../lib/ejercicios/types';
import { tramosSesion } from '../../lib/ejercicios/campo';

interface Props {
  sesion: Sesion;
  ejercicios: Ejercicio[];
  onChange: (s: Sesion) => void;
  onVolver: () => void;
  onEliminar: () => void;
  onDuplicar: () => void;
  onAbrirEjercicio: (id: string) => void;
  onEjercicioChange: (e: Ejercicio) => void;   // para guardar evaluaciones rápidas
}

/** Arma una sesión por bloques con tiempo total, carga y alertas. */
export function EditorSesion({ sesion: s, ejercicios, onChange, onVolver, onEliminar, onDuplicar, onAbrirEjercicio, onEjercicioChange }: Props) {
  const [eligiendo, setEligiendo] = useState<RolBloque | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [campo, setCampo] = useState(false);
  const [compartir, setCompartir] = useState(false);
  const set = (patch: Partial<Sesion>) => onChange({ ...s, ...patch, actualizadoEl: new Date().toISOString() });
  const setBloques = (bloques: BloqueSesion[]) => set({ bloques });
  const setBloque = (id: string, patch: Partial<BloqueSesion>) => setBloques(s.bloques.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const t = totales(s, ejercicios);
  const alertas = alertasSesion(s, ejercicios);
  const ref = SESION_MD[s.md];
  const lista = ordenados(s);

  /** Mueve un bloque dentro de su rol. */
  const mover = (id: string, dir: -1 | 1) => {
    const b = s.bloques.find((x) => x.id === id)!;
    const mismos = s.bloques.filter((x) => x.rol === b.rol);
    const i = mismos.indexOf(b), j = i + dir;
    if (j < 0 || j >= mismos.length) return;
    const otro = mismos[j];
    setBloques(s.bloques.map((x) => (x.id === b.id ? otro : x.id === otro.id ? b : x)));
  };

  return (
    <div className="flex flex-col gap-4">
      {compartir && <Compartir tipo="sesion" sesion={s} ejercicios={ejercicios} onCerrar={() => setCompartir(false)} />}
      {campo && <ModoCampo titulo={tituloSesion(s)} tramos={tramosSesion(s, ejercicios)} onCerrar={() => setCampo(false)}
        onEvaluar={() => { setCampo(false); setTimeout(() => document.getElementById('se-evaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }} />}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={onVolver} className="btn-ghost"><Icon name="back" />Sesiones</button>
        <span className="text-[13px] text-lime-neon" role="status">● Guardada automáticamente</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => setCampo(true)} disabled={!s.bloques.length} className="btn-ghost !border-lime-neon/60 !text-lime-neon disabled:opacity-40" id="se-campo-btn"><Icon name="clock" />Modo Campo</button>
          <button onClick={() => setCompartir(true)} className="btn-ghost" id="se-compartir"><Icon name="download" />Ficha A4 · WhatsApp</button>
          <button onClick={onDuplicar} className="btn-ghost"><Icon name="copy" />Duplicar</button>
          {confirmarBorrar ? (
            <span className="flex items-center gap-1 rounded-lg border border-magenta-neon/60 px-2 text-sm">
              ¿Eliminar la sesión?
              <button onClick={onEliminar} className="rounded px-2 py-1 font-semibold text-magenta-neon hover:bg-magenta-neon/10">Sí</button>
              <button onClick={() => setConfirmarBorrar(false)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">No</button>
            </span>
          ) : (
            <button onClick={() => setConfirmarBorrar(true)} className="btn-ghost"><Icon name="trash" />Eliminar</button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* datos */}
          <section className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-5">
            <input id="se-titulo" value={s.titulo} onChange={(e) => set({ titulo: e.target.value })} placeholder={tituloSesion({ ...s, titulo: '' })}
              className="rounded-lg border border-transparent bg-transparent px-1 py-1 font-display text-xl font-semibold text-snow placeholder:text-zinc-500 hover:border-steel focus:border-cyan-neon/70 sm:text-2xl" />
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-[12px] text-zinc-400">
                Fecha
                <input id="se-fecha" type="date" value={s.fecha} onChange={(e) => set({ fecha: e.target.value })}
                  className="h-10 rounded-lg border border-steel bg-graphite px-2 text-sm text-snow [color-scheme:dark]" />
              </label>
              <div className="flex flex-col gap-1 text-[12px] text-zinc-400">
                Día del microciclo
                <div className="flex flex-wrap gap-1">
                  {MD_DIAS.map((md) => {
                    const on = s.md === md, col = MD_INFO[md].color;
                    return (
                      <button key={md} onClick={() => set({ md })} aria-pressed={on} title={MD_INFO[md].desc}
                        className={'h-10 rounded-lg border px-3 font-mono text-sm transition ' + (on ? 'font-semibold' : 'border-steel text-zinc-400 hover:text-snow')}
                        style={on ? { borderColor: col, color: col, background: col + '14' } : undefined}>{md}</button>
                    );
                  })}
                </div>
              </div>
            </div>
            <p className="text-[13px] text-zinc-400">{s.md} · {METODOLOGIA[s.md].objetivoFisico}.</p>
            <p className="font-mono text-sm text-snow lg:hidden" aria-hidden>
              Total: {t.minutos} min · <span style={{ color: rpeColor(Math.round(t.rpeMedio)) }}>{Math.round(t.ua)} UA</span>
              {alertas.length > 0 && <span className="text-[#FFB020]"> · {alertas.length} aviso{alertas.length > 1 ? 's' : ''} (ver resumen abajo)</span>}
            </p>
          </section>

          {/* bloques por rol */}
          {ROLES_BLOQUE.map((rol) => {
            const info = ROL_INFO[rol];
            const bloques = s.bloques.filter((b) => b.rol === rol);
            return (
              <section key={rol} className="glass flex flex-col gap-2 rounded-2xl p-3 sm:p-4" aria-label={info.label}
                style={{ borderLeft: `3px solid ${info.color}` }}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold" style={{ color: info.color }}>{info.label}</h3>
                  <span className="text-[12px] text-zinc-500">{info.ayuda}</span>
                </div>

                {bloques.map((b, i) => {
                  const e = b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : null;
                  const rpe = rpeBloque(b, ejercicios);
                  return (
                    <div key={b.id} className="flex flex-col gap-2 rounded-xl border border-steel bg-void/50 p-2.5 sm:flex-row sm:items-center">
                      {e ? (
                        <button onClick={() => onAbrirEjercicio(e.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" title="Abrir el ejercicio">
                          <MiniCancha c={e.config} pizarra={e.pizarra} className="h-12 w-16 shrink-0" />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-snow hover:underline">{tituloDe(e)}</span>
                            <span className="block font-mono text-[12px] text-zinc-400">
                              <span style={{ color: MD_INFO[e.config.md].color }}>{e.config.md}</span> · {FASE_INFO[e.config.fase]} · {Math.round(m2PorJugador(e.config))} m²/j
                            </span>
                          </span>
                        </button>
                      ) : b.ejercicioId ? (
                        <p className="flex-1 text-sm text-magenta-neon">Ejercicio eliminado de la biblioteca</p>
                      ) : (
                        <input value={b.texto ?? ''} onChange={(ev) => setBloque(b.id, { texto: ev.target.value })} placeholder="Descripción del bloque"
                          aria-label={`Descripción de ${info.label}`}
                          className="h-10 w-full min-w-0 shrink-0 rounded-lg border border-steel bg-graphite px-2.5 text-sm text-snow placeholder:text-zinc-600 sm:w-auto sm:flex-1" />
                      )}
                      <div className="flex items-center gap-2">
                        <div className="w-28"><Numero id={`min-${b.id}`} value={b.minutos} min={1} max={120} sufijo="min" onChange={(v) => setBloque(b.id, { minutos: v })} /></div>
                        {e ? (
                          <span className="w-16 text-center font-mono text-sm" style={{ color: rpeColor(rpe) }} title="RPE del ejercicio">RPE {rpe}</span>
                        ) : (
                          <select value={b.rpe} onChange={(ev) => setBloque(b.id, { rpe: Number(ev.target.value) })} aria-label="RPE del bloque"
                            className="h-10 w-16 rounded-lg border border-steel bg-graphite px-1 font-mono text-sm" style={{ color: rpeColor(b.rpe) }}>
                            {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        )}
                        <div className="flex">
                          <button onClick={() => mover(b.id, -1)} disabled={i === 0} aria-label="Subir" className="grid h-9 w-7 place-items-center rounded text-zinc-500 hover:text-snow disabled:opacity-20">↑</button>
                          <button onClick={() => mover(b.id, 1)} disabled={i === bloques.length - 1} aria-label="Bajar" className="grid h-9 w-7 place-items-center rounded text-zinc-500 hover:text-snow disabled:opacity-20">↓</button>
                          <button onClick={() => setBloques(s.bloques.filter((x) => x.id !== b.id))} aria-label="Quitar bloque"
                            className="grid h-9 w-9 place-items-center rounded text-zinc-500 hover:text-magenta-neon"><Icon name="close" className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {eligiendo === rol ? (
                  <SelectorEjercicio ejercicios={ejercicios} md={s.md} rol={rol}
                    onElegir={(e) => { setBloques([...s.bloques, bloqueEjercicio(rol, e)]); setEligiendo(null); }}
                    onCerrar={() => setEligiendo(null)} />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setEligiendo(rol)} className="flex h-9 items-center gap-1 rounded-lg border border-steel px-2.5 text-[13px] text-zinc-300 hover:text-snow">
                      <Icon name="plus" className="h-4 w-4" />Ejercicio de la biblioteca
                    </button>
                    <button onClick={() => setBloques([...s.bloques, bloqueLibre(rol, '', rol === 'vuelta_calma' ? 10 : 12, rol === 'vuelta_calma' ? 2 : 4)])}
                      className="flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] text-zinc-400 hover:text-snow">
                      <Icon name="pencil" className="h-4 w-4" />Bloque libre
                    </button>
                  </div>
                )}
              </section>
            );
          })}

          <EvaluacionRapida sesion={s} ejercicios={ejercicios} onEjercicioChange={onEjercicioChange} onAbrirEjercicio={onAbrirEjercicio} />

          <label className="flex flex-col gap-1 text-[13px] text-zinc-400">
            Notas de la sesión
            <textarea value={s.notas ?? ''} onChange={(e) => set({ notas: e.target.value })} rows={2} placeholder="Ausentes, lesionados, material especial, horario…"
              className="resize-y rounded-lg border border-steel bg-graphite px-3 py-2 text-base text-snow placeholder:text-zinc-600" />
          </label>
        </div>

        {/* resumen de carga */}
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <section className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4" aria-label="Resumen de la sesión">
            <h3 className="font-display text-lg font-semibold text-snow">Resumen de la sesión</h3>
            <dl className="grid grid-cols-3 gap-2">
              <Dato label="Tiempo total" valor={`${t.minutos} min`} sub={fmtRango(ref.minutos, ' min')} id="se-total" />
              <Dato label="Carga" valor={`${Math.round(t.ua)} UA`} sub={fmtRango(ref.ua, ' UA')} color={rpeColor(Math.round(t.rpeMedio))} id="se-ua" />
              <Dato label="RPE medio" valor={t.rpeMedio ? t.rpeMedio.toFixed(1) : '—'} sub={`objetivo ${fmtRango(METODOLOGIA[s.md].rpe)}`} color={rpeColor(Math.round(t.rpeMedio))} />
            </dl>

            {/* perfil de la sesión: ancho = minutos, alto = RPE */}
            {lista.length > 0 && (
              <div>
                <p className="mb-1 text-[12px] text-zinc-500">Perfil de carga (ancho = minutos · alto = RPE)</p>
                <div className="flex h-28 items-end gap-0.5 rounded-lg border border-steel bg-void/60 p-1.5" role="img" aria-label="Perfil de carga de la sesión">
                  {lista.map((b) => {
                    const rpe = rpeBloque(b, ejercicios);
                    return (
                      <div key={b.id} className="flex h-full min-w-[6px] flex-col justify-end" style={{ flexGrow: b.minutos, flexBasis: 0 }}
                        title={`${ROL_INFO[b.rol].label} · ${b.minutos} min · RPE ${rpe}`}>
                        <div className="rounded-t" style={{ height: `${rpe * 10}%`, background: ROL_INFO[b.rol].color, opacity: 0.85 }} />
                      </div>
                    );
                  })}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-zinc-400">
                  {ROLES_BLOQUE.map((r) => {
                    const min = s.bloques.filter((b) => b.rol === r).reduce((a, b) => a + b.minutos, 0);
                    return min ? <li key={r} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ROL_INFO[r].color }} />{ROL_INFO[r].label} {min}′</li> : null;
                  })}
                </ul>
              </div>
            )}

            {alertas.length ? (
              <ul className="flex flex-col gap-1.5" aria-live="polite">
                {alertas.map((a, i) => (
                  <li key={i} className="rounded-lg border px-2.5 py-1.5 text-[13px]"
                    style={{ borderColor: (a.nivel === 'peligro' ? '#FF2A85' : a.nivel === 'aviso' ? '#FFB020' : '#00F0FF') + '77', color: a.nivel === 'info' ? '#d4d4d8' : a.nivel === 'peligro' ? '#FF2A85' : '#FFB020' }}>
                    {a.texto}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-lime-neon">✓ Sesión acorde a {s.md}</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Dato({ label, valor, sub, color, id }: { label: string; valor: string; sub?: string; color?: string; id?: string }) {
  return (
    <div className="rounded-xl border border-steel bg-void/60 p-2.5">
      <dt className="text-[12px] text-zinc-400">{label}</dt>
      <dd id={id} className="font-mono text-lg font-semibold leading-tight" style={{ color: color ?? '#FAFAFA' }}>{valor}</dd>
      {sub && <dd className="text-[11px] text-zinc-500">{sub}</dd>}
    </div>
  );
}

/** Buscador de ejercicios para agregar a un bloque. Primero los del mismo MD. */
function SelectorEjercicio({ ejercicios, md, rol, onElegir, onCerrar }: {
  ejercicios: Ejercicio[]; md: Sesion['md']; rol: RolBloque; onElegir: (e: Ejercicio) => void; onCerrar: () => void;
}) {
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const t = n(q.trim());
    return ejercicios
      .filter((e) => !t || n(`${e.titulo} ${e.objetivo} ${e.etiquetas.join(' ')}`).includes(t))
      .sort((a, b) => Number(b.config.md === md) - Number(a.config.md === md) || Number(b.favorito) - Number(a.favorito));
  }, [ejercicios, q, md]);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-cyan-neon/40 bg-void/70 p-2.5">
      <div className="flex items-center gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar ejercicio para ${ROL_INFO[rol].label.toLowerCase()}…`}
          aria-label="Buscar ejercicio" className="h-9 min-w-0 flex-1 rounded-lg border border-steel bg-graphite px-2.5 text-sm text-snow placeholder:text-zinc-600" />
        <button onClick={onCerrar} className="h-9 px-2 text-[13px] text-zinc-400 hover:text-snow">Cancelar</button>
      </div>
      {ejercicios.length === 0 ? (
        <p className="text-[13px] text-zinc-400">La biblioteca está vacía: creá ejercicios en la pestaña Ejercicios.</p>
      ) : lista.length === 0 ? (
        <p className="text-[13px] text-zinc-400">Ningún ejercicio coincide.</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto" aria-label="Elegir ejercicio">
          {lista.map((e) => (
            <li key={e.id}>
              <button onClick={() => onElegir(e)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-steel">
                <MiniCancha c={e.config} pizarra={e.pizarra} className="h-9 w-12 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-snow">{e.favorito ? '★ ' : ''}{tituloDe(e)}</span>
                  <span className="block font-mono text-[11px] text-zinc-400">
                    <span style={{ color: MD_INFO[e.config.md].color }}>{e.config.md}</span> · {e.config.volumenMin}′ · RPE {e.config.rpeObjetivo} · {FASE_INFO[e.config.fase]}
                  </span>
                </span>
                {e.config.md === md && <span className="shrink-0 rounded bg-lime-neon/10 px-1.5 text-[11px] text-lime-neon">{md} ✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Evaluación rápida de cada ejercicio de la sesión: ¿funcionó? y estrellas, en un toque. */
function EvaluacionRapida({ sesion: s, ejercicios, onEjercicioChange, onAbrirEjercicio }: {
  sesion: Sesion; ejercicios: Ejercicio[]; onEjercicioChange: (e: Ejercicio) => void; onAbrirEjercicio: (id: string) => void;
}) {
  const vinculados = ordenados(s)
    .map((b) => (b.ejercicioId ? ejercicios.find((x) => x.id === b.ejercicioId) : undefined))
    .filter((e, i, arr): e is Ejercicio => !!e && arr.indexOf(e) === i);
  if (!vinculados.length) return null;
  const actualizar = (e: Ejercicio, patch: Partial<Evaluacion>) => {
    const previa = e.evaluaciones.find((v) => v.sesionId === s.id) ?? evaluacionNueva(s.fecha, s.id);
    onEjercicioChange(conEvaluacion(e, { ...previa, ...patch }));
  };
  return (
    <section id="se-evaluacion" className="glass flex flex-col gap-2 rounded-2xl p-3 sm:p-4" aria-label="Evaluación rápida">
      <div>
        <h3 className="font-display text-base font-semibold text-snow">Evaluación rápida</h3>
        <p className="text-[12px] text-zinc-500">Después de entrenar: ¿funcionó cada ejercicio? Se guarda en la ficha del ejercicio (ahí podés agregar ajustes y notas por voz).</p>
      </div>
      {vinculados.map((e) => {
        const v = e.evaluaciones.find((x) => x.sesionId === s.id);
        return (
          <div key={e.id} className="flex flex-col gap-2 rounded-xl border border-steel bg-void/50 p-2.5 sm:flex-row sm:items-center">
            <button onClick={() => onAbrirEjercicio(e.id)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-snow hover:underline">{tituloDe(e)}</button>
            <div className="flex flex-wrap items-center gap-1">
              {(Object.keys(RESULTADO_INFO) as Resultado[]).map((k) => {
                const on = v?.funciono === k, info = RESULTADO_INFO[k];
                return (
                  <button key={k} onClick={() => actualizar(e, { funciono: on ? null : k })} aria-pressed={on} aria-label={`${info.label}: ${tituloDe(e)}`}
                    className={'h-9 rounded-lg border px-2 text-[12px] font-semibold ' + (on ? '' : 'border-steel text-zinc-400 hover:text-snow')}
                    style={on ? { borderColor: info.color, color: info.color, background: info.color + '18' } : undefined}>{info.label}</button>
                );
              })}
              <span className="ml-1 flex">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} onClick={() => actualizar(e, { estrellas: v?.estrellas === n ? 0 : n })} aria-label={`${n} estrellas`}
                    className={'grid h-9 w-7 place-items-center text-xl ' + (v && n <= v.estrellas ? 'text-[#FFB020]' : 'text-zinc-700 hover:text-zinc-500')}>★</button>
                ))}
              </span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
