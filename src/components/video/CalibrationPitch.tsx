import type { Pt } from '../../lib/types';
import type { Landmark } from '../../lib/video/landmarks';

/** Cancha 2D (en metros reales) donde se elige qué punto de referencia marcar en el video. */
export interface PitchDot extends Pt { id: string; team: 'own' | 'rival'; num: number; selected: boolean }

export function CalibrationPitch({ L, W, marks, polylines, placed, selectedId, badIds, probe, onSelect, dots = [], onDot }: {
  L: number;
  W: number;
  marks: Landmark[];
  polylines: Pt[][];
  placed: Set<string>;
  selectedId: string | null;
  badIds: Set<string>;
  probe: Pt | null;
  onSelect: (id: string) => void;
  dots?: PitchDot[];
  onDot?: (id: string) => void;
}) {
  const inside = probe && probe.x > -3 && probe.x < L + 3 && probe.y > -3 && probe.y < W + 3;
  return (
    <svg viewBox={`-4 -4 ${L + 8} ${W + 8}`} className="w-full rounded-xl bg-[#0E0E12]" role="group" aria-label="Puntos de referencia de la cancha">
      <rect x={0} y={0} width={L} height={W} fill="#141418" />
      <g fill="none" stroke="rgba(250,250,250,.55)" strokeWidth={0.3}>
        {polylines.map((pl, i) => (
          <polyline key={i} points={pl.map((p) => `${p.x},${p.y}`).join(' ')} />
        ))}
      </g>
      {marks.map((m) => {
        const sel = m.id === selectedId, on = placed.has(m.id), bad = badIds.has(m.id);
        const col = sel ? '#FF2A85' : bad ? '#FFB020' : on ? '#39FF14' : '#FAFAFA';
        return (
          <g key={m.id} onClick={() => onSelect(m.id)} className="cursor-pointer" role="button" aria-label={m.label} aria-pressed={sel}>
            <circle cx={m.x} cy={m.y} r={2.6} fill="transparent" />
            {sel && <circle cx={m.x} cy={m.y} r={2.4} fill="none" stroke={col} strokeWidth={0.4} className="zone-pulse" />}
            <circle cx={m.x} cy={m.y} r={on || sel ? 1.25 : 1} fill={on || sel ? col : '#09090B'} stroke={col} strokeWidth={0.35} opacity={on || sel ? 1 : 0.75} />
            <title>{m.label}</title>
          </g>
        );
      })}
      {dots.map((d) => (
        <g key={d.id} transform={`translate(${d.x},${d.y})`} onClick={() => onDot?.(d.id)} className="cursor-pointer">
          <circle r={d.selected ? 2.4 : 1.9} fill={d.team === 'own' ? '#FAFAFA' : '#27272A'}
            stroke={d.selected ? '#FF2A85' : d.team === 'own' ? '#00F0FF' : '#A1A1AA'} strokeWidth={d.selected ? 0.6 : 0.4} />
          <text textAnchor="middle" dy="0.7" fontSize={1.8} fontWeight={700} fontFamily="JetBrains Mono, monospace"
            fill={d.team === 'own' ? '#09090B' : '#FAFAFA'} style={{ pointerEvents: 'none' }}>{d.num}</text>
        </g>
      ))}
      {inside && probe && (
        <g pointerEvents="none">
          <circle cx={probe.x} cy={probe.y} r={1.6} fill="#00F0FF" />
          <circle cx={probe.x} cy={probe.y} r={3} fill="none" stroke="#00F0FF" strokeWidth={0.3} opacity={0.6} />
        </g>
      )}
    </svg>
  );
}
