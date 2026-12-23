import { useState } from 'react';
import type { Ejercicio } from '../../lib/ejercicios/types';
import { aplicarVariante, textoHistorial, VARIANTES, type TipoVariante } from '../../lib/ejercicios/variantes';
import { Icon } from '../Icon';

interface Props {
  ejercicio: Ejercicio;
  guardado: boolean;
  onChange: (e: Ejercicio) => void;
  onCrearCopia: (e: Ejercicio) => void;   // guarda la variante como ejercicio nuevo y lo abre
}

const ORDEN: TipoVariante[] = ['complejidad-', 'complejidad+', 'fisica-', 'fisica+'];

/** Cuatro botones para adaptar el ejercicio al instante, con deshacer e historial. */
export function PanelVariantes({ ejercicio: e, guardado, onChange, onCrearCopia }: Props) {
  const [enCopia, setEnCopia] = useState(false);
  const [ultimo, setUltimo] = useState<{ antes: Ejercicio; cambio: string; tipo: TipoVariante } | null>(null);
  const [nada, setNada] = useState<TipoVariante | null>(null);

  const aplicar = (tipo: TipoVariante) => {
    const r = aplicarVariante(e, tipo);
    if (!r) { setNada(tipo); setUltimo(null); return; }
    setNada(null);
    if (enCopia && guardado) {
      onCrearCopia(r.ejercicio);
      setUltimo(null);
    } else {
      setUltimo({ antes: e, cambio: r.cambio, tipo });
      onChange(r.ejercicio);
    }
  };

  const historial = e.historialVariantes.slice(-5).reverse();

  return (
    <section className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4" aria-label="Variantes">
      <div>
        <h3 className="font-display text-lg font-semibold text-snow">Variantes en un clic</h3>
        <p className="text-[13px] text-zinc-400">Adaptá la tarea en el momento. Cada clic aplica un cambio; si repetís, prueba con otro recurso.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {ORDEN.map((t) => {
          const v = VARIANTES[t];
          return (
            <button key={t} onClick={() => aplicar(t)} title={v.desc}
              className="flex min-h-[64px] flex-col items-start justify-center rounded-xl border bg-void/60 px-3 py-2 text-left transition hover:bg-white/[.04]"
              style={{ borderColor: v.color + '88' }}>
              <span className="font-semibold" style={{ color: v.color }}>{v.corto}</span>
              <span className="text-[11px] leading-tight text-zinc-400">{v.desc}</span>
            </button>
          );
        })}
      </div>

      <label className={'flex items-center gap-2 text-[13px] ' + (guardado ? 'text-zinc-300' : 'text-zinc-600')}>
        <input type="checkbox" checked={enCopia && guardado} disabled={!guardado} onChange={(ev) => setEnCopia(ev.target.checked)} className="h-4 w-4 accent-[#00F0FF]" />
        Crear la variante como ejercicio nuevo (el original queda igual)
        {!guardado && <span className="text-[12px]">· guardá primero</span>}
      </label>

      {ultimo && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-[13px]" role="status"
          style={{ borderColor: VARIANTES[ultimo.tipo].color + '77', color: VARIANTES[ultimo.tipo].color }}>
          <span className="min-w-0 flex-1">✓ {ultimo.cambio}</span>
          <button onClick={() => { onChange(ultimo.antes); setUltimo(null); }} className="flex items-center gap-1 rounded-md px-2 py-1 text-zinc-300 hover:bg-steel hover:text-snow">
            <Icon name="undo" className="h-4 w-4" />Deshacer
          </button>
        </div>
      )}
      {nada && <p className="text-[13px] text-zinc-400" role="status">No queda margen para «{VARIANTES[nada].label.toLowerCase()}» con esta configuración.</p>}

      {historial.length > 0 && (
        <details className="text-[13px] text-zinc-400">
          <summary className="cursor-pointer select-none text-zinc-300">Historial de variantes ({e.historialVariantes.length})</summary>
          <ul className="mt-1.5 flex flex-col gap-1 font-mono text-[12px]">
            {historial.map((h, i) => <li key={i}>{textoHistorial(h)}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
