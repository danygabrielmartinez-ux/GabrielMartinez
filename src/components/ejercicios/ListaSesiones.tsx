import { useState } from 'react';
import type { Ejercicio, Sesion } from '../../lib/ejercicios/types';
import { MD_INFO } from '../../lib/ejercicios/catalogos';
import { ROL_INFO, fmtFecha, ordenados, rpeBloque, tituloSesion, totales } from '../../lib/ejercicios/sesiones';
import { rpeColor } from './FormularioConfig';
import { Icon } from '../Icon';

interface Props {
  sesiones: Sesion[];
  ejercicios: Ejercicio[];
  onNueva: () => void;
  onAbrir: (id: string) => void;
  onEliminar: (id: string) => void;
}

/** Lista de sesiones, de la más reciente a la más vieja. */
export function ListaSesiones({ sesiones, ejercicios, onNueva, onAbrir, onEliminar }: Props) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const lista = [...sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.actualizadoEl ?? '').localeCompare(a.actualizadoEl ?? ''));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-snow sm:text-3xl">Sesiones</h2>
          <p className="text-[13px] text-zinc-400">Armá la sesión del día: Activación → Principal → Reducido → Vuelta a la calma, con tiempo y carga total.</p>
        </div>
        <button onClick={onNueva} className="btn-primary"><Icon name="plus" />Nueva sesión</button>
      </div>

      {lista.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <p className="font-display text-xl font-semibold text-snow">Todavía no hay sesiones</p>
          <p className="max-w-md text-sm text-zinc-400">Creá una sesión y sumá ejercicios de tu biblioteca o bloques libres. La app suma los minutos y la carga, y te avisa si no cuadra con el día.</p>
          <button onClick={onNueva} className="btn-primary"><Icon name="plus" />Crear la primera sesión</button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Sesiones guardadas">
          {lista.map((s) => {
            const t = totales(s, ejercicios), col = MD_INFO[s.md].color;
            return (
              <li key={s.id} className="glass flex flex-col gap-2 rounded-2xl p-3">
                <button onClick={() => onAbrir(s.id)} className="flex flex-col gap-2 text-left" aria-label={`Abrir ${tituloSesion(s)}`}>
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="rounded-md border px-1.5 py-0.5 font-mono font-semibold" style={{ borderColor: col + '99', color: col }}>{s.md}</span>
                    <span className="text-zinc-400">{fmtFecha(s.fecha)}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-snow">{tituloSesion(s)}</h3>
                  <div className="flex h-10 items-end gap-0.5 rounded-md bg-void/60 p-1" aria-hidden>
                    {ordenados(s).map((b) => (
                      <div key={b.id} className="flex h-full min-w-[4px] flex-col justify-end" style={{ flexGrow: b.minutos, flexBasis: 0 }}>
                        <div className="rounded-t-sm" style={{ height: `${rpeBloque(b, ejercicios) * 10}%`, background: ROL_INFO[b.rol].color, opacity: 0.8 }} />
                      </div>
                    ))}
                  </div>
                  <p className="font-mono text-[12px] text-zinc-400">
                    {s.bloques.length} bloques · {t.minutos} min · <span style={{ color: rpeColor(Math.round(t.rpeMedio)) }}>{Math.round(t.ua)} UA</span>
                  </p>
                </button>
                <div className="mt-auto flex items-center justify-end gap-1 border-t border-steel pt-2">
                  {confirmar === s.id ? (
                    <span className="flex items-center gap-1 text-[13px]">
                      ¿Eliminar?
                      <button onClick={() => { onEliminar(s.id); setConfirmar(null); }} className="rounded px-2 py-1 font-semibold text-magenta-neon hover:bg-magenta-neon/10">Sí</button>
                      <button onClick={() => setConfirmar(null)} className="rounded px-2 py-1 text-zinc-400 hover:text-snow">No</button>
                    </span>
                  ) : (
                    <>
                      <button onClick={() => onAbrir(s.id)} className="flex h-9 items-center gap-1 rounded-md px-2 text-[13px] text-zinc-300 hover:bg-steel hover:text-snow"><Icon name="pencil" className="h-4 w-4" />Editar</button>
                      <button onClick={() => setConfirmar(s.id)} aria-label={`Eliminar ${tituloSesion(s)}`} className="grid h-9 w-9 place-items-center rounded-md text-zinc-500 hover:bg-steel hover:text-magenta-neon"><Icon name="trash" className="h-4 w-4" /></button>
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
