import { useState, type ReactNode } from 'react';
import type { Ejercicio, Evaluacion, Resultado } from '../../lib/ejercicios/types';
import { AJUSTES_RAPIDOS, RESULTADO_INFO, conEvaluacion, evaluacionNueva, evaluacionVacia, resumenEvaluaciones } from '../../lib/ejercicios/evaluacion';
import { fmtFecha } from '../../lib/ejercicios/sesiones';
import { rpeColor } from './FormularioConfig';
import { BotonDictado } from './BotonDictado';
import { Icon } from '../Icon';

interface Props {
  ejercicio: Ejercicio;
  onChange: (e: Ejercicio) => void;
  abierto: boolean;                 // abrir el formulario de entrada (p. ej. al volver del Modo Campo)
  onAbierto: (v: boolean) => void;
}

/** Evaluación después del entrenamiento: ¿funcionó?, estrellas, RPE real, ajustes y notas (escritas o dictadas). */
export function PanelEvaluacion({ ejercicio: e, onChange, abierto, onAbierto }: Props) {
  const [borrador, setBorrador] = useState<Evaluacion>(() => evaluacionNueva());
  const [editando, setEditando] = useState<string | null>(null);   // id de una evaluación existente en edición
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const r = resumenEvaluaciones(e);
  const lista = [...e.evaluaciones].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const set = (patch: Partial<Evaluacion>) => setBorrador({ ...borrador, ...patch });

  const guardar = () => {
    if (evaluacionVacia(borrador)) return;
    onChange(conEvaluacion(e, borrador));
    setBorrador(evaluacionNueva());
    setEditando(null);
    onAbierto(false);
  };
  const cancelar = () => { setBorrador(evaluacionNueva()); setEditando(null); onAbierto(false); };

  return (
    <section id="ej-evaluacion" className="glass flex min-w-0 flex-col gap-4 rounded-2xl p-3 sm:p-5" aria-label="Evaluación">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-snow">Evaluación post-entreno</h3>
          <p className="text-[13px] text-zinc-400">¿Cómo salió en la cancha? Queda registrado para la próxima vez.</p>
        </div>
        {!abierto && <button onClick={() => onAbierto(true)} className="btn-primary"><Icon name="plus" />Evaluar</button>}
      </div>

      {/* resumen */}
      {r.cantidad > 0 && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Resumen de evaluaciones">
          <Dato label="Veces evaluado" valor={String(r.cantidad)} />
          <Dato label="Valoración" valor={r.estrellas !== null ? `★ ${r.estrellas.toFixed(1)}` : '—'} color="#FFB020" />
          <Dato label="Funcionó" valor={r.funciono !== null ? `${Math.round(r.funciono * 100)}%` : '—'} color="#39FF14" />
          <Dato label="RPE real promedio" valor={r.rpeReal !== null ? `${r.rpeReal.toFixed(1)} / obj. ${e.config.rpeObjetivo}` : '—'}
            color={r.rpeReal !== null ? rpeColor(Math.round(r.rpeReal)) : undefined} />
        </dl>
      )}
      {r.rpeReal !== null && Math.abs(r.rpeReal - e.config.rpeObjetivo) >= 2 && (
        <p className="rounded-lg border border-[#FFB020]/60 bg-[#FFB020]/[.06] px-3 py-2 text-[13px] text-[#FFB020]" role="status">
          El grupo lo vive {r.rpeReal > e.config.rpeObjetivo ? 'más duro' : 'más liviano'} de lo planificado (RPE {r.rpeReal.toFixed(1)} vs {e.config.rpeObjetivo}).
          Probá una {r.rpeReal > e.config.rpeObjetivo ? 'regresión' : 'progresión'} física en «Variantes en un clic».
        </p>
      )}

      {/* formulario */}
      {abierto && (
        <div className="flex flex-col gap-4 rounded-xl border border-cyan-neon/40 bg-void/50 p-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[12px] text-zinc-400">
              Fecha
              <input id="ev-fecha" type="date" value={borrador.fecha} onChange={(ev) => set({ fecha: ev.target.value })}
                className="h-10 rounded-lg border border-steel bg-graphite px-2 text-sm text-snow [color-scheme:dark]" />
            </label>
          </div>

          <Campo titulo="¿Funcionó?">
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(RESULTADO_INFO) as Resultado[]).map((k) => {
                const on = borrador.funciono === k, info = RESULTADO_INFO[k];
                return (
                  <button key={k} onClick={() => set({ funciono: on ? null : k })} aria-pressed={on}
                    className={'h-12 rounded-xl border text-sm font-semibold transition ' + (on ? '' : 'border-steel text-zinc-300 hover:text-snow')}
                    style={on ? { borderColor: info.color, color: info.color, background: info.color + '18' } : undefined}>
                    {info.label}
                  </button>
                );
              })}
            </div>
          </Campo>

          <Campo titulo="Valoración">
            <div className="flex gap-1" role="radiogroup" aria-label="Estrellas">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} role="radio" aria-checked={borrador.estrellas === n} aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
                  onClick={() => set({ estrellas: borrador.estrellas === n ? 0 : n })}
                  className={'grid h-12 w-12 place-items-center rounded-lg text-3xl transition hover:scale-110 ' + (n <= borrador.estrellas ? 'text-[#FFB020]' : 'text-zinc-700')}>
                  ★
                </button>
              ))}
            </div>
          </Campo>

          <Campo titulo={<>RPE real del grupo <span className="text-zinc-500">(objetivo {e.config.rpeObjetivo})</span></>}>
            <div className="flex gap-1" role="radiogroup" aria-label="RPE real">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button key={n} role="radio" aria-checked={borrador.rpeReal === n} onClick={() => set({ rpeReal: borrador.rpeReal === n ? null : n })}
                  className={'h-10 flex-1 rounded-md border font-mono text-sm ' + (borrador.rpeReal === n ? 'border-transparent font-bold text-void' : 'border-steel text-zinc-500 hover:text-snow')}
                  style={borrador.rpeReal === n ? { background: rpeColor(n) } : undefined}>{n}</button>
              ))}
            </div>
          </Campo>

          <Campo titulo="Ajustes para la próxima">
            <div className="flex flex-wrap gap-1.5">
              {AJUSTES_RAPIDOS.map((a) => {
                const on = borrador.ajustes.includes(a);
                return (
                  <button key={a} onClick={() => set({ ajustes: on ? borrador.ajustes.filter((x) => x !== a) : [...borrador.ajustes, a] })} aria-pressed={on}
                    className={'h-9 rounded-lg border px-2.5 text-[13px] transition ' + (on ? 'border-cyan-neon/80 bg-cyan-neon/10 font-semibold text-cyan-neon' : 'border-steel text-zinc-300 hover:text-snow')}>
                    {a}
                  </button>
                );
              })}
            </div>
            <input id="ev-ajuste" value={borrador.ajuste} onChange={(ev) => set({ ajuste: ev.target.value })} placeholder="Otro ajuste (ej.: los comodines solo pueden jugar a 1 toque)"
              className="mt-2 h-10 w-full rounded-lg border border-steel bg-graphite px-2.5 text-sm text-snow placeholder:text-zinc-600" />
          </Campo>

          <Campo titulo="Notas">
            <textarea id="ev-nota" value={borrador.nota} onChange={(ev) => set({ nota: ev.target.value })} rows={3}
              placeholder="Qué viste, quién se destacó, qué corregir… (podés dictarlo)"
              className="w-full resize-y rounded-lg border border-steel bg-graphite px-3 py-2 text-base text-snow placeholder:text-zinc-600" />
            <div className="mt-1.5"><BotonDictado texto={borrador.nota} onTexto={(nota) => setBorrador((b) => ({ ...b, nota }))} /></div>
          </Campo>

          <div className="flex flex-wrap gap-2">
            <button onClick={guardar} disabled={evaluacionVacia(borrador)} className="btn-primary disabled:opacity-40"><Icon name="check" />{editando ? 'Guardar cambios' : 'Guardar evaluación'}</button>
            <button onClick={cancelar} className="btn-ghost">Cancelar</button>
          </div>
        </div>
      )}

      {/* historial */}
      {lista.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Evaluaciones anteriores">
          {lista.map((v) => (
            <li key={v.id} className="flex flex-col gap-1 rounded-xl border border-steel bg-void/50 p-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] text-zinc-400">{fmtFecha(v.fecha)}</span>
                {v.funciono && <span className="rounded-md px-1.5 py-0.5 text-[12px] font-semibold" style={{ color: RESULTADO_INFO[v.funciono].color, background: RESULTADO_INFO[v.funciono].color + '18' }}>{RESULTADO_INFO[v.funciono].label}</span>}
                {v.estrellas > 0 && <span className="text-[#FFB020]" aria-label={`${v.estrellas} estrellas`}>{'★'.repeat(v.estrellas)}<span className="text-zinc-700">{'★'.repeat(5 - v.estrellas)}</span></span>}
                {v.rpeReal !== null && <span className="font-mono text-[12px]" style={{ color: rpeColor(v.rpeReal) }}>RPE {v.rpeReal}</span>}
                {v.sesionId && <span className="text-[12px] text-zinc-500">desde una sesión</span>}
                <span className="ml-auto flex items-center gap-1">
                  {confirmar === v.id ? (
                    <>
                      <span className="text-[12px]">¿Borrar?</span>
                      <button onClick={() => { onChange({ ...e, evaluaciones: e.evaluaciones.filter((x) => x.id !== v.id) }); setConfirmar(null); }} className="rounded px-2 py-0.5 text-[12px] font-semibold text-magenta-neon">Sí</button>
                      <button onClick={() => setConfirmar(null)} className="rounded px-2 py-0.5 text-[12px] text-zinc-400">No</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setBorrador(v); setEditando(v.id); onAbierto(true); }} aria-label="Editar evaluación" className="grid h-8 w-8 place-items-center rounded text-zinc-500 hover:text-snow"><Icon name="pencil" className="h-4 w-4" /></button>
                      <button onClick={() => setConfirmar(v.id)} aria-label="Borrar evaluación" className="grid h-8 w-8 place-items-center rounded text-zinc-500 hover:text-magenta-neon"><Icon name="trash" className="h-4 w-4" /></button>
                    </>
                  )}
                </span>
              </div>
              {(v.ajustes.length > 0 || v.ajuste) && (
                <p className="text-[13px] text-cyan-neon">Ajustar: {[...v.ajustes, v.ajuste].filter(Boolean).join(' · ')}</p>
              )}
              {v.nota && <p className="whitespace-pre-wrap text-[13px] text-zinc-300">{v.nota}</p>}
            </li>
          ))}
        </ul>
      ) : !abierto && <p className="text-[13px] text-zinc-500">Todavía no hay evaluaciones de este ejercicio.</p>}
    </section>
  );
}

function Campo({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-zinc-400">{titulo}</span>
      {children}
    </div>
  );
}

function Dato({ label, valor, color }: { label: string; valor: string; color?: string }) {
  return (
    <div className="rounded-xl border border-steel bg-void/60 p-2.5">
      <dt className="text-[12px] text-zinc-400">{label}</dt>
      <dd className="font-mono text-base font-semibold" style={{ color: color ?? '#FAFAFA' }}>{valor}</dd>
    </div>
  );
}
