import type { ConfigEjercicio, PizarraEjercicio } from '../../lib/ejercicios/types';
import { colorFicha, sincronizar } from '../../lib/ejercicios/pizarra';
import { MD_INFO } from '../../lib/ejercicios/catalogos';
import { COLORS, STROKES } from '../../lib/geometry';
import { FiguraSvg } from './FiguraSvg';

/**
 * Vista previa chica del espacio de la tarea, a escala real (largo × ancho).
 * Si se pasa la pizarra, dibuja también las fichas; con `detalle`, además números, flechas y zonas pintadas.
 */
/** Colores de flecha más oscuros para imprimir sobre papel blanco. */
const TINTA: Record<string, string> = { pase: '#0369A1', conduccion: '#0369A1', desmarque: '#15803D', salto: '#BE185D', cobertura: '#404040', basculacion: '#0369A1', sombra: '#BE185D' };

export function MiniCancha({ c, pizarra, className = '', detalle = false, claro = false }: {
  c: ConfigEjercicio; pizarra?: PizarraEjercicio | null; className?: string; detalle?: boolean; claro?: boolean;   // claro = versión para imprimir
}) {
  const piz = pizarra !== undefined ? sincronizar(pizarra, c) : null;
  const L = c.espacio.largo, W = c.espacio.ancho;
  const pad = Math.max(L, W) * 0.06;
  const col = claro ? '#222' : MD_INFO[c.md].color;
  const tinta = (k: string, color: string) => (claro ? TINTA[k] ?? '#333' : color);
  const sw = Math.max(L, W) / 140;
  return (
    <svg viewBox={`${-pad} ${-pad} ${L + pad * 2} ${W + pad * 2 + (detalle && piz?.fichas.some((f) => f.y > 1.02) ? W * 0.12 * Math.max(1, c.equipos - 2) : 0)}`} className={'block rounded-lg ' + (claro ? 'bg-white' : 'bg-[#0B0B0E]') + ' ' + className} aria-hidden>
      <rect x={0} y={0} width={L} height={W} fill={claro ? '#F3F7F2' : '#121217'} stroke={claro ? '#333' : 'rgba(250,250,250,.55)'} strokeWidth={sw} />
      <line x1={L / 2} y1={0} x2={L / 2} y2={W} stroke={claro ? 'rgba(0,0,0,.35)' : 'rgba(250,250,250,.25)'} strokeWidth={sw} strokeDasharray={`${sw * 4} ${sw * 3}`} />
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
      {claro && detalle && [1, 2, 3].map((i) => <line key={'v' + i} x1={(i * L) / 4} y1={0} x2={(i * L) / 4} y2={W} stroke="rgba(0,0,0,.12)" strokeWidth={sw * 0.6} />)}
      {claro && detalle && [1, 2, 3].map((i) => <line key={'h' + i} x1={0} y1={(i * W) / 4} x2={L} y2={(i * W) / 4} stroke="rgba(0,0,0,.12)" strokeWidth={sw * 0.6} />)}
      {detalle && piz && Object.entries(piz.zonas).map(([z, color]) => {
        const n = Number(z) - 1;
        return <rect key={z} x={(Math.floor(n / 4) * L) / 4} y={((n % 4) * W) / 4} width={L / 4} height={W / 4} fill={COLORS[color]} opacity={0.18} />;
      })}
      {piz?.figuras?.map((f) => <FiguraSvg key={f.id} f={f} L={L} W={W} grosor={sw * (detalle ? 1 : 0.8)} claro={claro} />)}
      {detalle && piz && (
        <defs>
          {Object.entries(STROKES).map(([k, st]) => (
            <marker key={k} id={`mc-${k}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M0 0L10 5L0 10z" fill={tinta(k, st.color)} /></marker>
          ))}
        </defs>
      )}
      {detalle && piz?.flechas.map((f) => {
        const st = STROKES[f.kind], k = Math.max(L, W) / 105;
        return <line key={f.id} x1={f.a.x * L} y1={f.a.y * W} x2={f.b.x * L} y2={f.b.y * W} stroke={tinta(f.kind, st.color)} strokeWidth={Math.max(0.12, st.width * k * 1.6)}
          strokeDasharray={st.dash ? st.dash.split(' ').map((n) => Number(n) * k * 1.6).join(' ') : undefined} markerEnd={st.arrow ? `url(#mc-${f.kind})` : undefined} strokeLinecap="round" />;
      })}
      {piz?.fichas.filter((f) => detalle || f.y <= 1.02).map((f) => {
        const R = Math.max(L, W) * (detalle ? 0.021 : 0.018);
        return (
          <g key={f.id}>
            <circle cx={f.x * L} cy={f.y * W} r={R} fill={f.grupo === 'arquero' ? '#15151A' : colorFicha(c, f)} stroke={f.grupo === 'arquero' ? colorFicha(c, f) : claro ? '#222' : undefined} strokeWidth={Math.max(L, W) * 0.006} />
            {detalle && (
              <text x={f.x * L} y={f.y * W} textAnchor="middle" dominantBaseline="central" fontSize={R * 1.05} fontWeight={700}
                fill={f.grupo === 'arquero' ? colorFicha(c, f) : '#0A0A0A'} fontFamily="JetBrains Mono, monospace">
                {f.grupo === 'arquero' ? 'A' : f.grupo === 'comodin' ? 'C' : f.num}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
