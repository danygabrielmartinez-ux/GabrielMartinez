import { FIELD_H, FIELD_W } from '../lib/formations';
import { COLORS } from '../lib/geometry';
import type { ZoneColor } from '../lib/types';

const CW = FIELD_W / 4, CH = FIELD_H / 4;
const LINE = 'rgba(250,250,250,.72)';

/** Cancha 105×68 con grilla 4×4 (16 zonas). Columna = cuarto de cancha; mitad = 8 zonas. */
export function Pitch({ zones, showLabels, uid }: { zones: Record<string, ZoneColor>; showLabels: boolean; uid: string }) {
  const cells = Array.from({ length: 16 }, (_, i) => ({ n: i + 1, col: Math.floor(i / 4), row: i % 4 }));
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-turf`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16161B" />
          <stop offset="1" stopColor="#0E0E12" />
        </linearGradient>
        <pattern id={`${uid}-scan`} width="1" height="0.6" patternUnits="userSpaceOnUse">
          <rect width="1" height="0.08" fill="rgba(255,255,255,.025)" />
        </pattern>
      </defs>
      <rect x={-4} y={-4} width={FIELD_W + 8} height={FIELD_H + 8} fill="#0B0B0E" />
      <rect x={0} y={0} width={FIELD_W} height={FIELD_H} fill={`url(#${uid}-turf)`} />
      {/* franjas de corte de césped, una por cuarto: refuerzan la lectura de los 4 cuartos */}
      {[0, 2].map((c) => (
        <rect key={c} x={c * CW} y={0} width={CW} height={FIELD_H} fill="rgba(255,255,255,.018)" />
      ))}
      <rect x={0} y={0} width={FIELD_W} height={FIELD_H} fill={`url(#${uid}-scan)`} />

      {/* zonas iluminadas */}
      {cells.map(({ n, col, row }) => {
        const z = zones[String(n)];
        if (!z) return null;
        const c = COLORS[z];
        return (
          <g key={n} className={z === 'magenta' ? 'zone-pulse' : undefined}>
            <rect x={col * CW} y={row * CH} width={CW} height={CH} fill={c} fillOpacity={0.14} />
            <rect x={col * CW + 0.35} y={row * CH + 0.35} width={CW - 0.7} height={CH - 0.7} fill="none" stroke={c} strokeWidth={0.35} strokeOpacity={0.9} />
          </g>
        );
      })}

      {/* grilla 4×4 discontinua */}
      <g stroke="rgba(250,250,250,.22)" strokeWidth={0.18} strokeDasharray="0.9 0.9">
        {[1, 3].map((i) => <line key={`v${i}`} x1={i * CW} y1={0} x2={i * CW} y2={FIELD_H} />)}
        {[1, 2, 3].map((i) => <line key={`h${i}`} x1={0} y1={i * CH} x2={FIELD_W} y2={i * CH} />)}
      </g>

      {/* líneas reglamentarias */}
      <g fill="none" stroke={LINE} strokeWidth={0.28}>
        <rect x={0} y={0} width={FIELD_W} height={FIELD_H} />
        <line x1={FIELD_W / 2} y1={0} x2={FIELD_W / 2} y2={FIELD_H} />
        <circle cx={FIELD_W / 2} cy={FIELD_H / 2} r={9.15} />
        {/* áreas izquierda */}
        <rect x={0} y={13.84} width={16.5} height={40.32} />
        <rect x={0} y={24.84} width={5.5} height={18.32} />
        <path d="M16.5,26.69 A9.15,9.15 0 0,1 16.5,41.31" />
        {/* áreas derecha */}
        <rect x={FIELD_W - 16.5} y={13.84} width={16.5} height={40.32} />
        <rect x={FIELD_W - 5.5} y={24.84} width={5.5} height={18.32} />
        <path d={`M${FIELD_W - 16.5},26.69 A9.15,9.15 0 0,0 ${FIELD_W - 16.5},41.31`} />
        {/* arcos */}
        <rect x={-2} y={30.34} width={2} height={7.32} stroke={COLORS.cyan} strokeOpacity={0.9} />
        <rect x={FIELD_W} y={30.34} width={2} height={7.32} />
        {/* esquinas */}
        <path d="M0,1 A1,1 0 0,0 1,0 M104,0 A1,1 0 0,0 105,1 M0,67 A1,1 0 0,1 1,68 M104,68 A1,1 0 0,1 105,67" />
      </g>
      <g fill={LINE}>
        <circle cx={11} cy={FIELD_H / 2} r={0.32} />
        <circle cx={FIELD_W - 11} cy={FIELD_H / 2} r={0.32} />
        <circle cx={FIELD_W / 2} cy={FIELD_H / 2} r={0.32} />
      </g>

      {showLabels &&
        cells.map(({ n, col, row }) => (
          <text key={n} x={col * CW + 1.1} y={row * CH + 2.6} fontSize={1.9} fontFamily="JetBrains Mono, monospace" fontWeight={600}
            fill={zones[String(n)] ? COLORS[zones[String(n)]] : 'rgba(250,250,250,.38)'} style={{ pointerEvents: 'none' }}>
            Z{n}
          </text>
        ))}
    </g>
  );
}
