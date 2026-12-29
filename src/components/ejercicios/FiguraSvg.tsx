import type { Figura } from '../../lib/ejercicios/types';
import { COLOR_FIGURA, formaFigura } from '../../lib/ejercicios/figuras';

/** Dibuja una figura de la pizarra (en pantalla o, con `claro`, para imprimir). */
export function FiguraSvg({ f, L, W, grosor, claro = false, fantasma = false }: {
  f: Figura; L: number; W: number; grosor: number; claro?: boolean; fantasma?: boolean;
}) {
  const col = claro ? COLOR_FIGURA[f.color].tinta : COLOR_FIGURA[f.color].pantalla;
  const esZona = f.tipo === 'zona';
  const props = {
    fill: esZona || f.relleno ? col : 'none',
    fillOpacity: esZona ? 0.2 : f.relleno ? 0.25 : 0,
    stroke: col,
    strokeWidth: grosor,
    strokeDasharray: esZona ? `${grosor * 4} ${grosor * 2.5}` : undefined,
    strokeLinejoin: 'round' as const,
    opacity: fantasma ? 0.7 : 1,
    style: { pointerEvents: 'none' as const },
  };
  const forma = formaFigura(f, L, W);
  if (forma.tipo === 'rect') return <rect x={forma.x} y={forma.y} width={forma.w} height={forma.h} rx={esZona ? grosor * 2 : 0} {...props} />;
  if (forma.tipo === 'elipse') return <ellipse cx={forma.cx} cy={forma.cy} rx={forma.rx} ry={forma.ry} {...props} />;
  return <polygon points={forma.puntos.map((p) => `${p.x},${p.y}`).join(' ')} {...props} />;
}
