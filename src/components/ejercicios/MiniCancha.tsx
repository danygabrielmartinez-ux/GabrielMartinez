import type { ConfigEjercicio, PizarraEjercicio } from '../../lib/ejercicios/types';
import { colorFicha, sincronizar } from '../../lib/ejercicios/pizarra';
import { MD_INFO } from '../../lib/ejercicios/catalogos';

/**
 * Vista previa chica del espacio de la tarea, a escala real (largo × ancho).
 * Si se pasa la pizarra, dibuja también las fichas.
 */
export function MiniCancha({ c, pizarra, className = '' }: { c: ConfigEjercicio; pizarra?: PizarraEjercicio | null; className?: string }) {
  const L = c.espacio.largo, W = c.espacio.ancho;
  const pad = Math.max(L, W) * 0.06;
  const col = MD_INFO[c.md].color;
  const sw = Math.max(L, W) / 140;
  return (
    <svg viewBox={`${-pad} ${-pad} ${L + pad * 2} ${W + pad * 2}`} className={'block rounded-lg bg-[#0B0B0E] ' + className} aria-hidden>
      <rect x={0} y={0} width={L} height={W} fill="#121217" stroke="rgba(250,250,250,.55)" strokeWidth={sw} />
      <line x1={L / 2} y1={0} x2={L / 2} y2={W} stroke="rgba(250,250,250,.25)" strokeWidth={sw} strokeDasharray={`${sw * 4} ${sw * 3}`} />
      {c.material.arcos.grandes > 0 && (
        <>
          <rect x={-sw * 3} y={W / 2 - 3.66} width={sw * 3} height={7.32} fill={col} />
          {c.material.arcos.grandes > 1 && <rect x={L} y={W / 2 - 3.66} width={sw * 3} height={7.32} fill={col} />}
        </>
      )}
      {c.material.arcos.mini > 0 && Array.from({ length: Math.min(4, c.material.arcos.mini) }, (_, i) => (
        <rect key={i} x={i % 2 ? L : -sw * 3} y={(W * (Math.floor(i / 2) + 1)) / (Math.ceil(Math.min(4, c.material.arcos.mini) / 2) + 1) - 1}
          width={sw * 3} height={2} fill={col} opacity={0.8} />
      ))}
      {pizarra !== undefined && sincronizar(pizarra, c).fichas.filter((f) => f.y <= 1.02).map((f) => (
        <circle key={f.id} cx={f.x * L} cy={f.y * W} r={Math.max(L, W) * 0.018} fill={f.grupo === 'arquero' ? '#15151A' : colorFicha(c, f)} stroke={f.grupo === 'arquero' ? colorFicha(c, f) : undefined} strokeWidth={Math.max(L, W) * 0.006} />
      ))}
    </svg>
  );
}
