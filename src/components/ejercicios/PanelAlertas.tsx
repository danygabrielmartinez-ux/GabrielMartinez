import type { Ejercicio } from '../../lib/ejercicios/types';
import { alertasDe, type Nivel } from '../../lib/ejercicios/alertas';
import { METODOLOGIA, fmtRango } from '../../lib/ejercicios/metodologia';
import { MD_INFO } from '../../lib/ejercicios/catalogos';

const ESTILO: Record<Nivel, { color: string; icono: string; nombre: string }> = {
  peligro: { color: '#FF2A85', icono: '⚠', nombre: 'Riesgo' },
  aviso: { color: '#FFB020', icono: '!', nombre: 'Revisar' },
  info: { color: '#00F0FF', icono: 'i', nombre: 'Sugerencia' },
};

/** Semáforo de carga: compara la tarea con los criterios del día y ofrece arreglos en un clic. */
export function PanelAlertas({ ejercicio, onChange }: { ejercicio: Ejercicio; onChange: (e: Ejercicio) => void }) {
  const alertas = alertasDe(ejercicio);
  const c = ejercicio.config, m = METODOLOGIA[c.md], col = MD_INFO[c.md].color;
  return (
    <section className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4" aria-label="Alertas de carga">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold text-snow">Control de carga</h3>
        {alertas.some((a) => a.nivel !== 'info')
          ? <span className="text-[13px] text-[#FFB020]">{alertas.filter((a) => a.nivel !== 'info').length} para revisar</span>
          : <span className="text-[13px] text-lime-neon">✓ Acorde a {c.md}</span>}
      </div>

      <div className="rounded-xl border p-2.5 text-[13px]" style={{ borderColor: col + '66', background: col + '0D' }}>
        <p className="font-semibold" style={{ color: col }}>{c.md} · {m.nombre}</p>
        <p className="text-zinc-300">{m.objetivoFisico}.</p>
        <p className="mt-1 font-mono text-[12px] text-zinc-400">
          {fmtRango(m.m2PorJugador, ' m²/j')} · RPE {fmtRango(m.rpe)} · {fmtRango(m.volumenMin, ' min')}
        </p>
        <p className="text-[12px] text-zinc-400">{m.oposicion}.</p>
      </div>

      {alertas.length > 0 && (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {alertas.map((a) => {
            const st = ESTILO[a.nivel];
            return (
              <li key={a.id} className="flex gap-2.5 rounded-xl border bg-void/60 p-2.5 text-[13px]" style={{ borderColor: st.color + '66' }}>
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-void" style={{ background: st.color }} aria-label={st.nombre}>{st.icono}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className="text-zinc-200">{a.texto}</p>
                  {a.arreglo && (
                    <button onClick={() => onChange(a.arreglo!.aplicar(ejercicio))}
                      className="self-start rounded-md border px-2 py-1 text-[12px] font-semibold hover:bg-white/5" style={{ borderColor: st.color + '99', color: st.color }}>
                      {a.arreglo.etiqueta}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
